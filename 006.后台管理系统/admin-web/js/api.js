/* ============================================================
   api.js —— 后台管理端接口客户端

   与 002 的 api.js 同风格：令牌存 localStorage，请求自动带
   Authorization 头，401 统一跳登录页。
   ============================================================ */

const TOKEN_KEY = 'diary.admin.token.v1';
const USER_KEY = 'diary.admin.user.v1';

function baseUrl() {
  const meta = document.querySelector('meta[name="admin-api-base"]');
  if (meta?.content) return meta.content.replace(/\/$/, '');
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    return `${location.origin}/api/admin`;
  }
  return 'http://127.0.0.1:8001/api/admin';
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/* —— 令牌 —— */
export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || null; } catch { return null; }
}
export function setToken(token) {
  try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}
export function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function setCachedUser(user) {
  try {
    user ? localStorage.setItem(USER_KEY, JSON.stringify(user)) : localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}
export function clearSession() {
  setToken(null);
  setCachedUser(null);
}

/* —— 请求 —— */
let onUnauthorized = null;
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

async function request(method, path, { body, query } = {}) {
  const url = new URL(baseUrl() + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    }
  }

  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, '连不上管理服务，请确认 admin-api 已启动');
  }

  if (res.status === 204) return {};
  let data = null;
  try { data = await res.json(); } catch { data = null; }

  if (!res.ok) {
    const detail = data?.detail;
    const msg = typeof detail === 'string' ? detail
      : (Array.isArray(detail) ? detail.map(d => d.msg).join('；') : `请求失败（${res.status}）`);
    if (res.status === 401) {
      clearSession();
      onUnauthorized?.(msg);
    }
    throw new ApiError(res.status, msg);
  }
  return data;
}

/* —— 认证 —— */
export const auth = {
  async login(username, password) {
    const d = await request('POST', '/login', { body: { username, password } });
    setToken(d.token);
    setCachedUser(d.user);
    return d;
  },
  async logout() {
    try { await request('POST', '/logout'); } catch { /* ignore */ }
    clearSession();
  },
  async me() { return request('GET', '/me'); },
};

/* —— 概览与统计 —— */
export const stats = {
  overview: () => request('GET', '/overview'),
  registrationTrend: (days = 30) => request('GET', '/registration-trend', { query: { days } }),
  writeTrend: (days = 30) => request('GET', '/write-trend', { query: { days } }),
  databases: () => request('GET', '/databases'),
  analytics: () => request('GET', '/analytics'),
};

/* —— 用户 —— */
export const users = {
  async list(params = {}) {
    const d = await request('GET', '/users', { query: params });
    return d;
  },
  detail: (id) => request('GET', `/users/${id}`),
  lock: (id) => request('POST', `/users/${id}/lock`),
  unlock: (id) => request('POST', `/users/${id}/unlock`),
  disable: (id) => request('POST', `/users/${id}/disable`),
  enable: (id) => request('POST', `/users/${id}/enable`),
  resetPassword: (id, password) => request('POST', `/users/${id}/reset-password`, { body: { password } }),
  revokeSessions: (id) => request('POST', `/users/${id}/revoke-sessions`),
  remove: (id, reason) => request('DELETE', `/users/${id}`, { body: { reason } }),
};

/* —— 运维 —— */
export const ops = {
  sessions: (params = {}) => request('GET', '/sessions', { query: params }),
  revokeSession: (id) => request('POST', `/sessions/${id}/revoke`),
  push: () => request('GET', '/push'),
  removePush: (id) => request('DELETE', `/push/${id}`),
  cleanupPush: () => request('POST', '/push/cleanup'),
  reminders: () => request('GET', '/reminders'),
  toggleReminder: (id, enabled) => request('POST', `/reminders/${id}/toggle`, { body: { enabled } }),
  sync: () => request('GET', '/sync'),
  resetCursor: (id) => request('POST', `/sync/${id}/reset`),
  consistency: () => request('GET', '/ops/consistency'),
  purgeTrash: (days = 30) => request('POST', '/ops/purge-trash', { body: { days } }),
  purgeEmpty: () => request('POST', '/ops/purge-empty'),
  processlist: () => request('GET', '/ops/processlist'),
  audit: (params = {}) => request('GET', '/audit', { query: params }),
};
