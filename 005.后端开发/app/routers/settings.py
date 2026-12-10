"""用户设置路由。

前端的设置存在 localStorage（设备本地）。有账号之后，
设置也同步到服务端，这样换设备登录时设置跟着走。

键值型存储（user_settings 表），新增设置项不用改表结构。
"""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from .. import db as database
from ..deps import current_user

router = APIRouter(prefix="/api/settings", tags=["设置"])


class SettingsPatch(BaseModel):
    values: dict


@router.get("")
def get_settings(user: dict = Depends(current_user)) -> dict:
    with database.user_db(user["schema_name"]).cursor() as cur:
        cur.execute("SELECT setting_key, setting_value FROM user_settings")
        rows = cur.fetchall()
    out: dict = {}
    for r in rows:
        raw = r["setting_value"]
        if raw is None:
            continue
        try:
            out[r["setting_key"]] = json.loads(raw)
        except (TypeError, ValueError):
            out[r["setting_key"]] = raw
    return {"settings": out}


@router.put("")
def put_settings(payload: SettingsPatch, user: dict = Depends(current_user)) -> dict:
    with database.user_db(user["schema_name"]).cursor() as cur:
        for key, value in payload.values.items():
            cur.execute(
                """
                INSERT INTO user_settings (`setting_key`, `setting_value`)
                VALUES (%s, %s)
                ON DUPLICATE KEY UPDATE `setting_value` = VALUES(`setting_value`)
                """,
                (key, json.dumps(value, ensure_ascii=False)),
            )
        cur.connection.commit()
    return {"ok": True}


@router.delete("/{key}")
def delete_setting(key: str, user: dict = Depends(current_user)) -> dict:
    with database.user_db(user["schema_name"]).cursor() as cur:
        cur.execute("DELETE FROM user_settings WHERE setting_key = %s", (key,))
        cur.connection.commit()
    return {"ok": True}
