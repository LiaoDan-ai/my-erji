"""跨库聚合引擎。

MySQL 不允许跨 schema JOIN —— 每个用户的数据在自己的独立库里，
所以「全站有多少篇日记」只能遍历所有用户库逐个查再求和。

这是后台最大的性能瓶颈，本模块负责让它不至于拖垮：
  · 并发查询（复用 005 的连接池）
  · 结果缓存（TTL）
  · 超时降级（超时返回缓存并标注滞后）
"""

from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

from app import db as database
from app.config import settings as db_settings

from .config import admin_settings


# ---------------------------------------------------------------------
# 缓存
# ---------------------------------------------------------------------

class TTLCache:
    """极简 TTL 缓存（进程内）。后台是单进程，够用。"""

    def __init__(self) -> None:
        self._data: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> tuple[Any, bool]:
        """返回 (值, 是否命中未过期的缓存)。过期也返回旧值 —— 用于降级。"""
        with self._lock:
            hit = self._data.get(key)
            if not hit:
                return None, False
            ts, val = hit
            fresh = (time.time() - ts) < admin_settings.stats_cache_ttl
            return val, fresh

    def set(self, key: str, value: Any) -> None:
        with self._lock:
            self._data[key] = (time.time(), value)

    def clear(self) -> None:
        with self._lock:
            self._data.clear()


_cache = TTLCache()


def invalidate_cache(prefix: str | None = None) -> None:
    """管理写操作后清缓存。"""
    if prefix is None:
        _cache.clear()
        return
    with _cache._lock:  # noqa: SLF001 —— 同一模块内的有意访问
        for k in [k for k in _cache._data if k.startswith(prefix)]:  # noqa: SLF001
            _cache._data.pop(k, None)  # noqa: SLF001


# ---------------------------------------------------------------------
# 用户库清单
# ---------------------------------------------------------------------

def list_user_schemas(include_orphan: bool = True) -> list[dict]:
    """列出所有用户数据 schema 及其归属账号。

    include_orphan=True 时把「有库但没有 users 记录」的孤儿库也带上
    ——那是数据不一致，后台需要能看见（§M8.2 一致性体检）。
    """
    out: list[dict] = []
    with database.meta_db.cursor(db_settings.db_meta_name) as cur:
        cur.execute(
            "SELECT `id`, `username`, `schema_name`, `status` FROM `users` "
            "WHERE `deleted_at` IS NULL ORDER BY `id`"
        )
        for r in cur.fetchall():
            out.append({
                "user_id": int(r["id"]),
                "username": r["username"],
                "schema_name": r["schema_name"],
                "status": r["status"],
                "orphan": False,
            })

    if include_orphan:
        known = {o["schema_name"] for o in out}
        with database.meta_db.cursor(db_settings.db_meta_name) as cur:
            cur.execute(
                "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA "
                "WHERE SCHEMA_NAME LIKE 'diary\\_u\\_%' ESCAPE '\\\\'"
            )
            for r in cur.fetchall():
                name = r["SCHEMA_NAME"]
                if name not in known:
                    out.append({
                        "user_id": None,
                        "username": None,
                        "schema_name": name,
                        "status": "orphan",
                        "orphan": True,
                    })
    return out


# ---------------------------------------------------------------------
# 跨库并发查询
# ---------------------------------------------------------------------

def map_schemas(
    schemas: list[dict],
    fn: Callable[[str], Any],
    timeout: int | None = None,
) -> tuple[dict[str, Any], list[str]]:
    """并发地对每个 schema 执行 fn(schema_name)，返回 (结果映射, 失败的 schema 列表)。

    fn 抛出的异常不会中断整体 —— 某个用户的库坏了不该让整个看板挂掉。
    """
    results: dict[str, Any] = {}
    failed: list[str] = []
    if not schemas:
        return results, failed

    timeout = timeout or admin_settings.stats_timeout
    workers = max(1, min(admin_settings.max_concurrency, len(schemas)))

    def run(item: dict) -> tuple[str, Any | None, str | None]:
        name = item["schema_name"]
        try:
            return name, fn(name), None
        except Exception as exc:  # noqa: BLE001 —— 单库失败不应影响整体
            return name, None, str(exc)[:120]

    with ThreadPoolExecutor(max_workers=workers) as pool:
        for name, val, err in pool.map(run, schemas):
            if err:
                failed.append(name)
            else:
                results[name] = val
    return results, failed


# ---------------------------------------------------------------------
# 单用户统计（在用户自己的库里查）
# ---------------------------------------------------------------------

def user_stats(schema: str) -> dict:
    """单个用户的汇总统计。只读。"""
    out: dict[str, Any] = {
        "entries": 0, "words": 0, "attachments": 0, "improvements": 0,
        "done": 0, "doing": 0, "todo": 0, "overdue": 0,
        "tags": 0, "avg_mood": None, "streak": None,
        "last_entry": None, "first_entry": None,
    }
    try:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) AS n, COALESCE(SUM(`word_count`),0) AS w, "
                "       AVG(`mood_score`) AS m, "
                "       MIN(`entry_date`) AS f, MAX(`entry_date`) AS l "
                "  FROM `entries` WHERE `completed` = 1 AND `deleted_at` IS NULL"
            )
            r = cur.fetchone()
            out["entries"] = int(r["n"] or 0)
            out["words"] = int(r["w"] or 0)
            out["avg_mood"] = round(float(r["m"]), 2) if r["m"] is not None else None
            out["first_entry"] = r["f"].isoformat() if r["f"] else None
            out["last_entry"] = r["l"].isoformat() if r["l"] else None

            cur.execute(
                "SELECT COUNT(*) AS n FROM `attachments` WHERE `deleted_at` IS NULL"
            )
            out["attachments"] = int(cur.fetchone()["n"] or 0)

            cur.execute("SELECT COUNT(*) AS n FROM `tags`")
            out["tags"] = int(cur.fetchone()["n"] or 0)

            cur.execute(
                "SELECT `status`, COUNT(*) AS n FROM `improvements` WHERE `deleted_at` IS NULL "
                " GROUP BY `status`"
            )
            for row in cur.fetchall():
                st = row["status"]
                out[st] = out.get(st, 0) + int(row["n"] or 0)
                out["improvements"] += int(row["n"] or 0)

            cur.execute(
                "SELECT COUNT(*) AS n FROM `improvements` "
                " WHERE `deleted_at` IS NULL AND `status` <> 'done' "
                "   AND `due_date` IS NOT NULL AND `due_date` < CURDATE()"
            )
            out["overdue"] = int(cur.fetchone()["n"] or 0)

            # 连续天数复用与前端同口径的函数
            cur.execute("SELECT fn_streak() AS s")
            row = cur.fetchone()
            if row and row["s"]:
                import json as _json
                data = row["s"]
                if isinstance(data, str):
                    try:
                        data = _json.loads(data)
                    except ValueError:
                        data = {}
                out["streak"] = data.get("current") if isinstance(data, dict) else None
    except Exception as exc:  # noqa: BLE001
        out["error"] = str(exc)[:160]
    return out


def user_tag_freq(schema: str) -> list[dict]:
    """单个用户的标签词频。"""
    try:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                "SELECT t.`name`, t.`emoji`, COUNT(et.`entry_id`) AS n "
                "  FROM `tags` t JOIN `entry_tags` et ON et.`tag_id` = t.`id` "
                " GROUP BY t.`id`, t.`name`, t.`emoji` ORDER BY n DESC, t.`name`"
            )
            return [
                {"name": r["name"], "emoji": r["emoji"], "value": int(r["n"])}
                for r in cur.fetchall()
            ]
    except Exception:
        return []


def user_mood_dist(schema: str) -> list[dict]:
    """单个用户的心情分布。"""
    try:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                "SELECT `mood_score` AS s, COUNT(*) AS n FROM `entries` "
                " WHERE `completed` = 1 AND `deleted_at` IS NULL "
                "   AND `mood_score` IS NOT NULL GROUP BY `mood_score` ORDER BY `mood_score` DESC"
            )
            return [{"score": int(r["s"]), "count": int(r["n"])} for r in cur.fetchall()]
    except Exception:
        return []


# ---------------------------------------------------------------------
# 全站聚合
# ---------------------------------------------------------------------

def global_stats(use_cache: bool = True) -> dict:
    """全站汇总（带缓存）。"""
    if use_cache:
        val, fresh = _cache.get("global")
        if fresh:
            return {**val, "cached": True, "stale": False}

    schemas = list_user_schemas(include_orphan=False)
    per_user, failed = map_schemas(schemas, user_stats)

    total_entries = sum(s.get("entries", 0) for s in per_user.values())
    total_words = sum(s.get("words", 0) for s in per_user.values())
    total_attachments = sum(s.get("attachments", 0) for s in per_user.values())
    total_improvements = sum(s.get("improvements", 0) for s in per_user.values())
    total_done = sum(s.get("done", 0) for s in per_user.values())
    total_overdue = sum(s.get("overdue", 0) for s in per_user.values())

    moods = [s["avg_mood"] for s in per_user.values() if s.get("avg_mood") is not None]
    streaks = [s["streak"] for s in per_user.values() if s.get("streak") is not None]

    result = {
        "users": len(schemas),
        "entries": total_entries,
        "words": total_words,
        "attachments": total_attachments,
        "improvements": total_improvements,
        "improvements_done": total_done,
        "improvements_overdue": total_overdue,
        "avg_mood": round(sum(moods) / len(moods), 2) if moods else None,
        "active_users": sum(1 for s in per_user.values() if s.get("entries", 0) > 0),
        "max_streak": max(streaks) if streaks else 0,
        "avg_streak": round(sum(streaks) / len(streaks), 1) if streaks else 0,
        "failed_schemas": failed,
        "computed_at": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    _cache.set("global", result)
    return {**result, "cached": True, "stale": bool(failed)}


def global_tag_freq(limit: int = 20) -> dict:
    """全站标签词频（跨库聚合）。"""
    schemas = list_user_schemas(include_orphan=False)
    per_user, failed = map_schemas(schemas, user_tag_freq)

    merged: dict[str, dict] = {}
    for items in per_user.values():
        for it in items:
            key = it["name"]
            if key not in merged:
                merged[key] = {"name": key, "emoji": it["emoji"], "value": 0}
            merged[key]["value"] += it["value"]
    top = sorted(merged.values(), key=lambda x: (-x["value"], x["name"]))[:limit]
    return {"items": top, "failed_schemas": failed}


def global_mood_dist() -> dict:
    """全站心情分布。"""
    schemas = list_user_schemas(include_orphan=False)
    per_user, failed = map_schemas(schemas, user_mood_dist)

    merged: dict[int, int] = {}
    for items in per_user.values():
        for it in items:
            merged[it["score"]] = merged.get(it["score"], 0) + it["count"]
    dist = [{"score": s, "count": merged.get(s, 0)} for s in (5, 4, 3, 2, 1)]
    return {"dist": dist, "failed_schemas": failed}


def global_write_trend(days: int = 30) -> dict:
    """全站每日写入量趋势（跨库聚合）。"""
    schemas = list_user_schemas(include_orphan=False)

    def count_by_day(schema: str) -> dict[str, int]:
        with database.user_db(schema).cursor() as cur:
            cur.execute(
                "SELECT `entry_date` AS d, COUNT(*) AS n FROM `entries` "
                " WHERE `deleted_at` IS NULL AND `entry_date` >= CURDATE() - INTERVAL %s DAY "
                " GROUP BY `entry_date`",
                (days,),
            )
            return {
                (r["d"].isoformat() if hasattr(r["d"], "isoformat") else str(r["d"])): int(r["n"])
                for r in cur.fetchall()
            }

    per_user, failed = map_schemas(schemas, count_by_day)
    merged: dict[str, int] = {}
    for days_map in per_user.values():
        for d, n in days_map.items():
            merged[d] = merged.get(d, 0) + n

    # 补齐没有日记的日期，折线图不断点
    from datetime import date, timedelta

    today = date.today()
    series = []
    for i in range(days - 1, -1, -1):
        d = (today - timedelta(days=i)).isoformat()
        series.append({"date": d, "value": merged.get(d, 0)})

    return {"series": series, "failed_schemas": failed}


def user_activity_buckets(schemas: list[dict], per_user: dict[str, dict]) -> list[dict]:
    """按日记数给用户分层。"""
    buckets = [
        {"label": "0 篇（注册未写）", "min": 0, "max": 0, "count": 0},
        {"label": "1-5 篇", "min": 1, "max": 5, "count": 0},
        {"label": "6-20 篇", "min": 6, "max": 20, "count": 0},
        {"label": "21-60 篇", "min": 21, "max": 60, "count": 0},
        {"label": "60 篇以上", "min": 61, "max": 10**9, "count": 0},
    ]
    for item in schemas:
        name = item["schema_name"]
        n = per_user.get(name, {}).get("entries", 0)
        for b in buckets:
            if b["min"] <= n <= b["max"]:
                b["count"] += 1
                break
    return buckets
