"""密码学：与前端 js/core/crypto.js 完全一致的 PBKDF2 派生。

前端有一条纯 JS 的 PBKDF2 实现（因为局域网 http 环境下 crypto.subtle 不可用），
后端必须与它输出完全相同，才能让本地账号平滑迁移到服务端。

要点：
  · 盐是 16 字节随机数，Base64 存储
  · 迭代 100000 次，HMAC-SHA256，派生 32 字节
  · 结果用标准 Base64（带 + / =）
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
import re
import secrets

from .config import settings

# 与前端 crypto.js 的 RECOVERY_ALPHABET 一致（去掉易混的 0/O/1/I）
RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

# 前端 validateUsername 的规则：中文、字母、数字、下划线，且以中文或字母开头
USERNAME_RE = re.compile(r"^[一-龥A-Za-z][一-龥A-Za-z0-9_]{1,19}$")


def random_salt(length: int = 16) -> str:
    """生成 Base64 盐。"""
    return base64.b64encode(os.urandom(length)).decode("ascii")


def derive_password(password: str, salt_b64: str, iterations: int | None = None) -> str:
    """派生密码哈希，返回 Base64。

    与前端 derivePassword() 的输出逐字节一致。
    """
    iterations = iterations or settings.pbkdf2_iterations
    salt = base64.b64decode(salt_b64)
    dk = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, iterations, dklen=settings.pbkdf2_key_len
    )
    return base64.b64encode(dk).decode("ascii")


def safe_equal(a: str, b: str) -> bool:
    """常量时间比较，避免时序侧信道。"""
    if not a or not b or len(a) != len(b):
        return False
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def generate_recovery_code() -> str:
    """生成恢复码，形如 7K2M-9QHT（与前端一致）。"""
    raw = secrets.token_bytes(8)
    chars = [RECOVERY_ALPHABET[b % len(RECOVERY_ALPHABET)] for b in raw]
    return "".join(chars[:4]) + "-" + "".join(chars[4:])


def normalize_recovery_code(code: str) -> str:
    """恢复码归一化：转大写并去掉非字母数字。"""
    return re.sub(r"[^A-Z0-9]", "", str(code or "").upper())


def hash_token(token: str) -> str:
    """会话令牌的存储形式：SHA-256 十六进制。

    令牌是随机生成的，存哈希即可；万一库被读也无法直接冒用会话。
    """
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def new_session_token() -> str:
    """生成会话令牌（明文只返回给客户端一次）。"""
    return secrets.token_urlsafe(32)


def validate_username(username: str) -> tuple[bool, str]:
    """校验用户名，返回 (是否合法, 错误信息)。与前端 validateUsername 同规则。"""
    v = str(username or "").strip()
    if not v:
        return False, "请填写用户名"
    if len(v) < 2:
        return False, "用户名至少 2 个字"
    if len(v) > 20:
        return False, "用户名最多 20 个字"
    if not USERNAME_RE.match(v):
        return False, "用户名只能包含中文、字母、数字和下划线，且以中文或字母开头"
    return True, ""


def validate_password(password: str) -> tuple[bool, str]:
    """校验密码，返回 (是否合法, 错误信息)。与前端 validatePassword 同规则。"""
    v = str(password or "")
    if not v:
        return False, "请填写密码"
    if len(v) < 8:
        return False, "密码至少 8 位"
    if len(v) > 64:
        return False, "密码最多 64 位"
    has_letter = bool(re.search(r"[A-Za-z一-龥]", v))
    has_digit = bool(re.search(r"[0-9]", v))
    if not has_letter or not has_digit:
        return False, "密码需要同时包含「中文或字母」和「数字」"
    return True, ""


def username_key(username: str) -> str:
    """用户名归一化键，用于唯一性判定（大小写/空白无关）。"""
    return str(username or "").strip().lower()
