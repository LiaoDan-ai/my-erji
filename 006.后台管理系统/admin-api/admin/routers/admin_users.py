"""管理员路由 · 用户管理（M2）。

只改数据，不改结构：
  锁定/解锁/禁用   → UPDATE diary_meta.users
  重置密码         → UPDATE diary_meta.users（密码哈希）
  强制下线        → UPDATE diary_meta.sessions
  注销账号        → CALL diary_meta.sp_drop_user()（已有过程）
所有写操作都经 auth.audit() 留痕（借用 change_log）。
"""

from __future__ import annotations

import secrets
from datetime import datetime

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from app import db as database
from app.config import settings as db_settings
from app.security import derive_password, random_salt

from ..auth import AdminUser, audit
from ..config import admin_settings
from ..stats import invalidate_cache, list_user_schemas, map_schemas, user_stats

router = APIRouter(prefix="/api/admin/users", tags=["管理·用户"])


@router.get("")
def list_users(
    admin: dict = AdminUser,
    q: str = Query("", description="按用户名搜索"),
    status: str = Query("", description="active / locked / disabled"),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    sort: str = Query("id", description="id / created_at / last_login_at / entries"),
) -> dict:
    """用户列表。分页 + 搜索 + 筛选 + 排序。"""
    sql = (
        "SELECT `id`, `uuid`, `username`, `status`, `schema_name`, "
        "       `created_at`, `updated_at`, `last_login_at`, `locked_until`, "
        "       `failed_attempts`, `recovery_used`, `password_changed_at` "
        "  FROM `users` WHERE `deleted_at` IS NULL"
    )
    params: list = []
    if q:
        sql += " AND `username` LIKE %s"
        params.append(f"%{q}%")
    if status:
        sql += " AND `status` = %s"
        params.append(status)

    sort_map = {
        "id": "`id`",
        "created_at": "`created_at`",
        "last_login_at": "`last_login_at`",
        "username": "`username`",
    }
    sql += f" ORDER BY {sort_map.get(sort, '`id`')} DESC"

    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(sql, params)
        rows = list(cur.fetchall())

    # 跨库统计只针对当前页 —— 整库统计太贵
    page_rows = rows[(page - 1) * size : page * size]
    stats_by_schema, failed = map_schemas(
        [{"schema_name": r["schema_name"]} for r in page_rows],
        user_stats,
    )

    users = []
    for r in page_rows:
        s = stats_by_schema.get(r["schema_name"], {})
        users.append({
            "id": int(r["id"]),
            "uuid": r["uuid"],
            "username": r["username"],
            "status": r["status"],
            "schema_name": r["schema_name"],
            "created_at": _iso(r["created_at"]),
            "updated_at": _iso(r["updated_at"]),
            "last_login_at": _iso(r["last_login_at"]),
            "locked_until": _iso(r["locked_until"]),
            "failed_attempts": int(r["failed_attempts"] or 0),
            "recovery_used": bool(r["recovery_used"]),
            "password_changed_at": _iso(r["password_changed_at"]),
            "entries": s.get("entries", 0),
            "words": s.get("words", 0),
            "attachments": s.get("attachments", 0),
            "improvements": s.get("improvements", 0),
            "streak": s.get("streak"),
            "avg_mood": s.get("avg_mood"),
            "last_entry": s.get("last_entry"),
        })

    return {
        "users": users,
        "total": len(rows),
        "page": page,
        "size": size,
        "failed_schemas": failed,
    }


@router.get("/{user_id}")
def get_user(user_id: int, admin: dict = AdminUser) -> dict:
    """用户详情：基本信息 + 数据统计 + 会话 + 提醒 + 推送 + 同步 + 变更流水。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("SELECT * FROM `users` WHERE `id` = %s AND `deleted_at` IS NULL", (user_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="用户不存在")
        user = dict(row)

        cur.execute(
            "SELECT `id`, `device_label`, `client_ip`, `user_agent`, "
            "       `created_at`, `last_active_at`, `expires_at`, `revoked_at` "
            "  FROM `sessions` WHERE `user_id` = %s ORDER BY `created_at` DESC",
            (user_id,),
        )
        sessions = [
            {**s, "created_at": _iso(s["created_at"]),
             "last_active_at": _iso(s["last_active_at"]),
             "expires_at": _iso(s["expires_at"]),
             "revoked_at": _iso(s["revoked_at"]),
             "active": s["revoked_at"] is None and s["expires_at"] > datetime.now()}
            for s in cur.fetchall()
        ]

        cur.execute("SELECT * FROM `reminder_jobs` WHERE `user_id` = %s", (user_id,))
        reminders = [
            {**r, "remind_time": str(r["remind_time"]),
             "last_fired_at": _iso(r["last_fired_at"]),
             "next_fire_at": _iso(r["next_fire_at"]),
             "created_at": _iso(r["created_at"]),
             "updated_at": _iso(r["updated_at"])}
            for r in cur.fetchall()
        ]

        cur.execute(
            "SELECT `id`, `device_id`, `cursor`, `last_sync_at`, "
            "       `created_at`, `updated_at` FROM `sync_cursors` WHERE `user_id` = %s",
            (user_id,),
        )
        cursors = [
            {**c, "last_sync_at": _iso(c["last_sync_at"]),
             "created_at": _iso(c["created_at"]), "updated_at": _iso(c["updated_at"])}
            for c in cur.fetchall()
        ]

        cur.execute(
            "SELECT `id`, `endpoint`, `device_label`, `failure_count`, `disabled_at`, "
            "       `created_at`, `last_used_at` FROM `push_subscriptions` WHERE `user_id` = %s",
            (user_id,),
        )
        pushes = [
            {**p, "disabled_at": _iso(p["disabled_at"]),
             "created_at": _iso(p["created_at"]), "last_used_at": _iso(p["last_used_at"])}
            for p in cur.fetchall()
        ]

        cur.execute(
            "SELECT `seq`, `entity`, `entity_id`, `op`, `changed_at` FROM `change_log` "
            " WHERE `user_id` = %s ORDER BY `seq` DESC LIMIT 30",
            (user_id,),
        )
        changes = [
            {**c, "changed_at": _iso(c["changed_at"])} for c in cur.fetchall()
        ]

        cur.execute("SELECT COALESCE(MAX(`seq`), 0) AS m FROM `change_log`")
        max_seq = int(cur.fetchone()["m"])

    stats = user_stats(user["schema_name"])

    return {
        "user": {
            "id": int(user["id"]),
            "uuid": user["uuid"],
            "username": user["username"],
            "status": user["status"],
            "schema_name": user["schema_name"],
            "created_at": _iso(user["created_at"]),
            "updated_at": _iso(user["updated_at"]),
            "last_login_at": _iso(user["last_login_at"]),
            "locked_until": _iso(user["locked_until"]),
            "failed_attempts": int(user["failed_attempts"] or 0),
            "recovery_set": bool(user["recovery_hash"]),
            "recovery_used": bool(user["recovery_used"]),
            "password_changed_at": _iso(user["password_changed_at"]),
            "password_iterations": int(user["password_iterations"] or 0),
        },
        "stats": stats,
        "sessions": sessions,
        "reminders": reminders,
        "sync_cursors": cursors,
        "push_subscriptions": pushes,
        "changes": changes,
        "max_seq": max_seq,
    }


# ---------------------------------------------------------------------
# 账号处置
# ---------------------------------------------------------------------

@router.post("/{user_id}/lock")
def lock_user(user_id: int, admin: dict = AdminUser) -> dict:
    """锁定账号（登录失败过多时手动介入）。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `users` SET `status` = 'locked', `locked_until` = "
            " DATE_ADD(NOW(), INTERVAL 24 HOUR) WHERE `id` = %s AND `deleted_at` IS NULL",
            (user_id,),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="用户不存在")
        cur.connection.commit()
    audit(admin["id"], "lock_user", user_id, {"hours": 24})
    invalidate_cache()
    return {"ok": True}


@router.post("/{user_id}/unlock")
def unlock_user(user_id: int, admin: dict = AdminUser) -> dict:
    """解锁账号，并清零失败次数。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `users` SET `status` = 'active', `locked_until` = NULL, "
            " `failed_attempts` = 0 WHERE `id` = %s AND `deleted_at` IS NULL",
            (user_id,),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="用户不存在")
        cur.connection.commit()
    audit(admin["id"], "unlock_user", user_id)
    invalidate_cache()
    return {"ok": True}


@router.post("/{user_id}/disable")
def disable_user(user_id: int, admin: dict = AdminUser) -> dict:
    """禁用账号：无法登录，数据保留。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `users` SET `status` = 'disabled' WHERE `id` = %s AND `deleted_at` IS NULL",
            (user_id,),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="用户不存在")
        cur.connection.commit()
    audit(admin["id"], "disable_user", user_id)
    invalidate_cache()
    return {"ok": True}


@router.post("/{user_id}/enable")
def enable_user(user_id: int, admin: dict = AdminUser) -> dict:
    """启用账号。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `users` SET `status` = 'active' WHERE `id` = %s AND `deleted_at` IS NULL",
            (user_id,),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="用户不存在")
        cur.connection.commit()
    audit(admin["id"], "enable_user", user_id)
    invalidate_cache()
    return {"ok": True}


@router.post("/{user_id}/reset-password")
def reset_password(user_id: int, admin: dict = AdminUser,
                    payload: dict = Body(default={})) -> dict:
    """重置密码。

    默认关闭 —— 它等同于账号接管，必须显式开启（DIARY_ADMIN_ALLOW_RESET_PASSWORD）。
    传 password 则用管理员指定的值；不传则生成随机密码，只返回一次。
    """
    if not admin_settings.allow_reset_password:
        raise HTTPException(
            status_code=403,
            detail="未开启重置密码功能（需设置 DIARY_ADMIN_ALLOW_RESET_PASSWORD=1）",
        )
    pwd = str(payload.get("password") or "")
    generated = False
    if not pwd:
        pwd = secrets.token_urlsafe(9) + "a1"
        generated = True
    if len(pwd) < 8 or len(pwd) > 64:
        raise HTTPException(status_code=400, detail="密码长度需在 8–64 位")
    if not any(c.isdigit() for c in pwd) or not any(c.isalpha() or "一" <= ch <= "龥" for c in pwd for ch in c):
        raise HTTPException(status_code=400, detail="密码需要同时包含字母与数字")

    salt = random_salt(16)
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `users` SET `password_hash` = %s, `password_salt` = %s, "
            " `password_iterations` = %s, `password_changed_at` = NOW() "
            " WHERE `id` = %s AND `deleted_at` IS NULL",
            (derive_password(pwd, salt), salt, db_settings.pbkdf2_iterations, user_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="用户不存在")
        cur.connection.commit()

    audit(admin["id"], "reset_password", user_id, {"generated": generated})
    out = {"ok": True}
    if generated:
        out["password"] = pwd   # 只返回这一次
    return out


@router.post("/{user_id}/revoke-sessions")
def revoke_sessions(user_id: int, admin: dict = AdminUser) -> dict:
    """强制下线：吊销该用户全部会话。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `sessions` SET `revoked_at` = NOW() "
            " WHERE `user_id` = %s AND `revoked_at` IS NULL",
            (user_id,),
        )
        n = cur.rowcount
        cur.connection.commit()
    audit(admin["id"], "revoke_sessions", user_id, {"count": n})
    return {"ok": True, "revoked": n}


@router.delete("/{user_id}")
def delete_user(user_id: int, admin: dict = AdminUser,
                 payload: dict = Body(default={})) -> dict:
    """注销账号：物理删除该账号与其独立库的全部数据。

    不可逆。默认关闭（DIARY_ADMIN_ALLOW_DELETE_ACCOUNT）。
    """
    if not admin_settings.allow_delete_account:
        raise HTTPException(
            status_code=403,
            detail="未开启注销账号功能（需设置 DIARY_ADMIN_ALLOW_DELETE_ACCOUNT=1）",
        )
    reason = str(payload.get("reason") or "").strip()
    if not reason:
        raise HTTPException(status_code=400, detail="请填写注销理由（会记入审计）")

    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("SELECT `username`, `schema_name` FROM `users` WHERE `id` = %s", (user_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="用户不存在")
        username, schema = row["username"], row["schema_name"]

        # 调用已有的过程（不改结构）
        cur.execute("CALL sp_drop_user(%s)", (user_id,))
        cur.connection.commit()

    audit(admin["id"], "delete_user", user_id,
          {"username": username, "schema": schema, "reason": reason}, op="delete")
    invalidate_cache()
    return {"ok": True}


def _iso(v):
    if v is None:
        return None
    if hasattr(v, "isoformat"):
        return v.isoformat()
    return str(v)
