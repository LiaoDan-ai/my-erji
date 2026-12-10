#!/usr/bin/env python
"""把整个项目同步到 GitHub（GitHub REST API / Git Data API）。

为什么不用 git push：
    本机到 github.com:443 不通（只有 api.github.com 通），所以走 API。

流程：
    1) 取 main 分支当前 commit 与其 tree
    2) 每个文件建一个 blob（二进制统一 base64）
    3) 以 base_tree 为基础建新 tree（没动的文件自动继承）
    4) 建 commit
    5) 更新 ref（force=false）

token 从 ~/.claude.json 的 MCP 配置里读，只存在于内存，不回显、不落盘。

用法：
    python tools/push-github.py "提交说明"
"""

from __future__ import annotations

import base64
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

OWNER = "LiaoDan-ai"
REPO = "my-erji"
BRANCH = "main"
API = f"https://api.github.com/repos/{OWNER}/{REPO}"
CFG = Path.home() / ".claude.json"

# 排除规则（与 .gitignore 对齐）
IGNORE_DIRS = {
    ".git", "node_modules", "unpackage", "dist", "build", "tmp-shots",
    "__pycache__", ".pytest_cache", ".venv", "venv", ".cache", ".idea", ".vscode",
}
IGNORE_FILES = {".env", ".env.local", ".DS_Store", "Thumbs.db"}
IGNORE_EXT = (".tmp", ".log", ".pyc", ".swp")
# 重命名时留下的旧目录（内容是别处的旧副本）
EXCLUDE_TOP = {"006.后端管理系统"}


def read_token() -> str:
    raw = json.loads(CFG.read_text(encoding="utf-8"))
    found: list[str] = []

    def scan(obj):
        for name, cfg in (obj or {}).items():
            if name == "github" and cfg:
                auth = (cfg.get("headers") or {}).get("Authorization") or ""
                if auth:
                    found.append(auth.replace("Bearer ", "").strip())

    scan(raw.get("mcpServers"))
    for proj in (raw.get("projects") or {}).values():
        scan(proj.get("mcpServers"))
    if not found:
        raise SystemExit("未找到 GitHub token")
    return found[0]


TOKEN = read_token()


def api(method: str, path: str, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", f"Bearer {TOKEN}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")[:400]
        raise SystemExit(f"{method} {path} → {e.code} {raw}")


def collect(root: Path) -> list[Path]:
    out: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = Path(dirpath).relative_to(root)
        if rel_dir.parts and rel_dir.parts[0] in EXCLUDE_TOP:
            dirnames[:] = []
            continue
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
        for name in filenames:
            if name in IGNORE_FILES or name.endswith(IGNORE_EXT):
                continue
            out.append(Path(dirpath) / name)
    return out


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    message = (sys.argv[1] if len(sys.argv) > 1 else
               "feat: 同步日记本项目（后端 / 跨端 APP / 后台管理）")

    files = collect(root)
    total = sum(f.stat().st_size for f in files)
    print(f"待推送 {len(files)} 个文件（{total/1024:.0f} KB）→ {OWNER}/{REPO}@{BRANCH}")

    ref = api("GET", f"/git/ref/heads/{BRANCH}")
    base_commit = ref["object"]["sha"]
    base_tree = api("GET", f"/git/commits/{base_commit}")["tree"]["sha"]
    print("基线 commit:", base_commit[:10], " tree:", base_tree[:10])

    entries = []
    for i, f in enumerate(files, 1):
        content = base64.b64encode(f.read_bytes()).decode("ascii")
        blob = api("POST", "/git/blobs", {"content": content, "encoding": "base64"})
        rel = f.relative_to(root).as_posix()
        entries.append({"path": rel, "mode": "100644", "type": "blob", "sha": blob["sha"]})
        if i % 25 == 0:
            print(f"  blob {i}/{len(files)}")

    tree = api("POST", "/git/trees", {"base_tree": base_tree, "tree": entries})
    print("新 tree:", tree["sha"][:10], f"（{len(tree['tree'])} 个条目）")

    commit = api("POST", "/git/commits", {
        "message": message, "tree": tree["sha"], "parents": [base_commit],
    })
    print("新 commit:", commit["sha"][:10])

    updated = api("PATCH", f"/git/refs/heads/{BRANCH}", {"sha": commit["sha"], "force": False})
    print("✓ 推送完成:", updated["ref"], updated["object"]["sha"][:12])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
