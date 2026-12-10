"""日记本 · 后端服务入口。

启动：
    python -m uvicorn app.main:app --reload --port 8000
    或
    python run.py

接口文档：
    http://127.0.0.1:8000/docs
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import attachments, auth, entries, settings as settings_router

app = FastAPI(
    title="日记本 API",
    description="结构化复盘型个人日记 —— 服务端（V1.2 云同步版）",
    version="1.0.0",
)

# 前端是零构建的静态页面，开发期从本地静态服务器打开，需要允许跨域
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

app.include_router(auth.router)
app.include_router(entries.router)
app.include_router(attachments.router)
app.include_router(settings_router.router)


@app.get("/api/health")
def health() -> dict:
    """健康检查。"""
    return {"ok": True, "service": "diary-api", "version": app.version}


@app.get("/")
def root() -> dict:
    return {
        "service": "日记本 API",
        "docs": "/docs",
        "health": "/api/health",
        "auth": "/api/auth",
        "entries": "/api/entries",
    }
