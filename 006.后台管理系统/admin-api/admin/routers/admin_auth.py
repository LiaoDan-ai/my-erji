"""管理员路由 · 认证与审计（M9）。

认证：走与普通用户相同的账号体系，额外校验白名单。
审计：读 change_log 里 entity='admin_action' 的记录。
"""

from __future__ import annotations

from fastapi import APIRouter, Body, Query, Request

from ..auth import AdminUser, admin_login, admin_logout, list_audit
from ..config import admin_settings

router = APIRouter(prefix="/api/admin", tags=["管理·认证"])


@router.post("/login")
def login(payload: dict = Body(...), request: Request = None) -> dict:
    """管理员登录。"""
    username = str(payload.get("username") or "")
    password = str(payload.get("password") or "")
    device = str(payload.get("device_label") or "管理端")

    if not admin_settings.is_admin_configured:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=503,
            detail="尚未配置管理员名单（请设置 DIARY_ADMIN_USERS 环境变量）",
        )

    ip = None
    if request is not None:
        fwd = request.headers.get("x-forwarded-for")
        ip = fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else None)

    return admin_login(
        username, password, device, ip, request.headers.get("user-agent") if request else None
    )


@router.post("/logout")
def logout(request: Request, admin: dict = AdminUser) -> dict:
    """登出管理端。"""
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        admin_logout(auth[7:].strip())
    return {"ok": True}


@router.get("/me")
def me(admin: dict = AdminUser) -> dict:
    """当前管理员。"""
    return {
        "id": admin["id"],
        "uuid": admin["uuid"],
        "username": admin["username"],
        "permissions": {
            "allow_reset_password": admin_settings.allow_reset_password,
            "allow_delete_account": admin_settings.allow_delete_account,
            "allow_view_content": admin_settings.allow_view_content,
        },
    }


@router.get("/audit")
def audit_log(
    admin: dict = AdminUser,
    limit: int = Query(100, ge=1, le=500),
    action: str = Query(""),
    admin_id: int = Query(None),
) -> dict:
    """M9.2 审计日志查询。"""
    rows = list_audit(limit=limit, action=action or None, admin_id=admin_id)
    return {"logs": rows, "total": len(rows)}
