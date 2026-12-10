/* ============================================================
   utils/api.js —— 后端接口客户端（跨端）

   与 002 的 core/api.js 同构，但把 fetch 换成 uni.request，
   把 localStorage/sessionStorage 换成 uni.getStorageSync/uni.setStorageSync。

   后端地址：开发时指向本机后端；发布小程序时需改成已备案的 HTTPS 域名。
   ============================================================ */

import { readFileAsDataUrl } from './file.js';

const TOKEN_KEY = 'diary.token.v1';
const USER_KEY = 'diary.user.v1';

/* —— 后端地址 —— */
let BASE = 'http://127.0.0.1:8000/api';
export function setApiBase(url) { BASE = String(url || '').replace(/\/$/, ''); }
export function getApiBase() { return BASE; }

/** 实际请求前缀：未配置时回落到同源 /api（开发期走 vite 代理） */
function base() {
  if (BASE) return BASE;
  return `${location.origin}/api`;
}

/* —— 会话 —— */
export function getToken() {
  try { return uni.getStorageSync(TOKEN_KEY) || null; } catch { return null; }
}
export function setToken(token) {
  try { token ? uni.setStorageSync(TOKEN_KEY, token) : uni.removeStorageSync(TOKEN_KEY); } catch { /* ignore */ }
}
export function getCachedUser() {
  try {
    const raw = uni.getStorageSync(USER_KEY);
    return raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
  } catch { return null; }
}
export function setCachedUser(user) {
  try {
    if (!user) uni.removeStorageSync(USER_KEY);
    else uni.setStorageSync(USER_KEY, JSON.stringify(user));
  } catch { /* ignore */ }
}
export function clearSession() {
  setToken(null);
  setCachedUser(null);
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/* —— 状态分级（与 002 一致） —— */
const STATUS_KIND = {
  0: 'network', 401: 'session', 403: 'forbidden', 404: 'notfound', 409: 'conflict',
};
function kindOf(status) {
  if (STATUS_KIND[status]) return STATUS_KIND[status];
  if (status >= 500) return 'server';
  return 'business';
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

/**
 * 发请求。
 * @returns {Promise<any>} 解析后的响应体
 */
export function request(method, path, { data, query } = {}) {
  return new Promise((resolve, reject) => {
    let url = base() + path;
    if (query) {
      const qs = Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');
      if (qs) url += (url.includes('?') ? '&' : '?') + qs;
    }
    const header = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) header.Authorization = `Bearer ${token}`;

    uni.request({
      url, method, data, header, timeout: 30000,
      success: (res) => {
        const status = res.statusCode;
        if (status >= 200 && status < 300) { resolve(res.data); return; }

        const detail = res.data?.detail;
        const msg = typeof detail === 'string'
          ? detail
          : (Array.isArray(detail) ? detail.map(d => d.msg).join('；') : `请求失败（${status}）`);
        const kind = kindOf(status);
        const isAuthAttempt = path === '/auth/login' || path === '/auth/register';
        if ((kind === 'session' || kind === 'forbidden') && !isAuthAttempt) {
          setToken(null);
          setCachedUser(null);
          if (onUnauthorized) onUnauthorized(msg, kind);
        }
        reject(new ApiError(status, msg));
      },
      fail: () => reject(new ApiError(0, '连不上服务器（可能是后端没启动，或跨域被拦截）')),
    });
  });
}

/* —— 认证 —— */
export const auth = {
  async register(username, password) {
    const d = await request('POST', '/auth/register', { data: { username, password } });
    setToken(d.token);
    setCachedUser(d.user);
    return d;
  },
  async login(username, password) {
    const d = await request('POST', '/auth/login', { data: { username, password } });
    setToken(d.token);
    setCachedUser(d.user);
    return d;
  },
  async logout() {
    try { await request('POST', '/auth/logout'); } catch { /* 令牌可能已失效 */ }
    clearSession();
  },
  me() { return request('GET', '/auth/me'); },
  changePassword(currentPassword, newPassword) {
    return request('POST', '/auth/change-password', {
      data: { current_password: currentPassword, new_password: newPassword },
    });
  },
  verifyPassword(password) {
    return request('POST', '/auth/verify-password', { data: { password } });
  },
  resetWithRecovery(username, recoveryCode, newPassword) {
    return request('POST', '/auth/reset-with-recovery', {
      data: { username, recovery_code: recoveryCode, new_password: newPassword },
    });
  },
  async renameUsername(username) {
    const d = await request('PATCH', '/auth/username', { data: { username } });
    // 同步本地缓存 —— 否则界面还显示旧名字，要重新登录才更新
    const cur = getCachedUser();
    if (cur) setCachedUser({ ...cur, username });
    return d;
  },
  deleteAccount(password) {
    return request('DELETE', '/auth/account', { data: { password } });
  },
  regenerateRecovery(password) {
    return request('POST', '/auth/regenerate-recovery', { data: { password } });
  },
};

/* —— 日记 —— */
export const entries = {
  async list() {
    const d = await request('GET', '/entries');
    return d.entries || [];
  },
  async get(id) {
    const d = await request('GET', `/entries/${encodeURIComponent(id)}`);
    return d.entry;
  },
  async getByDate(date) {
    const d = await request('GET', `/entries/by-date/${encodeURIComponent(date)}`);
    return d.entry;
  },
  async put(entry) {
    const d = await request('PUT', `/entries/${encodeURIComponent(entry.id)}`, { data: entry });
    return d.entry;
  },
  async remove(id) {
    return request('DELETE', `/entries/${encodeURIComponent(id)}`);
  },
  async restore(id) {
    const d = await request('POST', `/entries/${encodeURIComponent(id)}/restore`);
    return d.entry;
  },
  async hardRemove(id) {
    return request('DELETE', `/entries/${encodeURIComponent(id)}/permanent`);
  },
  async trash() {
    const d = await request('GET', '/entries/trash');
    return d.entries || [];
  },
  async purgeExpired(days = 30) {
    const d = await request('POST', '/entries/trash/purge', { data: { days } });
    return d.purged || 0;
  },
  async purgeEmpty() {
    const d = await request('POST', '/entries/purge-empty');
    return d.purged || 0;
  },
};

/* —— 附件 —— */
export const attachments = {
  async count() {
    const d = await request('GET', '/attachments/count');
    return d.count || 0;
  },
  async upload(meta, source) {
    // source 可以是 dataURL（页面已压缩好），也可以是本地文件路径
    const dataUrl = String(source || '').startsWith('data:')
      ? source
      : await readFileAsDataUrl(source);
    const base64 = String(dataUrl).split(',')[1] || '';
    return request('POST', '/attachments', { data: { ...meta, data_base64: base64 } });
  },
  async download(id) {
    const d = await request('GET', `/attachments/${encodeURIComponent(id)}`);
    return d;   // { id, mime, data_base64 }
  },
  async remove(id) {
    return request('DELETE', `/attachments/${encodeURIComponent(id)}`);
  },
};

/** 读本地文件为 dataURL（跨端统一入口，实现见 utils/file.js） */
export { readFileAsDataUrl };

/* —— 设置 —— */
export const settingsApi = {
  async get() {
    const d = await request('GET', '/settings');
    return d.settings || {};
  },
  async put(values) {
    return request('PUT', '/settings', { data: { values } });
  },
  async remove(key) {
    return request('DELETE', `/settings/${encodeURIComponent(key)}`);
  },
};

/* —— 健康检查 —— */
export async function ping() {
  try {
    const d = await request('GET', '/health');
    return !!(d && d.ok);
  } catch {
    return false;
  }
}
