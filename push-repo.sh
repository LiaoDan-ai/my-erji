#!/usr/bin/env bash
# =====================================================================
# push-repo.sh —— 把整个项目同步到 GitHub
#
# 走 GitHub REST API（Git Data API）而不是 git push：
#   本机到 github.com:443 不通（只有 api.github.com 通）。
#
# 底层脚本：002.前端开发（Web版）/tools/push-to-github.mjs
#   它从 ~/.claude.json 读 token，token 不落盘、不回显。
#
# 用法：./push-repo.sh "提交说明"
# =====================================================================
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MSG="${1:-feat: 同步日记本项目（后端 / 跨端 APP / 后台管理）}"
cd "$ROOT"
COMMIT_MSG="$MSG" node "002.前端开发（Web版）/tools/push-to-github.mjs" \
  LiaoDan-ai my-erji main "$ROOT"
