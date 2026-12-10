#!/usr/bin/env python
"""启动日记本后端。

用法：
    python run.py                 # 默认 127.0.0.1:8000
    python run.py --port 9000     # 换端口
    python run.py --reload        # 开发模式（改代码自动重启）

数据库连接用环境变量配置（见 app/config.py）：
    DIARY_DB_HOST / DIARY_DB_PORT / DIARY_DB_USER / DIARY_DB_PASSWORD
"""

from __future__ import annotations

import argparse
import os
import sys

# 允许 `python run.py` 直接跑（把项目根目录放进模块搜索路径）
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def main() -> None:
    parser = argparse.ArgumentParser(description="日记本后端")
    parser.add_argument("--host", default=os.environ.get("DIARY_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("DIARY_PORT", "8000")))
    parser.add_argument("--reload", action="store_true", help="开发模式，改代码自动重启")
    parser.add_argument(
        "--log-level", default=os.environ.get("DIARY_LOG_LEVEL", "info")
    )
    args = parser.parse_args()

    import uvicorn

    print(f"[diary-api] starting at http://{args.host}:{args.port}")
    print(f"  docs: http://{args.host}:{args.port}/docs")
    uvicorn.run(
        "app.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level=args.log_level,
    )


if __name__ == "__main__":
    main()
