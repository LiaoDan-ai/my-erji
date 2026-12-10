"""后台管理端配置。

管理员身份不建表（硬约束：禁止修改数据库及表结构），
而是用环境变量白名单标记 —— 管理员就是 users 表里的普通账号。

另外三个能力默认关闭，用环境变量显式开启：
  · 允许重置他人密码
  · 允许注销账号
  · 允许查看用户内容（本期按产品决策不做，见 01-功能清单.md §Q1）
"""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path

# 005 的 app 包位置 —— 复用它的连接池、配置与密码学
_SHARED = Path(__file__).resolve().parent.parent.parent / "005.后端开发"
if str(_SHARED) not in sys.path:
    sys.path.insert(0, str(_SHARED))


def _load_dotenv() -> None:
    """加载 admin-api/.env（手写解析，不引第三方依赖）。

    已存在的环境变量优先，不被 .env 覆盖。
    """
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_dotenv()


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default)


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


@dataclass(frozen=True)
class AdminSettings:
    """后台管理端配置。全部来自环境变量，不入库。"""

    # 管理员白名单：逗号分隔的用户名
    admin_users: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            u.strip() for u in _env("DIARY_ADMIN_USERS", "").split(",") if u.strip()
        )
    )

    # 高危操作开关
    allow_reset_password: bool = field(
        default_factory=lambda: _env_bool("DIARY_ADMIN_ALLOW_RESET_PASSWORD", False)
    )
    allow_delete_account: bool = field(
        default_factory=lambda: _env_bool("DIARY_ADMIN_ALLOW_DELETE_ACCOUNT", False)
    )
    allow_view_content: bool = field(
        default_factory=lambda: _env_bool("DIARY_ADMIN_ALLOW_CONTENT", False)
    )

    # 全局统计缓存秒数（跨库聚合很贵，必须缓存）
    stats_cache_ttl: int = field(
        default_factory=lambda: int(_env("DIARY_ADMIN_STATS_TTL", "60"))
    )

    # 跨库并发数
    max_concurrency: int = field(
        default_factory=lambda: int(_env("DIARY_ADMIN_MAX_CONCURRENCY", "8"))
    )

    # 跨库统计超时（秒），超时后返回缓存并标注滞后
    stats_timeout: int = field(
        default_factory=lambda: int(_env("DIARY_ADMIN_STATS_TIMEOUT", "6"))
    )

    # 管理员令牌有效期（分钟）—— 比普通会话短
    admin_session_minutes: int = field(
        default_factory=lambda: int(_env("DIARY_ADMIN_SESSION_MINUTES", "240"))
    )

    @property
    def is_admin_configured(self) -> bool:
        return bool(self.admin_users)


admin_settings = AdminSettings()
