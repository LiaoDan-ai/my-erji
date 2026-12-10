#!/usr/bin/env python
"""启动后台管理端。

用法：
    python run.py                 # 默认 127.0.0.1:8001
    python run.py --port 9001
    python run.py --reload

环境变量见 .env.example（管理员白名单、高危操作开关等）。
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "005.后端开发"))


def main() -> None:
    parser = argparse.ArgumentParser(description="日记本 后台管理端")
    parser.add_argument("--host", default=os.environ.get("DIARY_ADMIN_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("DIARY_ADMIN_PORT", "8001")))
    parser.add_argument("--reload", action="store_true")
    parser.add_argument("--log-level", default=os.environ.get("DIARY_LOG_LEVEL", "info"))
    args = parser.parse_args()

    import uvicorn

    print(f"[diary-admin] starting at http://{args.host}:{args.port}")
    print(f"  docs: http://{args.host}:{args.port}/docs")
    uvicorn.run(
        "admin.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level=args.log_level,
    )


if __name__ == "__main__":
    main()
