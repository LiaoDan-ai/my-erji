#!/usr/bin/env python
"""附件接口端到端测试。

覆盖前端（002 与跨端 007）实际会走的完整链路：
    建日记 → 传附件（带 entry_id）→ 读日记看派生出的 attachments 数组
    → 下载附件比对二进制 → 删除附件 → 再读日记确认已清空

用法：
    python tests/attachments.py            # 需要后端已在 127.0.0.1:8000 运行
    python tests/attachments.py --base http://127.0.0.1:8000
"""

from __future__ import annotations

import argparse
import base64
import json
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

    uname = "附件测试" + uuid.uuid4().hex[:6]
    pwd = "test1234"

    # 一张 3x2 的真 PNG（内容不重要，只验二进制能原样回来）
    png = bytes.fromhex(
        "89504e470d0a1a0a0000000d494844520000000300000002080600000072b60f24"
        "0000000c4944415408d76360000002000100ffff03000006000557bfabd4000000"
        "0049454e44ae426082"
    )

    print("=== 1. 注册 ===")
    st, r = call("POST", "/api/auth/register", {"username": uname, "password": pwd})
    check("注册成功", st == 201, f"status={st} {r}")
    if st != 201:
        return 1
    token = r["token"]

    print("=== 2. 先建日记（附件表对 entry_id 有外键） ===")
    eid = "att-" + uuid.uuid4().hex[:8]
    st, r = call(
        "PUT",
        f"/api/entries/{eid}",
        {
            "date": "2026-12-09",
            "title": "12月9日",
            "mood": {"score": 4, "tags": []},
            "happy": ["传了张图"],
            "unhappy": [],
            "reflection": "",
            "improvements": [],
            "gains": [],
            "tags": [],
        },
        token,
    )
    check("日记落盘成功", st == 200, f"status={st} {r}")

    print("=== 3. 传附件 ===")
    aid = "img-" + uuid.uuid4().hex[:8]
    st, r = call(
        "POST",
        "/api/attachments",
        {
            "id": aid,
            "entry_id": eid,
            "mime": "image/jpeg",
            "width": 3,
            "height": 2,
            "data_base64": base64.b64encode(png).decode("ascii"),
        },
        token,
    )
    check("上传附件成功", st == 200 and r.get("ok"), f"status={st} {r}")
    check("返回的字节数正确", r.get("size") == len(png), f"size={r.get('size')} 期望={len(png)}")

    print("=== 4. 缺 entry_id 必须被拒 ===")
    st, r = call(
        "POST",
        "/api/attachments",
        {"id": "x-" + uuid.uuid4().hex[:6], "mime": "image/jpeg", "data_base64": "AA=="},
        token,
    )
    check("缺 entry_id 返回 422", st == 422, f"status={st} {r}")

    print("=== 5. 日记里能读回附件数组（服务端从 attachments 表派生） ===")
    st, r = call("GET", f"/api/entries/{eid}", token=token)
    atts = (r.get("entry") or {}).get("attachments") or []
    check("日记带出 1 个附件", len(atts) == 1, f"实际 {len(atts)}：{atts}")
    if atts:
        check("附件 id 一致", atts[0].get("id") == aid, str(atts[0]))
        check("附件 mime 正确", atts[0].get("mime") == "image/jpeg", str(atts[0]))
        check("附件尺寸正确", atts[0].get("width") == 3 and atts[0].get("height") == 2, str(atts[0]))
        check("附件字节数正确", atts[0].get("size") == len(png), str(atts[0]))

    print("=== 6. 下载附件，二进制原样回来 ===")
    st, r = call("GET", f"/api/attachments/{aid}", token=token)
    check("下载成功", st == 200, f"status={st} {r}")
    got = base64.b64decode(r.get("data_base64") or "")
    check("二进制与上传时一致", got == png, f"长度 {len(got)} 期望 {len(png)}")
    check("mime 一致", r.get("mime") == "image/jpeg", str(r.get("mime")))

    print("=== 7. 删除附件 ===")
    st, r = call("DELETE", f"/api/attachments/{aid}", token=token)
    check("删除成功", st == 200 and r.get("ok"), f"status={st} {r}")
    st, r = call("GET", f"/api/entries/{eid}", token=token)
    atts = (r.get("entry") or {}).get("attachments") or []
    check("日记里附件已清空", len(atts) == 0, f"实际 {len(atts)}")
    st, r = call("GET", f"/api/attachments/{aid}", token=token)
    check("再下载返回 404", st == 404, f"status={st}")

    print("=== 8. 清理 ===")
    st, r = call("DELETE", "/api/auth/account", {"password": pwd}, token)
    check("注销测试账号", st == 200, f"status={st} {r}")

    print(f"\n通过 {PASS} 项，失败 {FAIL} 项")
    for f in FAILURES:
        print("  - " + f)
    return 1 if FAIL else 0


if __name__ == "__main__":
    raise SystemExit(main())
