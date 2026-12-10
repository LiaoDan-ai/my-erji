"""数据库访问层。

设计要点
  · 账号元数据在 diary_meta 库；每个账号的日记在独立 schema（diary_u_<uuid8>）。
    这复刻了前端 AC-G5-1 的「一号一库」——物理隔离，查询不需要带 user_id。
  · 写日记统一走数据库里的 sp_apply_entry 存储过程（见 004 的 DDL），
    保证「主表 + 五个子表 + 全文索引 + 变更流水」在一次事务里完成。
  · 用连接池，避免每次请求重建连接。
"""

from __future__ import annotations

import contextlib
import threading
from typing import Any, Iterator

import pymysql
from pymysql.cursors import DictCursor

from .config import settings

_pool: list[pymysql.connections.Connection] = []
_pool_lock = threading.Lock()
_MAX_POOL = 8


class Database:
    """极简连接池（够用即可，不引入额外依赖）。"""

    def __init__(self, **overrides: Any) -> None:
        self._cfg = {**settings.base_config, **overrides}

    @contextlib.contextmanager
    def connect(self, database: str | None = None) -> Iterator[pymysql.connections.Connection]:
        """取一个连接，用完还回池里。"""
        conn = self._acquire()
        try:
            if database is not None:
                conn.select_db(database)
            yield conn
        finally:
            self._release(conn)

    @contextlib.contextmanager
    def cursor(self, database: str | None = None) -> Iterator[pymysql.cursors.DictCursor]:
        with self.connect(database) as conn:
            with conn.cursor(DictCursor) as cur:
                yield cur

    def _acquire(self) -> pymysql.connections.Connection:
        with _pool_lock:
            while _pool:
                conn = _pool.pop()
                try:
                    conn.ping(reconnect=True)
                    return conn
                except Exception:
                    with contextlib.suppress(Exception):
                        conn.close()
        return pymysql.connect(**self._cfg)

    def _release(self, conn: pymysql.connections.Connection) -> None:
        try:
            conn.rollback()
        except Exception:
            with contextlib.suppress(Exception):
                conn.close()
            return
        with _pool_lock:
            if len(_pool) < _MAX_POOL:
                _pool.append(conn)
                return
        with contextlib.suppress(Exception):
            conn.close()


db = Database()
meta_db = Database()


# ---------------------------------------------------------------------
# 账号元数据（diary_meta 库）
# ---------------------------------------------------------------------

def create_user(
    username: str,
    username_key: str,
    password_hash: str,
    password_salt: str,
    iterations: int,
    recovery_hash: str | None,
    recovery_salt: str | None,
    user_uuid: str,
) -> tuple[int, str]:
    """注册账号：写 users 表 + 建独立 schema + 建表 + 灌内置标签。

    复用数据库里的 sp_create_user 过程，保证与服务端 DDL 只有一处事实来源。
    返回 (user_id, schema_name)。
    """
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            """
            CALL sp_create_user(%s, %s, %s, %s, %s, %s, %s, %s, @out_id, @out_schema)
            """,
            (
                username,
                username_key,
                password_hash,
                password_salt,
                iterations,
                recovery_hash,
                recovery_salt,
                user_uuid,
            ),
        )
        # 过程有 OUT 参数，用会话变量取回
        cur.execute("SELECT @out_id AS user_id, @out_schema AS schema_name")
        row = cur.fetchone()
        cur.connection.commit()
    if not row or row["user_id"] is None:
        raise RuntimeError("sp_create_user 未返回结果")

    user_id = int(row["user_id"])
    schema_name = str(row["schema_name"])

    # 建表（含外键）—— 见 _copy_tables_with_foreign_keys 的说明
    _copy_tables_with_foreign_keys(schema_name)
    # 灌内置标签
    _seed_builtin_tags(schema_name)

    # 用户级过程与函数没法在 sp_create_user 内部建（MySQL 的 PREPARE 不支持
    # CREATE PROCEDURE / CREATE FUNCTION），必须在这里用 Python 直接执行 DDL。
    deploy_user_routines(schema_name)

    return user_id, schema_name


def _copy_tables_with_foreign_keys(schema: str) -> None:
    """按模板库的结构建出全部表（连外键一起）。

    CREATE TABLE ... LIKE 不带外键，所以不能直接用它。
    这里读模板库的 SHOW CREATE TABLE —— 那是完整定义（含外键与索引），
    替换库名后执行，一张表一条语句搞定。
    """
    tables = [
        "entries", "entry_happy", "entry_unhappy", "entry_gains",
        "tags", "entry_tags", "entry_mood_tags", "improvements",
        "attachments", "attachment_blobs", "user_settings", "entry_search",
    ]
    with _UserDb("diary_u_template").cursor() as cur:
        ddl_list = []
        for t in tables:
            cur.execute(f"SHOW CREATE TABLE `{t}`")
            row = cur.fetchone()
            if not row:
                continue
            ddl = next(v for k, v in row.items() if k.lower().startswith("create table"))
            ddl_list.append(ddl.replace("`diary_u_template`", f"`{schema}`"))

    with _UserDb(schema).cursor() as cur:
        for ddl in ddl_list:
            cur.execute(ddl)
        cur.connection.commit()


def _seed_builtin_tags(schema: str) -> None:
    """灌入 8 个内置标签（与前端 DEFAULT_TAG_EMOJI 一致）。"""
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            """
            INSERT IGNORE INTO `tags` (`name`, `emoji`, `is_builtin`) VALUES
              ('工作','💼',1),('家庭','🏠',1),('成长','🌱',1),('健康','💪',1),
              ('社交','💬',1),('学习','📚',1),('财务','💰',1),('灵感','💡',1)
            """
        )
        cur.connection.commit()


def deploy_user_routines(schema: str) -> None:
    """把用户级的视图 / 过程 / 函数部署到指定 schema。

    读 004 目录下的 03-views-routines.sql，把模板 schema 名换成目标 schema，
    再逐条执行。
    """
    from . import sqlrunner

    statements = sqlrunner.statements_for_user_schema("03-views-routines.sql", schema)
    with _UserDb(schema).cursor() as cur:
        for stmt in statements:
            stmt = sqlrunner.strip_db_qualifiers(stmt)
            if not stmt:
                continue
            try:
                cur.execute(stmt)
            except Exception as exc:
                # DROP ... IF EXISTS 之类的幂等语句失败可以忽略，
                # 但建表建视图失败必须暴露出来
                if "already exists" in str(exc).lower():
                    continue
                raise
        cur.connection.commit()


def find_user(username_key: str) -> dict | None:
    """按归一化用户名查账号。"""
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "SELECT * FROM users WHERE username_key = %s AND deleted_at IS NULL",
            (username_key,),
        )
        return cur.fetchone()


def get_user_by_id(user_id: int) -> dict | None:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "SELECT * FROM users WHERE id = %s AND deleted_at IS NULL", (user_id,)
        )
        return cur.fetchone()


def update_last_login(user_id: int) -> None:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET last_login_at = NOW(), failed_attempts = 0, "
            "locked_until = NULL WHERE id = %s",
            (user_id,),
        )
        cur.connection.commit()


# 连续输错多少次锁定、锁多久 —— 与 PRD AC-G2-3 / QA-18 一致
MAX_FAILED = 5
LOCK_MINUTES = 5


def register_failed_login(user_id: int) -> None:
    """记录一次登录失败，达阈值则锁账号。

    注意 SET 子句的赋值顺序：MySQL 单表 UPDATE 从左到右求值，
    后面的表达式看到的是**已更新的新值**。
    所以 locked_until 必须写在 failed_attempts 前面 ——
    否则判定用的是「旧值+1」再叠加一次，实际会少一次机会就锁上。
    """
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            """
            UPDATE users
               SET locked_until = IF(failed_attempts + 1 >= %s,
                                     DATE_ADD(NOW(), INTERVAL %s MINUTE),
                                     locked_until),
                   failed_attempts = failed_attempts + 1
             WHERE id = %%s
            """ % (MAX_FAILED, LOCK_MINUTES),
            (user_id,),
        )
        cur.connection.commit()


# ---------------------------------------------------------------------
# 会话
# ---------------------------------------------------------------------

def create_session(
    user_id: int, token_hash: str, device_label: str | None, client_ip: str | None,
    user_agent: str | None, expires_at: str,
) -> None:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            """
            INSERT INTO sessions
              (user_id, token_hash, device_label, client_ip, user_agent, expires_at)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (user_id, token_hash, device_label, client_ip, user_agent, expires_at),
        )
        cur.connection.commit()


def find_session(token_hash: str, include_disabled: bool = False) -> dict | None:
    """按令牌哈希取会话。

    include_disabled=True 时连「已被停用的账号」的会话也返回 ——
    用于区分「令牌无效」和「账号被停用」这两种需要不同提示的情况。
    """
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            """
            SELECT s.*, u.uuid, u.username, u.schema_name, u.status,
                   u.password_hash, u.password_salt
              FROM sessions s
              JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = %s
               AND s.revoked_at IS NULL
               AND s.expires_at > NOW()
               AND u.deleted_at IS NULL
            """ + ("" if include_disabled else " AND u.status = 'active'"),
            (token_hash,),
        )
        return cur.fetchone()


def clear_expired_lock(user_id: int) -> bool:
    """锁定已到期时清零失败计数，给用户一次干净的机会。

    否则锁定期一过，用户再错 1 次就立刻又被锁 ——
    根本没机会输对密码，会被锁死在循环里。
    """
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE users SET failed_attempts = 0, locked_until = NULL "
            " WHERE id = %s AND locked_until IS NOT NULL AND locked_until <= NOW()",
            (user_id,),
        )
        cleared = cur.rowcount > 0
        if cleared:
            cur.connection.commit()
        return cleared


def revoke_session(token_hash: str) -> None:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE sessions SET revoked_at = NOW() WHERE token_hash = %s", (token_hash,)
        )
        cur.connection.commit()


def touch_session(session_id: int) -> None:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute(
            "UPDATE sessions SET last_active_at = NOW() WHERE id = %s", (session_id,)
        )
        cur.connection.commit()


# ---------------------------------------------------------------------
# 用户数据（各自独立 schema）
# ---------------------------------------------------------------------

class _UserDb(Database):
    """固定连到某个用户 schema 的连接。"""

    def __init__(self, schema_name: str) -> None:
        super().__init__()
        self.schema_name = schema_name

    @contextlib.contextmanager
    def connect(self, database: str | None = None) -> Iterator[pymysql.connections.Connection]:
        with super().connect(self.schema_name) as conn:
            yield conn


def user_db(schema_name: str) -> _UserDb:
    """拿到某个账号的独立数据库连接。"""
    return _UserDb(schema_name)


def list_entries(schema: str, include_deleted: bool = False) -> list[dict]:
    """取全部日记，还原成前端 entry 的形状。

    直接查 v_entry_full 视图（它已经把主表和五个子表拼好了）。
    """
    with _UserDb(schema).cursor() as cur:
        sql = "SELECT * FROM v_entry_full"
        if not include_deleted:
            sql += " WHERE deleted_at IS NULL"
        sql += " ORDER BY entry_date"
        cur.execute(sql)
        return list(cur.fetchall())


def get_entry(schema: str, entry_id: str) -> dict | None:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "SELECT * FROM v_entry_full WHERE id = %s AND deleted_at IS NULL",
            (entry_id,),
        )
        return cur.fetchone()


def get_entry_by_date(schema: str, date: str) -> dict | None:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "SELECT * FROM v_entry_full WHERE entry_date = %s AND deleted_at IS NULL",
            (date,),
        )
        return cur.fetchone()


def put_entry(schema: str, user_id: int, entry: dict) -> None:
    """写入一篇日记（走 sp_apply_entry 过程）。

    过程内部会：主表 upsert → 清空并重写五个子表 → 刷新全文索引 → 记变更流水。
    """
    import json

    payload = json.dumps(entry, ensure_ascii=False)
    with _UserDb(schema).cursor() as cur:
        cur.execute("CALL sp_apply_entry(%s, %s)", (user_id, payload))
        cur.connection.commit()


def soft_delete(schema: str, entry_id: str) -> bool:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "UPDATE entries SET deleted_at = NOW(3), updated_at = NOW(3) "
            "WHERE id = %s AND deleted_at IS NULL",
            (entry_id,),
        )
        affected = cur.rowcount > 0
        cur.connection.commit()
        return affected


def restore_entry(schema: str, entry_id: str) -> bool:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "UPDATE entries SET deleted_at = NULL, updated_at = NOW(3) "
            "WHERE id = %s AND deleted_at IS NOT NULL",
            (entry_id,),
        )
        affected = cur.rowcount > 0
        cur.connection.commit()
        return affected


def hard_delete(schema: str, entry_id: str) -> bool:
    with _UserDb(schema).cursor() as cur:
        cur.execute("DELETE FROM entries WHERE id = %s", (entry_id,))
        affected = cur.rowcount > 0
        cur.connection.commit()
        return affected


def list_deleted(schema: str) -> list[dict]:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "SELECT * FROM v_entry_full WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC"
        )
        return list(cur.fetchall())


def purge_expired(schema: str, days: int = 30) -> int:
    """清理超过保留期的软删除日记。"""
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "DELETE FROM entries WHERE deleted_at IS NOT NULL "
            "AND deleted_at < DATE_SUB(NOW(), INTERVAL %s DAY)",
            (days,),
        )
        affected = cur.rowcount
        cur.connection.commit()
        return affected


def purge_empty_entries(schema: str) -> int:
    """清理空草稿（没有心情也没有任何正文的条目）。

    与前端 shouldSkipSave() 的判定保持一致：空内容不该被计入统计。
    """
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            """
            DELETE e FROM entries e
             WHERE e.completed = 0
               AND (e.mood_score IS NULL)
               AND COALESCE(e.reflection, '') = ''
               AND NOT EXISTS (SELECT 1 FROM entry_happy h WHERE h.entry_id = e.id)
               AND NOT EXISTS (SELECT 1 FROM entry_unhappy u WHERE u.entry_id = e.id)
               AND NOT EXISTS (SELECT 1 FROM entry_gains g WHERE g.entry_id = e.id)
               AND NOT EXISTS (SELECT 1 FROM improvements i WHERE i.entry_id = e.id)
            """
        )
        affected = cur.rowcount
        cur.connection.commit()
        return affected


def put_attachment(
    schema: str, entry_id: str, attachment: dict, data: bytes,
) -> None:
    """写入附件：元信息进 attachments，二进制本体进 attachment_blobs。

    （生产环境建议换成对象存储，这里保持零外部依赖。）
    """
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            """
            INSERT INTO attachments
              (id, entry_id, mime, size, width, height, storage_key, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, NOW(3))
            ON DUPLICATE KEY UPDATE
              mime = VALUES(mime), size = VALUES(size),
              width = VALUES(width), height = VALUES(height)
            """,
            (
                attachment["id"],
                entry_id,
                attachment.get("mime", "image/jpeg"),
                len(data),
                attachment.get("width"),
                attachment.get("height"),
                attachment["id"],
            ),
        )
        cur.execute(
            """
            INSERT INTO attachment_blobs (`attachment_id`, `data`)
            VALUES (%s, %s)
            ON DUPLICATE KEY UPDATE `data` = VALUES(`data`)
            """,
            (attachment["id"], data),
        )
        cur.connection.commit()


def get_attachment_data(schema: str, attachment_id: str) -> tuple[bytes, str] | None:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "SELECT id, mime FROM attachments WHERE id = %s AND deleted_at IS NULL",
            (attachment_id,),
        )
        row = cur.fetchone()
        if not row:
            return None
        cur.execute(
            "SELECT data FROM attachment_blobs WHERE attachment_id = %s", (attachment_id,)
        )
        blob = cur.fetchone()
        if not blob:
            return None
        return blob["data"], row["mime"]


def delete_attachment(schema: str, attachment_id: str) -> bool:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "UPDATE attachments SET deleted_at = NOW(3) WHERE id = %s AND deleted_at IS NULL",
            (attachment_id,),
        )
        affected = cur.rowcount > 0
        cur.connection.commit()
        return affected


def attachment_count(schema: str) -> int:
    with _UserDb(schema).cursor() as cur:
        cur.execute(
            "SELECT COUNT(*) AS n FROM attachments WHERE deleted_at IS NULL"
        )
        return int(cur.fetchone()["n"])


def drop_user_data(schema: str) -> None:
    """删除账号的全部数据（注销用）。"""
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute("CALL sp_drop_user(%s)", (_user_id_of(schema),))


def _user_id_of(schema: str) -> int:
    with meta_db.cursor(settings.db_meta_name) as cur:
        cur.execute("SELECT id FROM users WHERE schema_name = %s", (schema,))
        row = cur.fetchone()
    return int(row["id"]) if row else 0
