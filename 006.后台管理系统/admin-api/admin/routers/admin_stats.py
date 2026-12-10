"""管理员路由 · 概览与统计（M1 / M4）。

全部只读。跨库聚合走 stats 模块（并发 + 缓存 + 超时降级）。
"""

from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Query

from app import db as database
from app.config import settings as db_settings

from ..auth import AdminUser
from ..stats import (
    global_mood_dist,
    global_stats,
    global_tag_freq,
    global_write_trend,
    list_user_schemas,
    map_schemas,
    user_activity_buckets,
    user_stats,
)

router = APIRouter(prefix="/api/admin", tags=["管理·统计"])


@router.get("/overview")
def overview(admin: dict = AdminUser) -> dict:
    """M1 概览仪表盘。"""
    stats = global_stats()

    # 账号侧指标（diary_meta，单库查询，很便宜）
    today = date.today()
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT COUNT(*) AS total, "
            "  SUM(`created_at` >= CURDATE()) AS today_new, "
            "  SUM(`created_at` >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) AS week_new, "
            "  SUM(`last_login_at` >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS week_active, "
            "  SUM(`status` = 'locked') AS locked, "
            "  SUM(`status` = 'disabled') AS disabled "
            "  FROM `users` WHERE `deleted_at` IS NULL"
        )
        acct = cur.fetchone()

        cur.execute(
            "SELECT COUNT(*) AS n FROM `sessions` "
            " WHERE `revoked_at` IS NULL AND `expires_at` > NOW()"
        )
        active_sessions = int(cur.fetchone()["n"] or 0)

        cur.execute(
            "SELECT COUNT(*) AS n FROM `push_subscriptions` WHERE `disabled_at` IS NOT NULL"
        )
        dead_pushes = int(cur.fetchone()["n"] or 0)

        cur.execute(
            "SELECT COALESCE(SUM(`failed_attempts`), 0) AS n FROM `users` "
            " WHERE `failed_attempts` > 0 AND `deleted_at` IS NULL"
        )
        failed_logins = int(cur.fetchone()["n"] or 0)

    return {
        "cards": {
            "users": int(acct["total"] or 0),
            "today_new": int(acct["today_new"] or 0),
            "week_new": int(acct["week_new"] or 0),
            "week_active": int(acct["week_active"] or 0),
            "locked": int(acct["locked"] or 0),
            "disabled": int(acct["disabled"] or 0),
            "entries": stats.get("entries", 0),
            "words": stats.get("words", 0),
            "attachments": stats.get("attachments", 0),
            "improvements": stats.get("improvements", 0),
            "improvements_overdue": stats.get("improvements_overdue", 0),
            "active_sessions": active_sessions,
            "dead_pushes": dead_pushes,
            "failed_logins": failed_logins,
        },
        "global": stats,
    }


@router.get("/registration-trend")
def registration_trend(days: int = Query(30, ge=7, le=365), admin: dict = AdminUser) -> dict:
    """M1.2 用户增长趋势。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT DATE(`created_at`) AS d, COUNT(*) AS n FROM `users` "
            " WHERE `deleted_at` IS NULL AND `created_at` >= CURDATE() - INTERVAL %s DAY "
            " GROUP BY DATE(`created_at`)",
            (days,),
        )
        by_day = {
            (r["d"].isoformat() if hasattr(r["d"], "isoformat") else str(r["d"])): int(r["n"])
            for r in cur.fetchall()
        }

    today = date.today()
    series = []
    for i in range(days - 1, -1, -1):
        d = (today - timedelta(days=i)).isoformat()
        series.append({"date": d, "value": by_day.get(d, 0)})
    return {"series": series}


@router.get("/write-trend")
def write_trend(days: int = Query(30, ge=7, le=180), admin: dict = AdminUser) -> dict:
    """M1.3 全站日记写入趋势。"""
    return global_write_trend(days)


@router.get("/databases")
def databases(admin: dict = AdminUser) -> dict:
    """M1.5 / M8.1 数据库容量概览。"""
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT TABLE_SCHEMA AS db, COUNT(*) AS tables, "
            "  COALESCE(SUM(DATA_LENGTH), 0) AS data_len, "
            "  COALESCE(SUM(INDEX_LENGTH), 0) AS idx_len, "
            "  COALESCE(SUM(TABLE_ROWS), 0) AS approx_rows "
            "  FROM information_schema.TABLES "
            " WHERE TABLE_SCHEMA LIKE 'diary%%' "
            " GROUP BY TABLE_SCHEMA ORDER BY (SUM(DATA_LENGTH) + SUM(INDEX_LENGTH)) DESC"
        )
        rows = list(cur.fetchall())

    total = 0
    out = []
    for r in rows:
        size = int(r["data_len"] or 0) + int(r["idx_len"] or 0)
        total += size
        out.append({
            "schema": r["db"],
            "tables": int(r["tables"] or 0),
            "data_bytes": int(r["data_len"] or 0),
            "index_bytes": int(r["idx_len"] or 0),
            "size_bytes": size,
            "approx_rows": int(r["approx_rows"] or 0),
        })
    return {"databases": out, "total_bytes": total}


@router.get("/analytics")
def analytics(admin: dict = AdminUser) -> dict:
    """M4 统计分析（全部只读聚合）。"""
    schemas = list_user_schemas(include_orphan=False)
    per_user, failed = map_schemas(schemas, user_stats)

    buckets = user_activity_buckets(schemas, per_user)

    streaks = [s.get("streak") for s in per_user.values() if s.get("streak") is not None]
    streak_hist = {}
    for n in streaks:
        bucket = "0" if n == 0 else ("1-3" if n <= 3 else ("4-7" if n <= 7 else ("8-30" if n <= 30 else "30+")))
        streak_hist[bucket] = streak_hist.get(bucket, 0) + 1

    tag_freq = global_tag_freq(20)
    mood = global_mood_dist()
    stats = global_stats()

    return {
        "tag_freq": tag_freq["items"],
        "mood_dist": mood["dist"],
        "activity_buckets": buckets,
        "streak_hist": [
            {"label": k, "count": streak_hist.get(k, 0)}
            for k in ("0", "1-3", "4-7", "8-30", "30+")
        ],
        "improvements": {
            "total": stats.get("improvements", 0),
            "done": stats.get("improvements_done", 0),
            "overdue": stats.get("improvements_overdue", 0),
            "closure_rate": (
                round(stats["improvements_done"] / stats["improvements"] * 100, 1)
                if stats.get("improvements") else 0
            ),
        },
        "avg_mood": stats.get("avg_mood"),
        "failed_schemas": failed,
    }
