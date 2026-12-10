"""管理员认证与审计。

两条硬约束决定了这里的全部设计：

1. 禁止修改数据库及表结构
   → 没有 admin_users 表、没有 admin_logs 表
   → 管理员身份 = users 表里的普通账号 + 环境变量白名单
   → 审计日志借用 change_log 表（entity='admin_action'）

2. 管理员令牌必须与普通用户令牌可区分
   → 复用 sessions 表，用 device_label 前缀 'admin:' 标记
   → /api/admin/* 每个接口独立校验白名单，不靠前端隐藏菜单
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, Request

from app import db as database
from app.config import settings as db_settings
from app.security import hash_token, new_session_token

from .config import admin_settings

ADMIN_DEVICE_PREFIX = "admin:"


# ---------------------------------------------------------------------
# 白名单
# ---------------------------------------------------------------------

def is_admin_username(username: str) -> bool:
    """用户名是否在管理员白名单里（大小写与空白无关）。"""
    key = str(username or "").strip().lower()
    return any(key == a.strip().lower() for a in admin_settings.admin_users)


# ---------------------------------------------------------------------
# 登录 / 登出
# ---------------------------------------------------------------------

def admin_login(username: str, password: str, device_label: str | None,
                client_ip: str | None, user_agent: str | None) -> dict:
    """管理员登录。走与普通用户相同的账号体系，只是额外校验白名单。"""
    key = str(username or "").strip().lower()
    user = database.find_user(key)
    if not user:
        raise HTTPException(status_code=401, detail="用户名或密码不对")
    if user["status"] != "active":
        raise HTTPException(status_code=403, detail="账号状态异常")

    # 密码校验复用 005 的派生逻辑（参数与前端逐字节一致）
    from app.security import derive_password, safe_equal

    candidate = derive_password(password, user["password_salt"])
    if not safe_equal(candidate, user["password_hash"]):
        raise HTTPException(status_code=401, detail="用户名或密码不对")

    if not is_admin_username(user["username"]):
        # 不是管理员 —— 明确拒绝，但不要泄露「用户名存在但不是管理员」
        raise HTTPException(status_code=403, detail="该账号不是管理员")

    token = new_session_token()
    expires = datetime.now() + timedelta(minutes=admin_settings.admin_session_minutes)
    database.create_session(
        user_id=int(user["id"]),
        token_hash=hash_token(token),
        device_label=(ADMIN_DEVICE_PREFIX + (device_label or "管理端"))[:128],
        client_ip=client_ip,
        user_agent=(user_agent or "")[:512],
        expires_at=expires.strftime("%Y-%m-%d %H:%M:%S"),
    )
    database.update_last_login(int(user["id"]))
    return {
        "token": token,
        "expires_at": expires.strftime("%Y-%m-%d %H:%M:%S"),
        "user": {
            "id": int(user["id"]),
            "uuid": user["uuid"],
            "username": user["username"],
        },
    }


def admin_logout(token: str) -> None:
    database.revoke_session(hash_token(token))


# ---------------------------------------------------------------------
# 依赖：当前管理员
# ---------------------------------------------------------------------

def _token_of(request: Request) -> str | None:
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        return auth[7:].strip() or None
    return None


def current_admin(request: Request) -> dict:
    """必须登录且在白名单里，否则 401/403。"""
    token = _token_of(request)
    if not token:
        raise HTTPException(status_code=401, detail="请先登录管理端")
    session = database.find_session(hash_token(token))
    if not session:
        raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
    if not str(session.get("device_label") or "").startswith(ADMIN_DEVICE_PREFIX):
        raise HTTPException(status_code=403, detail="不是管理端会话")
    if not is_admin_username(session["username"]):
        raise HTTPException(status_code=403, detail="该账号不是管理员")
    database.touch_session(int(session["id"]))
    return {
        "id": int(session["user_id"]),
        "uuid": session["uuid"],
        "username": session["username"],
        "session_id": int(session["id"]),
        "device_label": session.get("device_label"),
    }


AdminUser = Depends(current_admin)


# ---------------------------------------------------------------------
# 审计：借用 change_log，不新建表
# ---------------------------------------------------------------------

def audit(admin_id: int, action: str, target: str | int | None = None,
          detail: dict | None = None, op: str = "upsert") -> None:
    """记录一条管理操作。

    change_log 的结构刚好能装下：
      entity      VARCHAR(32)  → 'admin_action'
      entity_id   CHAR(36)     → 目标标识（用户 id 或操作名）
      op          ENUM         → 'upsert' / 'delete'
      payload     JSON         → 操作详情
      user_id     外键 → 管理员自己的 id

    不需要任何 DDL。
    """
    payload = {"action": action, "at": datetime.now().isoformat(timespec="seconds")}
    if detail:
        payload["detail"] = detail
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            """
            INSERT INTO `change_log` (`user_id`, `entity`, `entity_id`, `op`, `payload`)
            VALUES (%s, 'admin_action', %s, %s, %s)
            """,
            (
                admin_id,
                str(target if target is not None else action)[:36],
                op,
                json.dumps(payload, ensure_ascii=False, default=str),
            ),
        )
        cur.connection.commit()


def list_audit(limit: int = 100, action: str | None = None,
                admin_id: int | None = None) -> list[dict]:
    """读审计日志。"""
    sql = (
        "SELECT c.`seq`, c.`user_id`, c.`entity_id`, c.`op`, c.`payload`, c.`changed_at`, "
        "       u.`username` AS admin_name "
        "  FROM `change_log` c LEFT JOIN `users` u ON u.`id` = c.`user_id` "
        " WHERE c.`entity` = 'admin_action'"
    )
    params: list = []
    if action:
        sql += " AND JSON_UNQUOTE(JSON_EXTRACT(c.`payload`, '$.action')) = %s"
        params.append(action)
    if admin_id is not None:
        sql += " AND c.`user_id` = %s"
        params.append(admin_id)
    sql += " ORDER BY c.`seq` DESC LIMIT %s"
    params.append(int(limit))

    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(sql, params)
        rows = list(cur.fetchall())
    for r in rows:
        raw = r.get("payload")
        if isinstance(raw, str):
            try:
                r["payload"] = json.loads(raw)
            except ValueError:
                r["payload"] = {"raw": raw}
    return rows
