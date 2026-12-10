"""FastAPI 依赖：当前登录用户。

令牌从 Authorization: Bearer <token> 取。
库里只存令牌的 sha256，校验时哈希后比对。
"""

from __future__ import annotations

from fastapi import Depends, HTTPException, Request

from . import db as database
from .security import hash_token


def _extract_token(request: Request) -> str | None:
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
        return token or None
    return None


def optional_user(request: Request) -> dict | None:
    """能取到就返回用户，取不到返回 None（不报错）。

    账号被停用时返回 None，但带上原因，让 current_user 能给出准确的状态码。
    """
    token = _extract_token(request)
    if not token:
        return None
    session = database.find_session(hash_token(token))
    if not session:
        return None
    if session["status"] == "disabled":
        return None
    database.touch_session(int(session["id"]))
    return {
        "id": int(session["user_id"]),
        "uuid": session["uuid"],
        "username": session["username"],
        "schema_name": session["schema_name"],
        "session_id": int(session["id"]),
        # 改密码 / 注销账号需要校验密码，把校验用的字段一并带上
        "password_salt": session.get("password_salt"),
        "password_hash": session.get("password_hash"),
    }


def _session_or_none(request: Request) -> dict | None:
    """按令牌取会话（含已停用账号的会话），供状态判断用。"""
    token = _extract_token(request)
    if not token:
        return None
    return database.find_session(hash_token(token), include_disabled=True)


def current_user(request: Request) -> dict:
    """必须登录。

    状态码语义要分清，前端据此决定「跳登录页」还是「提示被停用」：
      · 401 —— 令牌无效 / 过期 / 被吊销 → 重新登录
      · 403 —— 账号被停用 → 登录也没用，要让用户知道原因
    """
    token = _extract_token(request)
    session = database.find_session(hash_token(token)) if token else None
    if not session:
        # 区分「令牌本来就不对」和「账号被停用」——
        # 后者返回 403，前端才能告诉用户「你的账号被停用了」，
        # 而不是让用户反复登录却只看到「请先登录」
        raw = _session_or_none(request)
        if raw and raw.get("status") == "disabled":
            raise HTTPException(status_code=403, detail="这个账号已被停用")
        raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
    if session["status"] == "disabled":
        raise HTTPException(status_code=403, detail="这个账号已被停用")
    database.touch_session(int(session["id"]))
    return {
        "id": int(session["user_id"]),
        "uuid": session["uuid"],
        "username": session["username"],
        "schema_name": session["schema_name"],
        "session_id": int(session["id"]),
        "password_salt": session.get("password_salt"),
        "password_hash": session.get("password_hash"),
    }
