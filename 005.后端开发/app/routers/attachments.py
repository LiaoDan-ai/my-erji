"""附件路由：上传、下载、删除、计数。

二进制本体存 MySQL 的 attachment_blobs 表（生产环境建议换对象存储）。
"""

from __future__ import annotations

import base64

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from .. import db as database
from ..deps import current_user

router = APIRouter(prefix="/api/attachments", tags=["附件"])


class AttachmentIn(BaseModel):
    id: str
    entry_id: str
    mime: str = "image/jpeg"
    width: int | None = None
    height: int | None = None
    data_base64: str


@router.get("/count")
def count(user: dict = Depends(current_user)) -> dict:
    return {"count": database.attachment_count(user["schema_name"])}


@router.post("")
def upload(payload: AttachmentIn, user: dict = Depends(current_user)) -> dict:
    try:
        data = base64.b64decode(payload.data_base64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="附件数据不是合法的 base64") from exc

    database.put_attachment(
        user["schema_name"],
        payload.entry_id,
        {
            "id": payload.id,
            "mime": payload.mime,
            "width": payload.width,
            "height": payload.height,
        },
        data,
    )
    return {"ok": True, "id": payload.id, "size": len(data)}


@router.get("/{attachment_id}")
def download(attachment_id: str, user: dict = Depends(current_user)) -> dict:
    got = database.get_attachment_data(user["schema_name"], attachment_id)
    if not got:
        raise HTTPException(status_code=404, detail="找不到这个附件")
    data, mime = got
    return {
        "id": attachment_id,
        "mime": mime,
        "data_base64": base64.b64encode(data).decode("ascii"),
    }


@router.delete("/{attachment_id}")
def remove(attachment_id: str, user: dict = Depends(current_user)) -> dict:
    ok = database.delete_attachment(user["schema_name"], attachment_id)
    if not ok:
        raise HTTPException(status_code=404, detail="找不到这个附件")
    return {"ok": True}
