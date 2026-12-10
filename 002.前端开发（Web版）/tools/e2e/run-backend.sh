#!/usr/bin/env bash
# =====================================================================
# run-backend.sh —— 跑「服务端版」的 e2e 场景
#
# 为什么需要这个脚本
#   服务端版每次 cdp.mjs 运行都会启动一个新的浏览器实例，
#   localStorage（会话令牌）不跨运行保留。
#   所以「注册登录 + 造数据」的准备工作必须和场景在**同一次运行**里，
#   这里把 setup-backend.json 和场景文件拼成一份再执行。
#
# 用法
#   ./tools/e2e/run-backend.sh                 # 跑全部场景
#   ./tools/e2e/run-backend.sh smoke auth      # 只跑指定场景
# =====================================================================
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
SCEN="$HERE/scenarios"
SETUP="$HERE/setup-backend.json"
BASE="${DIARY_BASE:-http://127.0.0.1:8780/index.html}"
API="${DIARY_API:-http://127.0.0.1:8000/api}"

SCENARIOS=("$@")
if [ ${#SCENARIOS[@]} -eq 0 ]; then
  SCENARIOS=(smoke auth content-persist tag-sync delete-sync reminder streak revoked-session error-grading)
fi

FAILED=0
for name in "${SCENARIOS[@]}"; do
  f="$SCEN/$name.json"
  if [ ! -f "$f" ]; then
    echo "跳过 $name（文件不存在）"
    continue
  fi
  combined="$HERE/.combined-$name.json"

  # 准备 + 场景 合并成一份
  python - "$SETUP" "$f" "$combined" <<'PYEOF'
import json, sys
setup = json.load(open(sys.argv[1], encoding='utf-8'))
scen  = json.load(open(sys.argv[2], encoding='utf-8'))

# 服务端版不再用 seed.html 造数（数据在后端）——去掉这些步骤
scen = [st for st in scen if 'seed.html' not in str(st.get('goto', ''))]

# 场景里的第一个 goto 保留原样，但补足等待时间：
# 服务端往返比 IndexedDB 慢，1500ms 往往不够
for st in scen:
    if 'goto' in st or 'hash' in st:
        st['after'] = max(st.get('after', 0), 2200)

json.dump(setup + scen, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
PYEOF

  printf "%-18s" "$name"
  out=$(cd "$ROOT" && node tools/cdp.mjs shot "$BASE" "" 900 620 "" "$combined" 2>&1)
  problems=$(echo "$out" | grep -cE "✗|• [A-Z一-鿿]|JS 异常" || true)
  echo "问题 $problems 个"
  if [ "$problems" -ne 0 ]; then
    FAILED=$((FAILED + 1))
    echo "$out" | grep -E "✗|• [A-Z一-鿿]|JS 异常" | head -4 | sed 's/^/    /'
  fi
  rm -f "$combined"
done

echo
if [ "$FAILED" -eq 0 ]; then
  echo "✓ 全部场景通过"
else
  echo "✗ $FAILED 个场景有问题"
fi
exit $FAILED
