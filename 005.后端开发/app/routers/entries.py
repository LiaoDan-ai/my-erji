"""日记数据路由。

前端 js/core/store.js 的函数在这里一一对应，
前端把 IndexedDB 实现换成调用这些接口即可，业务代码不用改。

  allEntries()        → GET    /api/entries
  putEntry(entry)     → PUT    /api/entries/{id}
  getEntry(id)        → GET    /api/entries/{id}
  getEntryByDate(d)   → GET    /api/entries/by-date/{date}
  softDelete(id)      → DELETE /api/entries/{id}
  restore(id)         → POST   /api/entries/{id}/restore
  hardDelete(id)      → DELETE /api/entries/{id}/permanent
  deletedEntries()    → GET    /api/entries/trash
  purgeExpired(d)     → POST   /api/entries/trash/purge
"""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from .. import db as database
from ..deps import current_user

router = APIRouter(prefix="/api/entries", tags=["日记"])


def _to_client(row: dict | None) -> dict | None:
    """数据库行 → 前端 entry 形状。

    v_entry_full 视图已经把子表拼成了 JSON 数组，这里统一转回 JS 类型：
      · entry_date → date
      · mood_score → mood.score
      · mood_tags  → mood.tags
      · tags       → 标签数组
    """
    if row is None:
        return None
    mood_tags = row.get("mood_tags")
    if isinstance(mood_tags, str):
        mood_tags = json.loads(mood_tags)
    elif mood_tags is None:
        mood_tags = []

    def _arr(key: str) -> list:
        v = row.get(key)
        if isinstance(v, str):
            return json.loads(v)
        return v or []

    score = row.get("mood_score")

    # 改进项与附件：视图里是 JSON 数组，原样带过去
    def _obj(key: str) -> list:
        v = row.get(key)
        if isinstance(v, str):
            try:
                v = json.loads(v)
            except ValueError:
                return []
        return v or []

    return {
        "id": row["id"],
        "date": row["entry_date"].isoformat()
        if hasattr(row["entry_date"], "isoformat")
        else str(row["entry_date"]),
        "title": row.get("title") or "",
        "mood": {"score": int(score) if score is not None else None, "tags": mood_tags},
        "happy": _arr("happy"),
        "unhappy": _arr("unhappy"),
        "reflection": row.get("reflection") or "",
        "gains": _arr("gains"),
        "tags": _arr("tags"),
        "templateId": row.get("template_id") or "standard5",
        "completed": bool(row.get("completed")),
        "completedAt": _iso(row.get("completed_at")),
        "starred": bool(row.get("starred")),
        "wordCount": int(row.get("word_count") or 0),
        "weather": row.get("weather"),
        "location": row.get("location"),
        "createdAt": _iso(row.get("created_at")),
        "updatedAt": _iso(row.get("updated_at")),
        "deletedAt": _iso(row.get("deleted_at")),
        "syncVersion": int(row.get("sync_version") or 0),
        "schemaVersion": int(row.get("schema_version") or 1),
        "improvements": _obj("improvements"),
        "attachments": _obj("attachments"),
    }


def _iso(v: Any) -> str | None:
    if v is None:
        return None
    if hasattr(v, "isoformat"):
        return v.isoformat()
    return str(v)


# ---------------------------------------------------------------------
# 路由
# ---------------------------------------------------------------------

@router.get("")
def list_all(user: dict = Depends(current_user)) -> dict:
    """全部日记（不含回收站）。"""
    rows = database.list_entries(user["schema_name"])
    return {"entries": [_to_client(r) for r in rows]}


@router.get("/trash")
def list_trash(user: dict = Depends(current_user)) -> dict:
    """回收站。"""
    rows = database.list_deleted(user["schema_name"])
    return {"entries": [_to_client(r) for r in rows]}


@router.get("/by-date/{date_str}")
def get_by_date(date_str: str, user: dict = Depends(current_user)) -> dict:
    """按日期取一篇日记。"""
    row = database.get_entry_by_date(user["schema_name"], date_str)
    return {"entry": _to_client(row)}


@router.get("/{entry_id}")
def get_one(entry_id: str, user: dict = Depends(current_user)) -> dict:
    row = database.get_entry(user["schema_name"], entry_id)
    if not row:
        raise HTTPException(status_code=404, detail="找不到这篇日记")
    return {"entry": _to_client(row)}


@router.put("/{entry_id}")
def put_one(
    entry_id: str,
    payload: dict = Body(...),
    user: dict = Depends(current_user),
) -> dict:
    """写入一篇日记（新建或更新）。

    整份替换：主表 upsert + 五个子表重写 + 全文索引刷新 + 变更流水。
    """
    entry = dict(payload)
    entry["id"] = entry_id
    if not entry.get("date"):
        raise HTTPException(status_code=400, detail="缺少日记日期")
    if entry.get("id") != entry_id:
        raise HTTPException(status_code=400, detail="日记 id 不一致")

    try:
        database.put_entry(user["schema_name"], user["id"], entry)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"保存失败：{exc}") from exc

    row = database.get_entry(user["schema_name"], entry_id)
    return {"entry": _to_client(row)}


@router.delete("/{entry_id}")
def soft_delete_one(entry_id: str, user: dict = Depends(current_user)) -> dict:
    """移进回收站（软删除）。"""
    ok = database.soft_delete(user["schema_name"], entry_id)
    if not ok:
        raise HTTPException(status_code=404, detail="找不到这篇日记")
    return {"ok": True}


@router.post("/{entry_id}/restore")
def restore_one(entry_id: str, user: dict = Depends(current_user)) -> dict:
    """从回收站恢复。"""
    ok = database.restore_entry(user["schema_name"], entry_id)
    if not ok:
        raise HTTPException(status_code=404, detail="回收站里没有这篇日记")
    row = database.get_entry(user["schema_name"], entry_id)
    return {"entry": _to_client(row)}


@router.delete("/{entry_id}/permanent")
def hard_delete_one(entry_id: str, user: dict = Depends(current_user)) -> dict:
    """彻底删除。"""
    ok = database.hard_delete(user["schema_name"], entry_id)
    if not ok:
        raise HTTPException(status_code=404, detail="找不到这篇日记")
    return {"ok": True}


@router.post("/trash/purge")
def purge_trash(
    days: int = Query(30, ge=1, le=3650), user: dict = Depends(current_user)
) -> dict:
    """清理超过保留期的回收站内容。"""
    n = database.purge_expired(user["schema_name"], days)
    return {"purged": n}


@router.post("/purge-empty")
def purge_empty(user: dict = Depends(current_user)) -> dict:
    """清理空草稿（无心情、无正文、无改进项且未完成）。"""
    n = database.purge_empty_entries(user["schema_name"])
    return {"purged": n}
