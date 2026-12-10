/* ============================================================
   domain/account.js —— 账号（服务端版）

   V1.2 变化
   · 账号不再只存在本机，改由 005.后端开发 的 API 管理
   · **访客模式已取消**：没有账号就没有数据可看
   · 密码永不存明文：PBKDF2-HMAC-SHA256 + 随机盐，只存哈希
   · 服务端哈希参数与前端一致，本地账号可以平滑迁移
   · 数据隔离靠服务端「一号一库」（每个账号独立 MySQL schema）

   函数签名保持不变，各视图不用改调用方式。
   ============================================================ */

import { auth as authApi, clearCachedUser, clearToken, getCachedUser, getToken, moveToken, setCachedUser } from '../core/api.js';

/* —— 校验（与服务端同规则，先在前端拦一道，给即时反馈） —— */
export const USERNAME_RE = /^[一-龥a-zA-Z][一-龥a-zA-Z0-9_]{1,19}$/;

export function validateUsername(username) {
  const v = String(username || '').trim();
  if (!v) return { ok: false, error: '请填写用户名' };
  if (v.length < 2) return { ok: false, error: '用户名至少 2 个字' };
  if (v.length > 20) return { ok: false, error: '用户名最多 20 个字' };
  if (!USERNAME_RE.test(v)) {
    return { ok: false, error: '用户名只能包含中文、字母、数字和下划线，且以中文或字母开头' };
  }
  return { ok: true, value: v };
}

export function validatePassword(password) {
  const v = String(password || '');
  if (!v) return { ok: false, error: '请填写密码' };
  if (v.length < 8) return { ok: false, error: '密码至少 8 位' };
  if (v.length > 64) return { ok: false, error: '密码最多 64 位' };
  const hasLetter = /[a-zA-Z一-龥]/.test(v);
  const hasDigit = /[0-9]/.test(v);
  if (!hasLetter || !hasDigit) {
    return { ok: false, error: '密码需要同时包含「中文或字母」和「数字」' };
  }
  return { ok: true, value: v };
}

export function passwordStrength(password) {
  const v = String(password || '');
  if (!v) return { score: 0, label: '未填写', tone: 'weak' };
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
  if (/\d/.test(v)) score++;
  if (/[^a-zA-Z0-9]/.test(v)) score++;
  const labels = ['很弱', '弱', '一般', '较强', '很强'];
  const tones = ['weak', 'weak', 'mid', 'good', 'good'];
  const idx = Math.min(4, Math.max(0, score - 1));
  return { score, label: labels[idx], tone: tones[idx] };
}

/* —— 注册 / 登录 —— */
export async function register(username, password) {
  const u = validateUsername(username);
  if (!u.ok) return { ok: false, error: u.error };
  const p = validatePassword(password);
  if (!p.ok) return { ok: false, error: p.error };

  try {
    const data = await authApi.register(u.value, p.value);
    return {
      ok: true,
      user: data.user,
      token: data.token,
      recoveryCode: data.recovery_code || null,
    };
  } catch (err) {
    return { ok: false, error: err?.message || '注册失败，请稍后再试' };
  }
}

export async function login(username, password, { remember = true } = {}) {
  const key = String(username || '').trim();
  if (!key) return { ok: false, error: '请填写用户名' };
  if (!password) return { ok: false, error: '请填写密码' };

  try {
    const data = await authApi.login(key, password, { remember });
    return { ok: true, user: data.user, token: data.token };
  } catch (err) {
    return { ok: false, error: err?.message || '登录失败，请稍后再试' };
  }
}

/* —— 账号信息 —— */
/**
 * 取当前登录的账号。
 *
 * 必须向服务端确认，不能只看本地缓存 ——
 * 管理员在后台「强制下线」后，服务端会话已吊销，
 * 但浏览器里的缓存用户还在。若信缓存就会拿着失效令牌继续请求，
 * 每个接口都 401，最终整个应用起不来（显示「应用没能启动」）。
 */
export async function getUserById(id) {
  try {
    return await authApi.me();      // 令牌失效 → 抛 401 → 返回 null
  } catch {
    clearSession();                 // 顺手清掉失效的令牌与缓存
    return null;
  }
}

/** 本机已知账号列表 —— 服务端模式下不缓存账号列表，返回空。 */
export async function listUsers() {
  return [];
}

export async function findUser(username) {
  return null;
}

export async function removeAccount(id) {
  // 真正的删除走 deleteAccount()（需要密码确认）
  return true;
}

export async function renameAccount(userId, newUsername) {
  const u = validateUsername(newUsername);
  if (!u.ok) return { ok: false, error: u.error };
  try {
    await authApi.renameUsername(u.value);
    const cur = getCachedUser();
    const next = { ...cur, username: u.value };
    setCachedUser(next);
    return { ok: true, user: next };
  } catch (err) {
    return { ok: false, error: err?.message || '改名失败' };
  }
}

/* —— 密码与恢复码 —— */

/**
 * 校验当前密码。密码哈希只存在服务端，前端比对不了，必须问后端。
 */
export async function verifyCurrentPassword(password) {
  if (!password) return { ok: false, error: '请输入密码' };
  try {
    await authApi.verifyPassword(password);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || '密码不对' };
  }
}
export async function changePassword(userId, oldPassword, newPassword) {
  const p = validatePassword(newPassword);
  if (!p.ok) return { ok: false, error: p.error };
  try {
    await authApi.changePassword(oldPassword, p.value);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || '改密码失败' };
  }
}

export async function resetPasswordWithRecoveryCode(username, code, newPassword) {
  const p = validatePassword(newPassword);
  if (!p.ok) return { ok: false, error: p.error };
  try {
    await authApi.resetWithRecovery(username, code, p.value);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || '重置失败' };
  }
}

export async function regenerateRecoveryCode(userId, password) {
  try {
    const d = await authApi.regenerateRecovery(password);
    return { ok: true, recoveryCode: d.recovery_code };
  } catch (err) {
    return { ok: false, error: err?.message || '生成失败' };
  }
}

/** 注销账号（物理删除服务端全部数据）。 */
export async function deleteAccountWithPassword(password) {
  try {
    await authApi.deleteAccount(password);
    clearSession();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || '注销失败' };
  }
}

/* —— 会话 —— */
export function getSession() {
  const token = getToken();
  if (!token) return null;
  const user = getCachedUser();
  if (!user) return null;
  return { userId: user.id, username: user.username, token, at: new Date().toISOString() };
}

export function setSession(user, { remember = true } = {}) {
  if (!user) return null;
  const payload = {
    userId: user.id,
    username: user.username,
    at: new Date().toISOString(),
  };
  setCachedUser(user, { remember });
  moveToken(remember);   // 令牌跟着「记住我」一起落到 localStorage / sessionStorage
  return payload;
}

export function clearSession() {
  clearToken();
  clearCachedUser();
}
