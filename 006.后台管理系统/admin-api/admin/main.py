"""后台管理端 · FastAPI 入口。

启动：
    python run.py
    或
    python -m uvicorn admin.main:app --port 8001

接口文档：http://127.0.0.1:8001/docs

与 005 用户端服务的关系
  · 复用 005 的连接池、配置、密码学（通过 import app.*）
  · 数据在同一个 MySQL 里，但走独立的路由前缀 /api/admin/*
  · 不新增任何数据库对象 —— 只读现有表 / 改现有数据 / 调用已有过程
"""

from __future__ import annotations

import sys
from pathlib import Path

# 复用 005 的 app 包
_HERE = Path(__file__).resolve().parent
_SHARED = _HERE.parent.parent.parent / "005.后端开发"
if str(_SHARED) not in sys.path:
    sys.path.insert(0, str(_SHARED))

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.config import settings as db_settings  # noqa: E402

from .config import admin_settings  # noqa: E402
from .routers import admin_auth, admin_ops, admin_stats, admin_users  # noqa: E402

app = FastAPI(
    title="日记本 · 后台管理 API",
    description="运营/客服用的管理后台。只读写数据，不修改数据库结构。",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=db_settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin_auth.router)
app.include_router(admin_stats.router)
app.include_router(admin_users.router)
app.include_router(admin_ops.router)


@app.get("/api/admin/health")
def health() -> dict:
    """健康检查。顺带报告白名单是否配好。"""
    return {
        "ok": True,
        "service": "diary-admin-api",
        "version": app.version,
        "admin_configured": admin_settings.is_admin_configured,
        "admin_users": list(admin_settings.admin_users),
        "allow_reset_password": admin_settings.allow_reset_password,
        "allow_delete_account": admin_settings.allow_delete_account,
        "allow_view_content": admin_settings.allow_view_content,
    }


@app.get("/")
def root() -> dict:
    return {
        "service": "日记本 后台管理 API",
        "docs": "/docs",
        "health": "/api/admin/health",
        "login": "/api/admin/login",
    }
