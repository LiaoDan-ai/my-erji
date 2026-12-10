#!/usr/bin/env python
"""管理端接口探针 —— 登录后逐个打接口，打印结果。

口令从 .env 读（DIARY_ADMIN_TEST_PASSWORD），不写进命令行。
用法：
    python tests/probe.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = os.environ.get("DIARY_ADMIN_BASE", "http://127.0.0.1:8001")
ENV = Path(__file__).resolve().parent.parent / ".env"


def env_value(key: str, default: str = "") -> str:
    if ENV.exists():
        for line in ENV.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith(key + "="):
                return line.split("=", 1)[1].strip()
    return os.environ.get(key, default)


def call(method: str, path: str, body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {"raw": raw[:300]}


PROBES = [
    ("GET", "/api/admin/me", None),
    ("GET", "/api/admin/overview", None),
    ("GET", "/api/admin/registration-trend", None),
    ("GET", "/api/admin/write-trend", None),
    ("GET", "/api/admin/databases", None),
    ("GET", "/api/admin/analytics", None),
    ("GET", "/api/admin/users", None),
    ("GET", "/api/admin/users/1", None),
    ("GET", "/api/admin/sessions", None),
    ("GET", "/api/admin/push", None),
    ("GET", "/api/admin/reminders", None),
    ("GET", "/api/admin/sync", None),
    ("GET", "/api/admin/ops/consistency", None),
    ("GET", "/api/admin/ops/processlist", None),
    ("GET", "/api/admin/audit", None),
]


def main() -> int:
    user = env_value("DIARY_ADMIN_TEST_USER", "验证用户")
    pwd = env_value("DIARY_ADMIN_TEST_PASSWORD")
    if not pwd:
        print("请在 .env 里设置 DIARY_ADMIN_TEST_PASSWORD（仅用于本地探测，不入库）")
        return 2

    st, r = call("POST", "/api/admin/login", {"username": user, "password": pwd})
    if st != 200:
        print(f"登录失败：{st} {r}")
        return 1
    token = r["token"]
    print(f"登录成功：{r['user']['username']}\n")

    bad = 0
    for method, path, body in PROBES:
        st, r = call(method, path, body, token)
        flag = "OK  " if st == 200 else "FAIL"
        if st != 200:
            bad += 1
        note = ""
        if path.endswith("/databases") and st == 200:
            note = f" — {len(r.get('databases', []))} 个库"
        elif path.endswith("/consistency") and st == 200:
            note = f" — {len(r.get('issues', []))} 个问题"
        elif path.endswith("/users") and st == 200:
            note = f" — 共 {r.get('total')} 用户"
        elif path.endswith("/users/1") and st == 200:
            note = f" — {r.get('user', {}).get('username')}"
        print(f"  [{flag}] {st} {method} {path}{note}")
        if st != 200:
            print(f"         {json.dumps(r, ensure_ascii=False)[:300]}")

    print(f"\n{len(PROBES) - bad}/{len(PROBES)} 通过")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
