/* ============================================================
   main.js —— 后台管理端入口

   与 002 的 main.js 同构：hash 路由 + 侧边栏 + 登录守卫。
   区别：
   · 未登录一律停在登录页（管理端没有访客模式）
   · 页面标题用「管理端」措辞，避免与用户端混淆
   ============================================================ */

import { clear, h, toast } from './core/dom.js';
import { icon } from './core/icons.js';
import { auth, clearSession, getCachedUser, getToken, setUnauthorizedHandler } from './api.js';

import { AuditView } from './views/audit.js';
import { AnalyticsView } from './views/analytics.js';
import { DashboardView } from './views/dashboard.js';
import { OpsView } from './views/ops.js';
import { SessionsView } from './views/sessions.js';
import { UsersView } from './views/users.js';

const ROUTES = [
  { re: /^\/dashboard$/, view: DashboardView, group: '概览' },
  { re: /^\/users$/, view: UsersView, group: '用户' },
  { re: /^\/users\/(\d+)$/, view: UsersView, group: '用户', detail: true },
  { re: /^\/analytics$/, view: AnalyticsView, group: '分析' },
  { re: /^\/sessions$/, view: SessionsView, group: '运维' },
  { re: /^\/ops$/, view: OpsView, group: '运维' },
  { re: /^\/audit$/, view: AuditView, group: '运维' },
];

const NAV = [
  { id: 'dashboard', label: '概览', icon: 'today', hash: '#/dashboard' },
  { id: 'users', label: '用户', icon: 'settings', hash: '#/users' },
  { id: 'analytics', label: '统计', icon: 'insights', hash: '#/analytics' },
  { id: 'sessions', label: '会话', icon: 'calendar', hash: '#/sessions' },
  { id: 'ops', label: '运维', icon: 'target', hash: '#/ops' },
  { id: 'audit', label: '审计', icon: 'list', hash: '#/audit' },
];

const state = {
  user: null,
  permissions: {},
};

const viewEl = document.getElementById('view');
const sideEl = document.getElementById('side-nav');
const topTitle = document.getElementById('top-title');
const topRight = document.getElementById('top-right');
const userBox = document.getElementById('user-box');

/* —— 登录页 —— */
function renderLogin(container, message = '') {
  document.body.classList.add('is-login');
  clear(container);

  const username = h('input', { class: 'input', id: 'ad-user', type: 'text', placeholder: '管理员用户名', autocomplete: 'username' });
  const password = h('input', { class: 'input', id: 'ad-pass', type: 'password', placeholder: '密码', autocomplete: 'current-password' });
  const err = h('p', { class: 'login-err', text: message });
  const submit = h('button', { class: 'btn btn-accent btn-block', type: 'submit' }, '登录');

  const form = h('form', { class: 'login-form', onsubmit: async e => {
    e.preventDefault();
    err.textContent = '';
    submit.disabled = true;
    submit.textContent = '正在验证…';
    try {
      const d = await auth.login(username.value.trim(), password.value);
      state.user = d.user;
      location.hash = '#/dashboard';
      await boot();
    } catch (ex) {
      err.textContent = ex.message || '登录失败';
    }
    submit.disabled = false;
    submit.textContent = '登录';
  } },
    h('label', { class: 'field' }, h('span', { class: 'field-label', text: '用户名' }), username),
    h('label', { class: 'field' }, h('span', { class: 'field-label', text: '密码' }), password),
    err,
    submit,
  );

  container.appendChild(h('div', { class: 'login-wrap' },
    h('div', { class: 'login-brand' },
      h('span', { class: 'login-seal', text: '管' }),
      h('div', {},
        h('h1', { class: 'login-title', text: '日记本 · 管理端' }),
        h('p', { class: 'login-sub', text: '只读数据，不改数据库结构' })
      )
    ),
    form,
    h('p', { class: 'login-foot', text: '管理员名单由 DIARY_ADMIN_USERS 环境变量指定。' })
  ));
  setTimeout(() => username.focus(), 60);
}

/* —— 侧边栏 —— */
function buildNav() {
  clear(sideEl);
  NAV.forEach(n => {
    sideEl.appendChild(h('a', {
      class: 'side-link', href: n.hash,
      'aria-current': location.hash.startsWith(n.hash) ? 'page' : null,
    }, icon(n.icon, 18), h('span', { text: n.label })));
  });

  clear(userBox);
  if (state.user) {
    userBox.appendChild(h('div', { class: 'side-user' },
      h('div', { class: 'side-avatar', text: state.user.username.slice(0, 1) }),
      h('div', { class: 'side-user-meta' },
        h('div', { class: 'side-user-name', text: state.user.username }),
        h('div', { class: 'side-user-role', text: '管理员' })
      )
    ));
    userBox.appendChild(h('button', {
      class: 'btn btn-ghost btn-sm btn-block', type: 'button', text: '退出登录',
      onclick: async () => { await auth.logout(); clearSession(); state.user = null; location.hash = '#/login'; render(); },
    }));
  }
}

/* —— 路由 —— */
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/dashboard';
  const [path, query] = raw.split('?');
  const params = {};
  if (query) new URLSearchParams(query).forEach((v, k) => params[k] = v);
  return { path: '/' + path.replace(/^\//, ''), params };
}

async function render() {
  const { path, params } = parseHash();

  if (!state.user) {
    renderLogin(viewEl);
    return;
  }
  document.body.classList.remove('is-login');

  let matched = null, m = null;
  for (const r of ROUTES) {
    const mm = r.re.exec(path);
    if (mm) { matched = r; m = mm; break; }
  }
  if (!matched) { location.hash = '#/dashboard'; return; }

  buildNav();
  clear(topRight);
  clear(topTitle);
  topTitle.textContent = matched.group;

  const ctx = {
    params,
    match: m,
    permissions: state.permissions,
    navigate: (hash) => { location.hash = hash; },
    getUser: () => state.user,
    toast,
  };

  const view = matched.view(ctx);
  clear(viewEl);
  await view.mount(viewEl);
}

/* —— 启动 —— */
async function boot() {
  setUnauthorizedHandler(msg => {
    state.user = null;
    renderLogin(viewEl, msg || '登录已失效，请重新登录');
  });

  const token = getToken();
  if (token) {
    try {
      const me = await auth.me();
      state.user = me;
      state.permissions = me.permissions || {};
    } catch {
      clearSession();
      state.user = null;
    }
  } else {
    const cached = getCachedUser();
    if (cached) state.user = cached;
  }

  if (!state.user) {
    location.hash = '#/login';
  } else if (!location.hash || location.hash === '#/') {
    location.hash = '#/dashboard';
  }

  await render();
}

window.addEventListener('hashchange', render);
boot();
