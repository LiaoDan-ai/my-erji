#!/usr/bin/env bash
# =====================================================================
# deploy-user-schema.sh —— 把用户级对象部署到指定 schema
#
# 为什么需要这个脚本
#   MySQL 的 PREPARE 协议不支持 CREATE PROCEDURE / CREATE FUNCTION，
#   所以存储过程与函数无法在 sp_create_user 内部用动态 SQL 创建，
#   只能由部署脚本在目标 schema 上直接执行 03-views-routines.sql。
#
# 用法
#   ./tools/deploy-user-schema.sh <schema_name> [cnf_file]
#
# 例
#   ./tools/deploy-user-schema.sh diary_u_11111111
#   ./tools/deploy-user-schema.sh diary_u_11111111 D:/tmp-mysql-test/client.cnf
# =====================================================================
set -euo pipefail

SCHEMA="${1:?用法: deploy-user-schema.sh <schema_name> [cnf_file]}"
CNF="${2:-}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SQL_FILE="$HERE/03-views-routines.sql"

if [ ! -f "$SQL_FILE" ]; then
  echo "找不到 $SQL_FILE" >&2
  exit 1
fi

# 注意：--defaults-extra-file 必须是 mysql 的第一个参数，否则报 unknown variable
MYSQL_ARGS=(--default-character-set=utf8mb4)
if [ -n "$CNF" ]; then
  # 注意：--defaults-extra-file 必须是 mysql 的第一个参数，否则报 unknown variable
  MYSQL_ARGS=("--defaults-extra-file=$CNF" --default-character-set=utf8mb4)
elif [ -n "${MYSQL_PWD:-}" ]; then
  # 未给 cnf 时用 MYSQL_PWD 环境变量（密码不落命令行、不落盘）
  MYSQL_ARGS=(-u "${MYSQL_USER:-root}" -h "${MYSQL_HOST:-127.0.0.1}" --default-character-set=utf8mb4)
fi

echo "▸ 部署用户级对象到 schema：$SCHEMA"
echo "  来源：$SQL_FILE"

# 用 sed 把模板 schema 名替换成目标 schema，然后在该 schema 下执行
# （视图定义里的库名也要跟着改，否则视图会指向模板库的数据）
sed "s/diary_u_template/${SCHEMA}/g" "$SQL_FILE" \
  | mysql "${MYSQL_ARGS[@]}" "$SCHEMA"

echo "✓ 部署完成：$SCHEMA"
