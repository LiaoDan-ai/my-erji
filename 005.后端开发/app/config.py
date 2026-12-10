"""配置：数据库连接、跨域、令牌有效期。

所有配置都可以用环境变量覆盖，方便部署到不同环境。
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _load_dotenv() -> None:
    """加载项目根目录的 .env（手写解析，不引第三方依赖）。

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


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    """应用配置。"""

    # —— 数据库 ——
    db_host: str = field(default_factory=lambda: _env("DIARY_DB_HOST", "127.0.0.1"))
    db_port: int = field(default_factory=lambda: _env_int("DIARY_DB_PORT", 3306))
    db_user: str = field(default_factory=lambda: _env("DIARY_DB_USER", "root"))
    db_password: str = field(default_factory=lambda: _env("DIARY_DB_PASSWORD", ""))
    db_meta_name: str = field(default_factory=lambda: _env("DIARY_DB_META", "diary_meta"))

    # —— 会话 ——
    # 令牌只存哈希（与密码同理），库里存 sha256(token)
    session_days: int = field(default_factory=lambda: _env_int("DIARY_SESSION_DAYS", 30))

    # —— 跨域 ——
    # 前端是零构建的静态页面，开发期用 file:// 或本地静态服务器打开
    cors_origins: list[str] = field(
        default_factory=lambda: [
            o.strip()
            for o in _env(
                "DIARY_CORS_ORIGINS",
                "http://localhost:8000,http://127.0.0.1:8000,"
                "http://localhost:8780,http://127.0.0.1:8780,"
                "http://localhost:5500,http://127.0.0.1:5500",
            ).split(",")
            if o.strip()
        ]
    )

    # —— 密码学 ——
    # 必须与前端 js/core/crypto.js 的 PBKDF2_ITERATIONS 保持一致，
    # 否则本地账号迁移到服务端后无法登录。
    pbkdf2_iterations: int = field(
        default_factory=lambda: _env_int("DIARY_PBKDF2_ITERATIONS", 100_000)
    )
    pbkdf2_key_len: int = 32

    @property
    def base_config(self) -> dict:
        return {
            "host": self.db_host,
            "port": self.db_port,
            "user": self.db_user,
            "password": self.db_password,
            "charset": "utf8mb4",
            "autocommit": False,
        }


settings = Settings()
