"""执行含 DELIMITER 的 SQL 文件。

背景
  004 的 DDL 脚本里，存储过程与函数用 `DELIMITER $$ … $$` 包裹——
  这是 mysql 命令行客户端的语法，服务器不认。而 MySQL 的 PREPARE 协议
  又不支持 CREATE PROCEDURE / CREATE FUNCTION，所以建号过程里没法动态创建它们。

  解决办法：后端在 Python 里直接执行这些 DDL。但 PyMySQL 只认分号分隔的语句，
  所以需要自己按 DELIMITER 语义切分。

本模块只做切分与执行，不含业务逻辑。
"""

from __future__ import annotations

import re
from pathlib import Path

# 001/02/03 脚本所在目录（相对本文件）
SQL_DIR = Path(__file__).resolve().parent.parent.parent / "004.数据库脚本（数据库管理员DBA）"

# 模板 schema 名——部署到用户库时要整体替换成目标 schema
TEMPLATE_SCHEMA = "diary_u_template"


def split_statements(sql: str) -> list[str]:
    """按 DELIMITER 语义把 SQL 切成一条条语句。

    规则：
      · `DELIMITER xxx` 切换语句结束符
      · 行注释 `-- …` 与块注释 `/* … */` 内的分号不算分隔符
      · 字符串字面量里的分号不算分隔符
    """
    statements: list[str] = []
    delimiter = ";"
    buf: list[str] = []

    i = 0
    n = len(sql)
    in_line_comment = False
    in_block_comment = False
    in_string = False
    quote_char = ""

    while i < n:
        ch = sql[i]
        nxt = sql[i + 1] if i + 1 < n else ""

        # —— 行注释 ——
        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                buf.append(ch)
            i += 1
            continue

        # —— 块注释 ——
        if in_block_comment:
            if ch == "*" and nxt == "/":
                in_block_comment = False
                i += 2
                continue
            i += 1
            continue

        # —— 字符串字面量 ——
        if in_string:
            buf.append(ch)
            if ch == "\\" and nxt:
                buf.append(nxt)
                i += 2
                continue
            if ch == quote_char:
                in_string = False
            i += 1
            continue

        # —— 注释开始 ——
        if ch == "-" and nxt == "-" and (i + 2 >= n or sql[i + 2] in " \t\r\n"):
            in_line_comment = True
            i += 2
            continue
        if ch == "#":
            in_line_comment = True
            i += 1
            continue
        if ch == "/" and nxt == "*":
            in_block_comment = True
            i += 2
            continue

        # —— 引号 ——
        if ch in ("'", '"', "`"):
            in_string = True
            quote_char = ch
            buf.append(ch)
            i += 1
            continue

        # —— DELIMITER 切换 ——
        if ch == "D" and sql[i : i + 9].upper() == "DELIMITER":
            eol = sql.find("\n", i)
            if eol == -1:
                break
            # 结算当前缓冲（DELIMITER 前不应有未完成的语句）
            if "".join(buf).strip():
                statements.append("".join(buf).strip())
            buf = []
            delimiter = sql[i + 9 : eol].strip()
            i = eol + 1
            continue

        # —— 语句结束 ——
        if sql.startswith(delimiter, i):
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += len(delimiter)
            continue

        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)

    return [s for s in statements if s]


def read_script(name: str, sql_dir: Path | None = None) -> str:
    """读取 004 目录下的 SQL 脚本。"""
    base = sql_dir or SQL_DIR
    path = base / name
    if not path.exists():
        raise FileNotFoundError(f"找不到 SQL 脚本：{path}")
    return path.read_text(encoding="utf-8")


def statements_for_user_schema(script_name: str, schema: str, sql_dir: Path | None = None) -> list[str]:
    """取某个脚本里适用于指定用户 schema 的语句。

    把模板 schema 名整体替换成目标 schema——视图定义里的库名要跟着改，
    否则视图会指向模板库的数据。
    """
    sql = read_script(script_name, sql_dir)
    sql = sql.replace(TEMPLATE_SCHEMA, schema)
    return split_statements(sql)


def strip_db_qualifiers(stmt: str) -> str:
    """去掉语句里的 USE 目标库（我们要按连接指定库，而不是靠 USE 切）。"""
    return re.sub(r"^\s*USE\s+[`\w]+;\s*", "", stmt, flags=re.IGNORECASE)
