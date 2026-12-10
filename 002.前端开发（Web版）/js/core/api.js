/* ============================================================
   core/api.js —— 后端接口客户端
   与 005.后端开发 的 FastAPI 服务对接。

   设计：
   · 令牌存在 localStorage（记住登录）或 sessionStorage（本次会话）
   · 所有请求自动带 Authorization: Bearer <token>
   · 401 统一抛 ApiError，前端据此跳登录页
   ============================================================ */

const TOKEN_KEY = 'diary.token.v1';
const USER_KEY = 'diary.user.v1';

/** 后端地址：可在 index.html 里用 <meta name="api-base"> 覆盖 */
function baseUrl() {
  const meta = document.querySelector('meta[name="api-base"]');
  if (meta?.content) return meta.content.replace(/\/$/, '');
  // 同源部署时用当前站；开发时默认指向本地后端
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    return `${location.origin}/api`;
  }
  return 'http://127.0.0.1:8000/api';
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/* —— 令牌存取 —— */
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setToken(token, { remember = true } = {}) {
  clearToken();
  try {
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  } catch {
    /* 隐私模式下写不了，忽略 */
  }
}

/** 把已有令牌移到 localStorage / sessionStorage（「记住我」开关用）。 */
export function moveToken(remember = true) {
  const token = getToken();
  if (!token) return;
  clearToken();
  try {
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  } catch { /* ignore */ }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

export function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedUser(user, { remember = true } = {}) {
  clearCachedUser();
  if (!user) return;
  try {
    (remember ? localStorage : sessionStorage).setItem(USER_KEY, JSON.stringify(user));
  } catch { /* ignore */ }
}

export function clearCachedUser() {
  try {
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}

/* —— 请求 —— */
let onUnauthorized = null;
/** 注册「登录态失效」的回调（main.js 用它跳登录页并显示原因） */
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

/**
 * 按状态码给错误分级 —— 不同状态要做的事完全不同，不能一刀切。
 *
 *   0   网络不可达      → 提示，不登出（可能只是临时断网）
 *   401 令牌失效        → 清会话 + 跳登录页
 *   403 权限不足/被停用  → 清会话 + 跳登录页（登录也没用，要说明原因）
 *   404 资源不存在      → 业务提示，留在原地
 *   409 冲突            → 业务提示（用户名已占用等），留在原地
 *   5xx 服务端异常      → 提示可重试，留在原地
 */
const STATUS_KIND = {
  0: 'network',
  401: 'session',
  403: 'forbidden',
  404: 'notfound',
  409: 'conflict',
};

function kindOf(status) {
  if (STATUS_KIND[status]) return STATUS_KIND[status];
  if (status >= 500) return 'server';
  return 'business';
}

async function request(method, path, { body, remember = true, raw = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(baseUrl() + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, '连不上服务器，请检查网络或确认后端已启动');
  }

  if (res.status === 204) return {};

  let data = null;
  try { data = await res.json(); } catch { data = null; }

  if (!res.ok) {
    const detail = data?.detail;
    const msg = typeof detail === 'string'
      ? detail
      : (Array.isArray(detail) ? detail.map(d => d.msg).join('；') : `请求失败（${res.status}）`);
    const kind = kindOf(res.status);

    // 登录 / 注册接口的 401 与 403 是「凭据错误 / 账号被停用」，
    // 属正常业务反馈 —— 要让登录页把话显示出来，
    // 不能跳走、也不能清掉已有会话。
    const isAuthAttempt = path === '/auth/login' || path === '/auth/register';

    // 登录态失效（401）或账号被停用（403）→ 结束本地会话，回到登录页。
    // 不能让每个请求各自失败，否则页面会停在半加载状态，看起来像「应用坏了」。
    if ((kind === 'session' || kind === 'forbidden') && !isAuthAttempt) {
      clearToken();
      clearCachedUser();
      onUnauthorized?.(msg, kind);
    }
    const err = new ApiError(res.status, msg);
    err.kind = kind;
    throw err;
  }

  if (raw) return res;
  return data;
}

/* —— 认证 —— */
export const auth = {
  async register(username, password, { remember = true } = {}) {
    const data = await request('POST', '/auth/register', { body: { username, password } });
    setToken(data.token, { remember });
    setCachedUser(data.user, { remember });
    return data;
  },
  async login(username, password, { remember = true } = {}) {
    const data = await request('POST', '/auth/login', { body: { username, password } });
    setToken(data.token, { remember });
    setCachedUser(data.user, { remember });
    return data;
  },
  async logout() {
    try { await request('POST', '/auth/logout'); } catch { /* 令牌可能已失效 */ }
    clearToken();
    clearCachedUser();
  },
  me() { return request('GET', '/auth/me'); },
  changePassword(currentPassword, newPassword) {
    return request('POST', '/auth/change-password', {
      body: { current_password: currentPassword, new_password: newPassword },
    });
  },
  resetWithRecovery(username, recoveryCode, newPassword) {
    return request('POST', '/auth/reset-with-recovery', {
      body: { username, recovery_code: recoveryCode, new_password: newPassword },
    });
  },
  /** 校验当前密码（密码哈希只在服务端，前端无法自己比对） */
  async verifyPassword(password) {
    return request('POST', '/auth/verify-password', { body: { password } });
  },
  /** 改用户名 */
  renameUsername(username) {
    return request('PATCH', '/auth/username', { body: { username } });
  },
  /** 注销账号（服务端物理删除该账号的全部数据） */
  deleteAccount(password) {
    return request('DELETE', '/auth/account', { body: { password } });
  },
  /** 重新生成恢复码 */
  regenerateRecovery(password) {
    return request('POST', '/auth/regenerate-recovery', { body: { password } });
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
    const d = await request('PUT', `/entries/${encodeURIComponent(entry.id)}`, { body: entry });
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
    const d = await request('POST', `/entries/trash/purge?days=${days}`);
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
  async upload(meta, blob) {
    const buf = await blob.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return request('POST', '/attachments', {
      body: { ...meta, data_base64: btoa(binary) },
    });
  },
  async download(id) {
    const d = await request('GET', `/attachments/${encodeURIComponent(id)}`);
    const bin = atob(d.data_base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { blob: new Blob([bytes], { type: d.mime || 'image/jpeg' }), mime: d.mime };
  },
  async remove(id) {
    return request('DELETE', `/attachments/${encodeURIComponent(id)}`);
  },
};

/* —— 设置 —— */
export const settingsApi = {
  async get() {
    const d = await request('GET', '/settings');
    return d.settings || {};
  },
  async put(values) {
    return request('PUT', '/settings', { body: { values } });
  },
};

/** 后端是否可用（启动时探测，决定走服务端还是提示） */
export async function ping() {
  try {
    const d = await request('GET', '/health');
    return !!d?.ok;
  } catch {
    return false;
  }
}
