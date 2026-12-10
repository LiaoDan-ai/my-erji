#!/usr/bin/env python
"""后台管理端接口冒烟测试。

不依赖管理员账号就能跑的部分：
  · 未登录必须被 401 拦截（每个 /api/admin/* 接口都测）
  · 健康检查
  · 伪造令牌被拒
  · 登录参数校验

用法：
    python tests/smoke.py
    python tests/smoke.py --base http://127.0.0.1:8001
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8001"
PASS = 0
FAIL = 0
FAILURES: list[str] = []


def call(method: str, path: str, body: dict | None = None, token: str | None = None):
    url = BASE + path
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {"raw": raw[:200]}


def check(name: str, cond: bool, detail: str = "") -> None:
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  [OK]   {name}")
    else:
        FAIL += 1
        FAILURES.append(f"{name} —— {detail}")
        print(f"  [FAIL] {name}  {detail}")


# 每个 /api/admin/* 接口都必须在未登录时返回 401
GUARDED = [
    ("GET", "/api/admin/me"),
    ("GET", "/api/admin/overview"),
    ("GET", "/api/admin/registration-trend"),
    ("GET", "/api/admin/write-trend"),
    ("GET", "/api/admin/databases"),
    ("GET", "/api/admin/analytics"),
    ("GET", "/api/admin/users"),
    ("GET", "/api/admin/users/1"),
    ("POST", "/api/admin/users/1/lock"),
    ("POST", "/api/admin/users/1/unlock"),
    ("POST", "/api/admin/users/1/disable"),
    ("POST", "/api/admin/users/1/enable"),
    ("POST", "/api/admin/users/1/reset-password"),
    ("POST", "/api/admin/users/1/revoke-sessions"),
    ("DELETE", "/api/admin/users/1"),
    ("GET", "/api/admin/sessions"),
    ("POST", "/api/admin/sessions/1/revoke"),
    ("GET", "/api/admin/push"),
    ("DELETE", "/api/admin/push/1"),
    ("POST", "/api/admin/push/cleanup"),
    ("GET", "/api/admin/reminders"),
    ("POST", "/api/admin/reminders/1/toggle"),
    ("GET", "/api/admin/sync"),
    ("POST", "/api/admin/sync/1/reset"),
    ("GET", "/api/admin/ops/consistency"),
    ("POST", "/api/admin/ops/purge-trash"),
    ("POST", "/api/admin/ops/purge-empty"),
    ("GET", "/api/admin/ops/processlist"),
    ("GET", "/api/admin/audit"),
]


def main() -> int:
    global BASE
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=BASE)
    args = ap.parse_args()
    BASE = args.base.rstrip("/")

    print("=== 1. 健康检查 ===")
    st, r = call("GET", "/api/admin/health")
    check("健康检查返回 ok", st == 200 and r.get("ok") is True, f"status={st}")
    check("报告了白名单配置状态", "admin_configured" in r, str(list(r.keys())))
    check("三个高危开关默认关闭",
          r.get("allow_reset_password") is False
          and r.get("allow_delete_account") is False
          and r.get("allow_view_content") is False, str(r))

    print("=== 2. 未登录必须被拦（每个接口） ===")
    bad = []
    for method, path in GUARDED:
        st, _ = call(method, path)
        if st != 401:
            bad.append(f"{method} {path} → {st}")
    check(f"{len(GUARDED)} 个接口全部返回 401", not bad, "; ".join(bad[:6]))

    print("=== 3. 伪造令牌必须被拒 ===")
    st, _ = call("GET", "/api/admin/users", token="forged-token-not-real")
    check("伪造令牌返回 401", st == 401, f"status={st}")

    print("=== 4. 登录校验 ===")
    # 白名单为空时服务应明确提示「未配置」，而不是假装账号不存在
    st, r = call("POST", "/api/admin/login", {"username": "不存在的人", "password": "x"})
    if st == 503:
        check("白名单未配置时明确提示", "管理员" in str(r.get("detail", "")), str(r))
    else:
        check("不存在的用户名返回 401", st == 401, f"status={st}")
        st, r = call("POST", "/api/admin/login", {"username": "", "password": ""})
        check("空用户名返回 401", st == 401, f"status={st}")

    print()
    print(f"通过 {PASS} 项，失败 {FAIL} 项")
    if FAILURES:
        print("\n失败明细：")
        for f in FAILURES:
            print("  -", f)
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
