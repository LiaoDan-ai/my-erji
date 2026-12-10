"""管理员路由 · 运维（M5–M8）。

只改数据，不改结构。会话/推送/同步游标都是 UPDATE 现有表。
"""

from __future__ import annotations

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from app import db as database
from app.config import settings as db_settings

from ..auth import AdminUser, audit
from ..stats import invalidate_cache, list_user_schemas, map_schemas

router = APIRouter(prefix="/api/admin", tags=["管理·运维"])


# ---------------------------------------------------------------------
# M5 会话与设备
# ---------------------------------------------------------------------

@router.get("/sessions")
def list_sessions(
    admin: dict = AdminUser,
    q: str = Query(""),
    limit: int = Query(100, ge=1, le=500),
) -> dict:
    """会话明细列表。"""
    sql = (
        "SELECT s.`id`, s.`user_id`, s.`device_label`, s.`client_ip`, s.`user_agent`, "
        "       s.`created_at`, s.`last_active_at`, s.`expires_at`, s.`revoked_at`, "
        "       u.`username` "
        "  FROM `sessions` s LEFT JOIN `users` u ON u.`id` = s.`user_id` WHERE 1=1"
    )
    params: list = []
    if q:
        sql += " AND (u.`username` LIKE %s OR s.`client_ip` LIKE %s OR s.`device_label` LIKE %s)"
        params += [f"%{q}%", f"%{q}%", f"%{q}%"]
    sql += " ORDER BY s.`last_active_at` DESC LIMIT %s"
    params.append(limit)

    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(sql, params)
        rows = list(cur.fetchall())

    from datetime import datetime
    now = datetime.now()
    out = []
    for r in rows:
        out.append({
            "id": int(r["id"]),
            "user_id": int(r["user_id"]),
            "username": r["username"],
            "device_label": r["device_label"],
            "client_ip": r["client_ip"],
            "user_agent": (r["user_agent"] or "")[:200],
            "created_at": _iso(r["created_at"]),
            "last_active_at": _iso(r["last_active_at"]),
            "expires_at": _iso(r["expires_at"]),
            "revoked_at": _iso(r["revoked_at"]),
            "active": r["revoked_at"] is None and r["expires_at"] > now,
            "is_admin_session": str(r["device_label"] or "").startswith("admin:"),
        })
    return {"sessions": out, "total": len(out)}


@router.post("/sessions/{session_id}/revoke")
def revoke_session(session_id: int, admin: dict = AdminUser) -> dict:
    """强制下线单个会话。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `sessions` SET `revoked_at` = NOW() WHERE `id` = %s AND `revoked_at` IS NULL",
            (session_id,),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="会话不存在或已吊销")
        cur.connection.commit()
    audit(admin["id"], "revoke_session", session_id)
    return {"ok": True}


# ---------------------------------------------------------------------
# M6 推送与提醒
# ---------------------------------------------------------------------

@router.get("/push")
def list_push(admin: dict = AdminUser, limit: int = Query(100, ge=1, le=500)) -> dict:
    """推送订阅总览与明细。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT COUNT(*) AS total, "
            "  SUM(`disabled_at` IS NOT NULL) AS disabled, "
            "  COALESCE(SUM(`failure_count`), 0) AS failures "
            "  FROM `push_subscriptions`"
        )
        summary = cur.fetchone()
        cur.execute(
            "SELECT p.`id`, p.`user_id`, p.`endpoint`, p.`device_label`, p.`failure_count`, "
            "       p.`disabled_at`, p.`created_at`, p.`last_used_at`, u.`username` "
            "  FROM `push_subscriptions` p LEFT JOIN `users` u ON u.`id` = p.`user_id` "
            " ORDER BY p.`created_at` DESC LIMIT %s",
            (limit,),
        )
        rows = list(cur.fetchall())

    return {
        "summary": {
            "total": int(summary["total"] or 0),
            "disabled": int(summary["disabled"] or 0),
            "failures": int(summary["failures"] or 0),
        },
        "subscriptions": [
            {
                "id": int(r["id"]),
                "user_id": int(r["user_id"]),
                "username": r["username"],
                "endpoint": (r["endpoint"] or "")[:120],
                "device_label": r["device_label"],
                "failure_count": int(r["failure_count"] or 0),
                "disabled_at": _iso(r["disabled_at"]),
                "created_at": _iso(r["created_at"]),
                "last_used_at": _iso(r["last_used_at"]),
            }
            for r in rows
        ],
    }


@router.delete("/push/{sub_id}")
def remove_push(sub_id: int, admin: dict = AdminUser) -> dict:
    """清理一个失效的推送订阅。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("DELETE FROM `push_subscriptions` WHERE `id` = %s", (sub_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="订阅不存在")
        cur.connection.commit()
    audit(admin["id"], "remove_push_subscription", sub_id)
    return {"ok": True}


@router.post("/push/cleanup")
def cleanup_push(admin: dict = AdminUser) -> dict:
    """批量清理失效订阅（disabled_at 非空）。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("DELETE FROM `push_subscriptions` WHERE `disabled_at` IS NOT NULL")
        n = cur.rowcount
        cur.connection.commit()
    audit(admin["id"], "cleanup_push_subscriptions", None, {"count": n})
    return {"ok": True, "removed": n}


@router.get("/reminders")
def list_reminders(admin: dict = AdminUser) -> dict:
    """提醒任务一览。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT r.*, u.`username` FROM `reminder_jobs` r "
            "  LEFT JOIN `users` u ON u.`id` = r.`user_id` ORDER BY r.`user_id`"
        )
        rows = list(cur.fetchall())
    return {
        "reminders": [
            {
                "id": int(r["id"]),
                "user_id": int(r["user_id"]),
                "username": r["username"],
                "job_type": r["job_type"],
                "remind_time": str(r["remind_time"]),
                "remind_day": r["remind_day"],
                "text_template": r["text_template"],
                "enabled": bool(r["enabled"]),
                "last_fired_at": _iso(r["last_fired_at"]),
                "next_fire_at": _iso(r["next_fire_at"]),
            }
            for r in rows
        ]
    }


@router.post("/reminders/{job_id}/toggle")
def toggle_reminder(job_id: int, admin: dict = AdminUser,
                     payload: dict = Body(default={})) -> dict:
    """启用 / 停用某个提醒任务。

    注意：这会直接影响用户能否收到提醒，属于有用户可感知影响的操作。
    """
    enabled = 1 if payload.get("enabled") else 0
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE `reminder_jobs` SET `enabled` = %s WHERE `id` = %s", (enabled, job_id)
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="提醒任务不存在")
        cur.connection.commit()
    audit(admin["id"], "toggle_reminder", job_id, {"enabled": bool(enabled)})
    return {"ok": True, "enabled": bool(enabled)}


# ---------------------------------------------------------------------
# M7 同步与增量
# ---------------------------------------------------------------------

@router.get("/sync")
def list_sync(admin: dict = AdminUser) -> dict:
    """同步游标与落后检测。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("SELECT COALESCE(MAX(`seq`), 0) AS m FROM `change_log`")
        max_seq = int(cur.fetchone()["m"])
        cur.execute(
            "SELECT c.`id`, c.`user_id`, c.`device_id`, c.`cursor`, c.`last_sync_at`, "
            "       c.`created_at`, c.`updated_at`, u.`username` "
            "  FROM `sync_cursors` c LEFT JOIN `users` u ON u.`id` = c.`user_id` "
            " ORDER BY c.`last_sync_at` IS NULL, c.`last_sync_at` ASC"
        )
        rows = list(cur.fetchall())

    cursors = []
    for r in rows:
        lag = max(0, max_seq - int(r["cursor"] or 0))
        cursors.append({
            "id": int(r["id"]),
            "user_id": int(r["user_id"]),
            "username": r["username"],
            "device_id": r["device_id"],
            "cursor": int(r["cursor"] or 0),
            "lag": lag,
            "last_sync_at": _iso(r["last_sync_at"]),
            "created_at": _iso(r["created_at"]),
            "updated_at": _iso(r["updated_at"]),
        })
    return {"cursors": cursors, "max_seq": max_seq}


@router.post("/sync/{cursor_id}/reset")
def reset_cursor(cursor_id: int, admin: dict = AdminUser) -> dict:
    """把游标归零，客户端下次会全量重拉。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute("UPDATE `sync_cursors` SET `cursor` = 0 WHERE `id` = %s", (cursor_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="游标不存在")
        cur.connection.commit()
    audit(admin["id"], "reset_sync_cursor", cursor_id)
    return {"ok": True}


# ---------------------------------------------------------------------
# M8 运维工具
# ---------------------------------------------------------------------

@router.get("/ops/consistency")
def consistency(admin: dict = AdminUser) -> dict:
    """M8.2 一致性体检：找出孤儿库、悬空引用。"""
    schemas = list_user_schemas(include_orphan=True)
    orphans = [s for s in schemas if s["orphan"]]

    issues: list[dict] = []
    for o in orphans:
        issues.append({
            "level": "warn",
            "kind": "orphan_schema",
            "message": f"库 {o['schema_name']} 存在，但没有对应的账号记录",
            "target": o["schema_name"],
        })

    # users.schema_name 指向不存在的库
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT u.`id`, u.`username`, u.`schema_name` FROM `users` u "
            "  LEFT JOIN information_schema.SCHEMATA s ON s.SCHEMA_NAME = u.`schema_name` "
            " WHERE u.`deleted_at` IS NULL AND s.SCHEMA_NAME IS NULL"
        )
        for r in cur.fetchall():
            issues.append({
                "level": "error",
                "kind": "missing_schema",
                "message": f"用户 {r['username']} 的数据库 {r['schema_name']} 不存在",
                "target": str(r["id"]),
            })

    return {"issues": issues, "orphan_count": len(orphans)}


@router.post("/ops/purge-trash")
def purge_trash(admin: dict = AdminUser,
                 payload: dict = Body(default={})) -> dict:
    """M8.3 清理回收站过期内容（跨所有用户库）。"""
    days = int(payload.get("days") or 30)
    schemas = list_user_schemas(include_orphan=False)

    def purge(schema: str) -> int:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                "DELETE FROM `entries` WHERE `deleted_at` IS NOT NULL "
                "  AND `deleted_at` < DATE_SUB(NOW(), INTERVAL %s DAY)",
                (days,),
            )
            n = cur.rowcount
            cur.connection.commit()
            return n

    results, failed = map_schemas(schemas, purge)
    total = sum(results.values())
    audit(admin["id"], "purge_trash", None, {"days": days, "purged": total})
    invalidate_cache()
    return {"ok": True, "purged": total, "failed_schemas": failed}


@router.post("/ops/purge-empty")
def purge_empty(admin: dict = AdminUser) -> dict:
    """M8.4 清理空壳日记（未完成且无任何内容）。"""
    schemas = list_user_schemas(include_orphan=False)

    def purge(schema: str) -> int:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                """
                DELETE e FROM `entries` e
                 WHERE e.`completed` = 0
                   AND e.`mood_score` IS NULL
                   AND COALESCE(e.`reflection`, '') = ''
                   AND NOT EXISTS (SELECT 1 FROM `entry_happy` h WHERE h.`entry_id` = e.`id`)
                   AND NOT EXISTS (SELECT 1 FROM `entry_unhappy` u WHERE u.`entry_id` = e.`id`)
                   AND NOT EXISTS (SELECT 1 FROM `entry_gains` g WHERE g.`entry_id` = e.`id`)
                   AND NOT EXISTS (SELECT 1 FROM `improvements` i WHERE i.`entry_id` = e.`id`)
                """
            )
            n = cur.rowcount
            cur.connection.commit()
            return n

    results, failed = map_schemas(schemas, purge)
    total = sum(results.values())
    audit(admin["id"], "purge_empty_entries", None, {"purged": total})
    invalidate_cache()
    return {"ok": True, "purged": total, "failed_schemas": failed}


@router.get("/ops/processlist")
def processlist(admin: dict = AdminUser) -> dict:
    """M8.5 当前连接列表。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT ID, USER, HOST, DB, COMMAND, TIME, STATE, LEFT(INFO, 160) AS INFO "
            "  FROM information_schema.PROCESSLIST WHERE ID <> CONNECTION_ID() "
            " ORDER BY TIME DESC LIMIT 100"
        )
        rows = list(cur.fetchall())
    return {
        "processlist": [
            {
                "id": int(r["ID"]), "user": r["USER"], "host": r["HOST"],
                "db": r["DB"], "command": r["COMMAND"], "time": int(r["TIME"] or 0),
                "state": r["STATE"], "info": r["INFO"],
            }
            for r in rows
        ]
    }


def _iso(v):
    if v is None:
        return None
    if hasattr(v, "isoformat"):
        return v.isoformat()
    return str(v)
