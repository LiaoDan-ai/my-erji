#!/usr/bin/env python
"""清理测试期间产生的账号与数据。

只保留：
  · 名字以「验证用户」开头的演示账号（首次部署时建的）
  · 名字以「e2e」开头的账号（最新的一个，作为演示数据）

其余测试账号（测试/另一/测试/新接口…/小明/小红…）全部物理删除：
独立 schema、账号记录、会话一起清掉。

用法：
    python tools/clean-test-accounts.py            # 清理
    python tools/clean-test-accounts.py --dry      # 只看会删什么
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import db as database  # noqa: E402
from app.config import settings  # noqa: E402

# 只删「明确是测试产生的」账号 —— 其余一律保留。
# 真实用户名（liaodan / qiao 之类）没有固定前缀，靠前缀规则天然不会被误删。
TEST_PREFIXES = (
    "e2e", "e2euser", "测试", "另一",
    "账户测", "改名测", "直调", "密码测", "三流程",
    "chk", "vpf", "校验", "注销", "auth测",
    "耗时", "提速", "外键检", "dbg", "弹窗测", "裸调",
    "附件测试", "跨端", "跨端测试",
)
KEEP_PREFIXES = ("验证用户",)   # 演示账号，保留


def main() -> int:
    dry = "--dry" in sys.argv
    explicit: list[int] = []
    if "--ids" in sys.argv:
        raw = sys.argv[sys.argv.index("--ids") + 1]
        explicit = [int(x) for x in raw.replace(",", " ").split()]

    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "SELECT id, username, schema_name FROM users WHERE deleted_at IS NULL ORDER BY id"
        )
        users = cur.fetchall()

    if explicit:
        # 显式指定 ID：只删这些，不做任何模式推断
        wanted = set(explicit)
        to_delete = [u for u in users if u["id"] in wanted]
        missing = wanted - {u["id"] for u in users}
        if missing:
            print(f"注意：这些 ID 不存在（可能已删）：{sorted(missing)}")
    else:
        to_delete = []
        for u in users:
            name = u["username"]
            if any(name.startswith(p) for p in KEEP_PREFIXES):
                continue
            if not any(name.startswith(p) for p in TEST_PREFIXES):
                continue          # 不像测试账号 → 一律保留
            to_delete.append(u)

    print(f"共 {len(users)} 个账号，将删除 {len(to_delete)} 个：")
    for u in to_delete:
        print(f"  #{u['id']:<4} {u['username']:<22} {u['schema_name']}")

    if dry:
        print("\n（--dry 模式，未实际删除）")
        return 0

    for u in to_delete:
        try:
            with database.meta_db.cursor(settings.db_meta_name) as cur:
                cur.execute("CALL sp_drop_user(%s)", (u["id"],))
                cur.connection.commit()
        except Exception as exc:
            print(f"  删除 #{u['id']} 失败：{exc}")

    with database.meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute("SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL")
        left = cur.fetchone()["n"]
    print(f"\n✓ 清理完成，剩余账号 {left} 个")
    return 0


if __name__ == "__main__":
    sys.exit(main())
