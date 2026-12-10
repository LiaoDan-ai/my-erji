#!/usr/bin/env python
"""数据库迁移：用后端自己的连接执行 004 的 DDL 脚本。

用法：
    python -m app.migrate              # 建/更新 diary_meta + 模板 schema
    python -m app.migrate --user diary_u_xxx   # 把用户级对象部署到某个 schema

凭据从 .env / 环境变量读，不出现在命令行。
"""

from __future__ import annotations

import argparse
import sys

from . import db as database
from . import sqlrunner
from .config import settings


def run_script(script: str, database_name: str | None) -> int:
    """执行一个 SQL 脚本。"""
    statements = sqlrunner.split_statements(sqlrunner.read_script(script))
    target = database.meta_db if database_name is None else database.user_db(database_name)
    ok = 0
    with target.cursor(database_name) as cur:
        for stmt in statements:
            stmt = sqlrunner.strip_db_qualifiers(stmt)
            if not stmt:
                continue
            try:
                cur.execute(stmt)
                ok += 1
            except Exception as exc:
                print(f"  [FAIL] {stmt.splitlines()[0][:70]}")
                print(f"         {exc}")
                return 1
        cur.connection.commit()
    print(f"  {script}: {ok} 条语句执行完成（目标库 {database_name or settings.db_meta_name}）")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="日记本数据库迁移")
    ap.add_argument("--user", default=None, help="只部署到指定用户 schema")
    args = ap.parse_args()

    if args.user:
        print(f"▸ 部署用户级对象到 {args.user}")
        return run_script("03-views-routines.sql", args.user)

    print("▸ 迁移 diary_meta（账号元库）")
    if run_script("01-schema-core.sql", settings.db_meta_name) != 0:
        return 1

    print("▸ 迁移模板 schema")
    if run_script("02-schema-user.sql", "diary_u_template") != 0:
        return 1

    print("▸ 部署模板库的用户级对象")
    if run_script("03-views-routines.sql", "diary_u_template") != 0:
        return 1

    print("\n✓ 迁移完成")
    return 0


if __name__ == "__main__":
    sys.exit(main())
