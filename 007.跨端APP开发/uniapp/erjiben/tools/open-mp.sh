#!/usr/bin/env bash
# =====================================================================
# open-mp.sh —— 编译微信小程序并用微信开发者工具打开正确目录
#
# 为什么需要它
#   微信开发者工具要导入的是**编译产物**（含 app.json），
#   不是 uni-app 源码目录。直接打开项目根会报：
#     [app.json 文件内容错误] app.json is not found in the project root directory
#
# 用法
#   ./tools/open-mp.sh              # 编译 dev 并打开
#   ./tools/open-mp.sh --build      # 编译 release 再打开
#   ./tools/open-mp.sh --no-open    # 只编译不打开
# =====================================================================
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
MODE=dev
OPEN=1

for arg in "$@"; do
  case "$arg" in
    --build) MODE=build ;;
    --no-open) OPEN=0 ;;
  esac
done

cd "$ROOT"

echo "▸ 编译微信小程序（$MODE）…"
if [ "$MODE" = "build" ]; then
  npm run build:mp-weixin || exit 1
else
  npm run dev:mp-weixin || exit 1
fi

OUT="$ROOT/unpackage/dist/$MODE/mp-weixin"
if [ ! -f "$OUT/app.json" ]; then
  echo "✗ 产物异常：$OUT/app.json 不存在" >&2
  exit 1
fi

echo "✓ 编译完成：$OUT"
echo "  微信开发者工具要导入这个目录（不是项目根目录）"

if [ "$OPEN" = "1" ]; then
  # 找微信开发者工具
  WXDEV=""
  for c in \
    "/c/Program Files (x86)/Tencent/微信web开发者工具/cli.bat" \
    "/c/Program Files/Tencent/微信web开发者工具/cli.bat" \
    "$HOME/AppData/Local/微信开发者工具/cli.bat" \
    "/c/Program Files (x86)/Tencent/微信开发者工具/cli.bat"; do
    [ -f "$c" ] && WXDEV="$c" && break
  done

  if [ -n "$WXDEV" ]; then
    echo "▸ 用微信开发者工具打开…"
    WINDIR_OUT=$(echo "$OUT" | sed 's|^/d/|D:/|' | sed 's|^/c/|C:/|')
    cmd //c "\"$WXDEV\" open --project \"$WINDIR_OUT\"" 2>&1 | head -3
  else
    echo "  （未找到微信开发者工具 cli.bat，请手动导入上面的目录）"
    echo "  常见路径：微信开发者工具 → 设置 → 安全设置 → 服务端口（开启 CLI）"
  fi
fi
