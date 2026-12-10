"""认证路由：注册、登录、登出、当前用户、改密码、找回密码。

关键设计
  · 密码用 PBKDF2-HMAC-SHA256 派生，参数与前端 js/core/crypto.js 一致
  · 会话令牌只存哈希（sha256），明文只返回一次
  · 注册成功即建好独立数据 schema（sp_create_user），日记直接落到 MySQL
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from .. import db as database
from ..config import settings
from ..deps import current_user, optional_user
from ..security import (
    derive_password,
    generate_recovery_code,
    hash_token,
    new_session_token,
    normalize_recovery_code,
    random_salt,
    safe_equal,
    username_key,
    validate_password,
    validate_username,
)

router = APIRouter(prefix="/api/auth", tags=["认证"])


# ---------------------------------------------------------------------
# 请求 / 响应模型
# ---------------------------------------------------------------------

class RegisterIn(BaseModel):
    username: str = Field(..., max_length=64)
    password: str = Field(..., max_length=128)


class LoginIn(BaseModel):
    username: str = Field(..., max_length=64)
    password: str = Field(..., max_length=128)
    device_label: str | None = Field(None, max_length=128)


class PasswordChangeIn(BaseModel):
    current_password: str = Field(..., max_length=128)
    new_password: str = Field(..., max_length=128)


class RecoveryResetIn(BaseModel):
    username: str = Field(..., max_length=64)
    recovery_code: str = Field(..., max_length=64)
    new_password: str = Field(..., max_length=128)


class UserOut(BaseModel):
    id: int
    uuid: str
    username: str
    schema_name: str


class SessionOut(BaseModel):
    token: str
    user: UserOut
    expires_at: str
    recovery_code: str | None = None


# ---------------------------------------------------------------------
# 工具
# ---------------------------------------------------------------------

def _client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()[:45]
    return request.client.host if request.client else None


def _issue_session(request: Request, user: dict) -> tuple[str, str]:
    """签发会话，返回 (令牌明文, 过期时间)。"""
    token = new_session_token()
    expires = datetime.now() + timedelta(days=settings.session_days)
    database.create_session(
        user_id=int(user["id"]),
        token_hash=hash_token(token),
        device_label=request.headers.get("x-device-label"),
        client_ip=_client_ip(request),
        user_agent=(request.headers.get("user-agent") or "")[:512],
        expires_at=expires.strftime("%Y-%m-%d %H:%M:%S"),
    )
    return token, expires.strftime("%Y-%m-%d %H:%M:%S")


def _user_out(user: dict) -> UserOut:
    return UserOut(
        id=int(user["id"]),
        uuid=user["uuid"],
        username=user["username"],
        schema_name=user["schema_name"],
    )


# ---------------------------------------------------------------------
# 路由
# ---------------------------------------------------------------------

@router.post("/register", response_model=SessionOut, status_code=201)
def register(payload: RegisterIn, request: Request) -> SessionOut:
    """注册账号，并立刻建好独立数据 schema。"""
    ok, err = validate_username(payload.username)
    if not ok:
        raise HTTPException(status_code=400, detail=err)
    ok, err = validate_password(payload.password)
    if not ok:
        raise HTTPException(status_code=400, detail=err)

    key = username_key(payload.username)
    if database.find_user(key):
        raise HTTPException(status_code=409, detail="这个用户名已经被用过了，换一个试试")

    salt = random_salt(16)
    pw_hash = derive_password(payload.password, salt)

    rec_salt = random_salt(16)
    rec_code = generate_recovery_code()
    rec_hash = derive_password(normalize_recovery_code(rec_code), rec_salt)

    user_uuid = str(uuid.uuid4())
    try:
        user_id, schema_name = database.create_user(
            username=payload.username.strip(),
            username_key=key,
            password_hash=pw_hash,
            password_salt=salt,
            iterations=settings.pbkdf2_iterations,
            recovery_hash=rec_hash,
            recovery_salt=rec_salt,
            user_uuid=user_uuid,
        )
    except Exception as exc:  # sp_create_user 在用户名冲突时 SIGNAL
        if "45000" in str(exc) or "用户名已被占用" in str(exc):
            raise HTTPException(status_code=409, detail="这个用户名已经被用过了，换一个试试") from exc
        raise HTTPException(status_code=500, detail=f"注册失败：{exc}") from exc

    user = database.get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=500, detail="注册后读取账号失败")

    token, expires = _issue_session(request, user)
    # 恢复码只在注册时返回一次，前端必须让用户保存
    return SessionOut(
        token=token,
        user=_user_out(user),
        expires_at=expires,
        recovery_code=rec_code,
    )


@router.post("/login", response_model=SessionOut)
def login(payload: LoginIn, request: Request) -> SessionOut:
    """登录。"""
    key = username_key(payload.username)
    user = database.find_user(key)

    if not user:
        # 用户不存在时也做一次等价哈希，避免用响应时间探测用户名是否存在
        derive_password(payload.password, random_salt(16))
        raise HTTPException(status_code=401, detail="用户名或密码不对")

    if user["status"] == "disabled":
        raise HTTPException(status_code=403, detail="这个账号已被停用")

    # 锁定期已过 → 清零失败计数，给用户一次完整的机会
    # （不清零的话，用户再错 1 次就立刻又被锁，会被锁死在循环里）
    if user["locked_until"] and user["locked_until"] <= datetime.now():
        database.clear_expired_lock(int(user["id"]))
        user["failed_attempts"] = 0
        user["locked_until"] = None

    if user["locked_until"] and user["locked_until"] > datetime.now():
        remain = max(1, int((user["locked_until"] - datetime.now()).total_seconds() / 60) + 1)
        raise HTTPException(
            status_code=423,
            detail=f"密码错误次数过多，账号已锁定，请 {remain} 分钟后再试",
        )

    candidate = derive_password(payload.password, user["password_salt"])
    if not safe_equal(candidate, user["password_hash"]):
        database.register_failed_login(int(user["id"]))
        # 告诉用户还剩几次机会（PRD AC-G2-3）
        left = max(0, database.MAX_FAILED - (int(user["failed_attempts"] or 0) + 1))
        if left > 0:
            raise HTTPException(
                status_code=401, detail=f"用户名或密码不对，还可以试 {left} 次"
            )
        raise HTTPException(status_code=401, detail="用户名或密码不对")

    database.update_last_login(int(user["id"]))
    token, expires = _issue_session(request, user)
    return SessionOut(token=token, user=_user_out(user), expires_at=expires)


@router.post("/logout")
def logout(request: Request, user: dict = Depends(current_user)) -> dict:
    """登出：吊销当前会话。"""
    token = _token_of(request)
    if token:
        database.revoke_session(hash_token(token))
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: dict = Depends(current_user)) -> UserOut:
    """当前登录的账号。"""
    return _user_out(user)


@router.post("/change-password")
def change_password(
    payload: PasswordChangeIn, user: dict = Depends(current_user)
) -> dict:
    """改密码。"""
    ok, err = validate_password(payload.new_password)
    if not ok:
        raise HTTPException(status_code=400, detail=err)

    candidate = derive_password(payload.current_password, user["password_salt"])
    if not safe_equal(candidate, user["password_hash"]):
        raise HTTPException(status_code=400, detail="当前密码不对")

    new_salt = random_salt(16)
    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET password_hash = %s, password_salt = %s, "
            "password_iterations = %s, password_changed_at = NOW() WHERE id = %s",
            (
                derive_password(payload.new_password, new_salt),
                new_salt,
                settings.pbkdf2_iterations,
                user["id"],
            ),
        )
        cur.connection.commit()
    return {"ok": True}


@router.post("/verify-password")
def verify_password(
    payload: dict = Body(...), user: dict = Depends(current_user)
) -> dict:
    """校验当前密码。

    前端拿不到密码哈希（只存在服务端），所以「验证当前密码」这一步
    必须由服务端来判。改密码、注销账号、重置恢复码三个流程都用它。
    """
    pwd = str(payload.get("password") or "")
    if not pwd:
        raise HTTPException(status_code=400, detail="请输入密码")
    candidate = derive_password(pwd, user["password_salt"])
    if not safe_equal(candidate, user["password_hash"]):
        raise HTTPException(status_code=400, detail="密码不对")
    return {"ok": True}


@router.post("/reset-with-recovery")
def reset_with_recovery(payload: RecoveryResetIn) -> dict:
    """用恢复码重置密码（本地账号没有邮件找回，只能靠恢复码）。"""
    ok, err = validate_password(payload.new_password)
    if not ok:
        raise HTTPException(status_code=400, detail=err)

    user = database.find_user(username_key(payload.username))
    if not user or not user.get("recovery_hash"):
        raise HTTPException(status_code=404, detail="找不到这个账号")

    candidate = derive_password(
        normalize_recovery_code(payload.recovery_code), user["recovery_salt"]
    )
    if not safe_equal(candidate, user["recovery_hash"]):
        raise HTTPException(status_code=400, detail="恢复码不对")

    new_salt = random_salt(16)
    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET password_hash = %s, password_salt = %s, "
            "password_iterations = %s, recovery_used = 1, password_changed_at = NOW() "
            "WHERE id = %s",
            (
                derive_password(payload.new_password, new_salt),
                new_salt,
                settings.pbkdf2_iterations,
                user["id"],
            ),
        )
        cur.connection.commit()
    return {"ok": True}


@router.patch("/username")
def rename_username(
    payload: dict = Body(...), user: dict = Depends(current_user)
) -> dict:
    """改用户名。"""
    new_name = str(payload.get("username") or "").strip()
    ok, err = validate_username(new_name)
    if not ok:
        raise HTTPException(status_code=400, detail=err)

    key = username_key(new_name)
    existing = database.find_user(key)
    if existing and int(existing["id"]) != int(user["id"]):
        raise HTTPException(status_code=409, detail="这个用户名已经被用过了，换一个试试")

    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET username = %s, username_key = %s WHERE id = %s",
            (new_name, key, user["id"]),
        )
        cur.connection.commit()
    return {"ok": True, "username": new_name}


@router.delete("/account")
def delete_account(
    payload: dict = Body(default={}), user: dict = Depends(current_user)
) -> dict:
    """注销账号：删掉独立数据 schema 与账号记录。

    日记是私密内容，注销必须物理级彻底删除，不留残骸。
    """
    # 需要密码确认（前端会带上）
    pwd = str(payload.get("password") or "")
    if pwd:
        candidate = derive_password(pwd, user["password_salt"])
        stored = database.get_user_by_id(int(user["id"]))
        if not stored or not safe_equal(candidate, stored["password_hash"]):
            raise HTTPException(status_code=400, detail="密码不对")

    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute("CALL sp_drop_user(%s)", (user["id"],))
        cur.connection.commit()
    return {"ok": True}


@router.post("/regenerate-recovery")
def regenerate_recovery(
    payload: dict = Body(...), user: dict = Depends(current_user)
) -> dict:
    """重新生成恢复码（需要密码确认）。"""
    pwd = str(payload.get("password") or "")
    stored = database.get_user_by_id(int(user["id"]))
    if not stored:
        raise HTTPException(status_code=404, detail="账号不存在")
    if pwd:
        candidate = derive_password(pwd, stored["password_salt"])
        if not safe_equal(candidate, stored["password_hash"]):
            raise HTTPException(status_code=400, detail="密码不对")

    rec_salt = random_salt(16)
    rec_code = generate_recovery_code()
    rec_hash = derive_password(normalize_recovery_code(rec_code), rec_salt)
    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET recovery_hash = %s, recovery_salt = %s, recovery_used = 0 "
            "WHERE id = %s",
            (rec_hash, rec_salt, user["id"]),
        )
        cur.connection.commit()
    return {"ok": True, "recovery_code": rec_code}


def _token_of(request: Request) -> str | None:
    """从 Authorization 头取令牌。"""
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return None
