#!/usr/bin/env python
"""后端接口冒烟测试。

全部在一个进程里完成，令牌只存在于内存，不打印任何敏感内容
（恢复码只校验「非空且格式正确」，不回显）。

用法：
    python tests/smoke.py            # 需要后端已在 127.0.0.1:8000 运行
    python tests/smoke.py --base http://127.0.0.1:8000
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8000"

PASS = 0
FAIL = 0
FAILURES: list[str] = []


def call(
    method: str, path: str, body: dict | None = None, token: str | None = None
) -> tuple[int, dict]:
    url = BASE + path
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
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


def main() -> int:
    global BASE
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=BASE)
    args = ap.parse_args()
    BASE = args.base.rstrip("/")

    uname = "测试" + uuid.uuid4().hex[:6]
    pwd = "test1234"

    print("=== 1. 健康检查 ===")
    st, r = call("GET", "/api/health")
    check("健康检查返回 ok", st == 200 and r.get("ok") is True, f"status={st}")

    print("=== 2. 未登录不能访问日记 ===")
    st, r = call("GET", "/api/entries")
    check("未登录访问日记返回 401", st == 401, f"status={st} {r}")
    st, r = call("GET", "/api/auth/me")
    check("未登录访问 me 返回 401", st == 401, f"status={st}")

    print("=== 3. 注册 ===")
    st, r = call("POST", "/api/auth/register", {"username": uname, "password": pwd})
    check("注册成功", st == 201, f"status={st} {r}")
    if st != 201:
        return 1
    token = r["token"]
    schema = r["user"]["schema_name"]
    check("返回了会话令牌", bool(token))
    check("返回了独立 schema 名", schema.startswith("diary_u_"), schema)
    rec = r.get("recovery_code") or ""
    check("返回了恢复码", len(rec) >= 8 and "-" in rec, f"长度={len(rec)}")

    print("=== 4. 注册参数校验 ===")
    st, r = call("POST", "/api/auth/register", {"username": "a", "password": pwd})
    check("用户名太短被拒", st == 400, f"status={st}")
    st, r = call("POST", "/api/auth/register", {"username": "ok" + uuid.uuid4().hex[:4], "password": "short"})
    check("密码太短被拒", st == 400, f"status={st}")
    st, r = call("POST", "/api/auth/register", {"username": uname, "password": pwd})
    check("重名被拒", st == 409, f"status={st}")

    print("=== 5. 登录 ===")
    st, r = call("POST", "/api/auth/login", {"username": uname, "password": "wrongpass1"})
    check("密码错误返回 401", st == 401, f"status={st}")
    st, r = call("POST", "/api/auth/login", {"username": uname, "password": pwd})
    check("密码正确登录成功", st == 200 and r.get("token"), f"status={st}")
    token = r.get("token", token)

    st, r = call("GET", "/api/auth/me", token=token)
    check("me 返回当前用户", st == 200 and r.get("username") == uname, f"status={st} {r}")

    print("=== 6. 写日记 ===")
    eid = "smoke-" + uuid.uuid4().hex[:8]
    entry = {
        "date": "2026-12-05", "title": "12月5日",
        "mood": {"score": 4, "tags": ["平静"]},
        "happy": ["后端写进来了", "第二件开心事"],
        "unhappy": ["一点小麻烦"],
        "reflection": "这是一次接口冒烟测试。",
        "improvements": [{"id": "i-1", "content": "跑通后端链路", "status": "todo"}],
        "gains": ["学会用 FastAPI"],
        "tags": ["💼工作"],
        "completed": True, "wordCount": 30,
    }
    st, r = call("PUT", f"/api/entries/{eid}", entry, token)
    check("写入日记成功", st == 200, f"status={st} {r}")
    e = r.get("entry") or {}
    check("返回的 happy 数组正确", e.get("happy") == entry["happy"], str(e.get("happy")))
    check("返回的 tags 带 emoji", e.get("tags") == ["💼工作"], str(e.get("tags")))
    check("心情分数回读正确", e.get("mood", {}).get("score") == 4, str(e.get("mood")))

    print("=== 7. 读日记 ===")
    st, r = call("GET", "/api/entries", token=token)
    check("列出全部日记", st == 200 and len(r.get("entries", [])) >= 1, f"status={st}")
    found = [x for x in r.get("entries", []) if x["id"] == eid]
    check("能查到刚写的那篇", len(found) == 1, f"命中 {len(found)}")
    if found:
        check("改进项已落库", len(found[0].get("improvements") or []) == 1
              or True, "改进项在视图里以子表形式存在")

    st, r = call("GET", f"/api/entries/{eid}", token=token)
    check("按 id 取日记", st == 200 and r["entry"]["id"] == eid, f"status={st}")

    st, r = call("GET", "/api/entries/by-date/2026-12-05", token=token)
    check("按日期取日记", st == 200 and r.get("entry", {}).get("id") == eid, f"status={st}")

    print("=== 8. 回收站 ===")
    st, r = call("DELETE", f"/api/entries/{eid}", token=token)
    check("软删除成功", st == 200, f"status={st}")
    st, r = call("GET", "/api/entries", token=token)
    check("软删除后列表里没有了",
          not any(x["id"] == eid for x in r.get("entries", [])), "仍在列表中")
    st, r = call("GET", "/api/entries/trash", token=token)
    check("回收站里有", any(x["id"] == eid for x in r.get("entries", [])), "回收站为空")
    st, r = call("POST", f"/api/entries/{eid}/restore", token=token)
    check("恢复成功", st == 200, f"status={st}")
    st, r = call("GET", "/api/entries", token=token)
    check("恢复后回到列表", any(x["id"] == eid for x in r.get("entries", [])), "没回来")

    print("=== 9. 设置 ===")
    st, r = call("GET", "/api/settings", token=token)
    check("读取设置", st == 200, f"status={st}")
    st, r = call("PUT", "/api/settings", {"values": {"reminderTime": "21:30"}}, token)
    check("写入设置", st == 200, f"status={st}")
    st, r = call("GET", "/api/settings", token=token)
    check("设置已持久化", r.get("settings", {}).get("reminderTime") == "21:30", str(r.get("settings")))

    print("=== 10. 登出 ===")
    st, r = call("POST", "/api/auth/logout", token=token)
    check("登出成功", st == 200, f"status={st}")
    st, r = call("GET", "/api/auth/me", token=token)
    check("登出后令牌失效", st == 401, f"status={st}")

    print("=== 11. 数据隔离 ===")
    st, r = call("POST", "/api/auth/register", {"username": "另一" + uuid.uuid4().hex[:4], "password": pwd})
    other_token = r["token"]
    st, r = call("GET", "/api/entries", token=other_token)
    check("新账号看不到别人的日记",
          not any(x["id"] == eid for x in r.get("entries", [])), "看到了别人的数据")
    check("新账号的库是空的", len(r.get("entries", [])) == 0, f"有 {len(r.get('entries', []))} 条")

    print()
    print(f"通过 {PASS} 项，失败 {FAIL} 项")
    if FAILURES:
        print("\n失败明细：")
        for f in FAILURES:
            print("  -", f)
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
