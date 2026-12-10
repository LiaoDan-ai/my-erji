#!/usr/bin/env bash
# =====================================================================
# dev.sh —— 一键启动管理端（后端 + 前端）
#
# 用法：
#   ./tools/dev.sh              # 后端 8001 + 前端 8781
#   ./tools/dev.sh --port 8002 # 换后端端口
#
# 前置：005 用户端已在跑（默认 8000），管理端共用同一个 MySQL。
# =====================================================================
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
API_PORT="${DIARY_ADMIN_PORT:-8001}"
WEB_PORT="${DIARY_ADMIN_WEB_PORT:-8781}"

while [ $# -gt 0 ]; do
  case "$1" in
    --port) API_PORT="$2"; shift 2 ;;
    --web-port) WEB_PORT="$2"; shift 2 ;;
    *) echo "未知参数：$1"; exit 1 ;;
  esac
done

cleanup() {
  echo ""
  echo "▸ 停止服务…"
  [ -n "${API_PID:-}" ] && kill "$API_PID" 2>/dev/null
  [ -n "${WEB_PID:-}" ] && kill "$WEB_PID" 2>/dev/null
}
trap cleanup EXIT INT TERM

echo "▸ 启动管理后端（端口 $API_PORT）"
cd "$HERE/admin-api"
[ -f .env ] || { echo "缺少 .env，先 cp .env.example .env"; exit 1; }
python run.py --port "$API_PORT" &
API_PID=$!

echo "▸ 启动管理前端（端口 $WEB_PORT）"
cd "$HERE/admin-web"
python serve.py "$WEB_PORT" &
WEB_PID=$!

sleep 4
echo ""
echo "  管理端   → http://127.0.0.1:$WEB_PORT"
echo "  接口文档 → http://127.0.0.1:$API_PORT/docs"
echo "  按 Ctrl+C 停止"
echo ""

wait
