/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

import { mountBanner, showBanner } from './core/banner.js';
import { clear, h, toast } from './core/dom.js';
import { setUnauthorizedHandler } from './core/api.js';
import { icon } from './core/icons.js';
import { allEntries, clearAllData, getSettings, pullSettingsFromServer, purgeEmptyEntries, purgeExpired, setScope, setSettings } from './core/store.js';
import { APP_BUILD, APP_VERSION } from './core/version.js';
import { clearSession, deleteAccountWithPassword, getSession, getUserById, login, register, removeAccount, setSession } from './domain/account.js';
import { achievements, computeStreak } from './domain/analytics.js';
import { initReminders } from './domain/reminders.js';
import { accountSubView, setUserIdProvider } from './views/account.js';
import { AchievementsView } from './views/achievements.js';
import { CalendarView } from './views/calendar.js';
import { EntryView } from './views/entry.js';
import { ImprovementsView } from './views/improvements.js';
import { InsightsView } from './views/insights.js';
import { LoginView } from './views/login.js';
import { OnboardingView } from './views/onboarding.js';
import { RegisterView } from './views/register.js';
import { ReportView } from './views/report.js';
import { SearchView } from './views/search.js';
import { SettingsSubView, SettingsView, applyTheme, verifyPin } from './views/settings.js';
import { TagsView } from './views/tags.js';
import { TimelineView } from './views/timeline.js';
import { TodayView } from './views/today.js';
import { TrashView } from './views/trash.js';
/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */





/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */




/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */



/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */


/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

/* ============================================================
   app.js —— 启动、路由、导航、隐私锁
   ============================================================ */

const ROUTES = [
  { re: /^\/today$/, view: TodayView, tab: 'today' },
  { re: /^\/calendar$/, view: CalendarView, tab: 'calendar' },
  { re: /^\/insights$/, view: InsightsView, tab: 'insights' },
  { re: /^\/settings$/, view: (ctx) => {
      const sub = ctx.getParam('sub');
      if (sub === 'account') return accountSubView(ctx);
      return sub ? SettingsSubView(ctx) : SettingsView(ctx);
    }, tab: 'settings' },
  { re: /^\/entry\/([^/]+)$/, view: EntryView, tab: 'today' },
  { re: /^\/report\/([^/]+)$/, view: ReportView, tab: 'insights' },
  { re: /^\/improvements$/, view: ImprovementsView, tab: 'insights' },
  { re: /^\/achievements$/, view: AchievementsView, tab: 'insights' },
  { re: /^\/tags$/, view: TagsView, tab: 'settings' },
  { re: /^\/search$/, view: SearchView, tab: 'calendar' },
  { re: /^\/timeline$/, view: TimelineView, tab: 'calendar' },
  { re: /^\/trash$/, view: TrashView, tab: 'settings' },
  { re: /^\/onboarding$/, view: OnboardingView, tab: null },
  { re: /^\/login$/, view: LoginView, tab: null, bare: true },
  { re: /^\/register$/, view: RegisterView, tab: null, bare: true },
];

const TABS = [
  { id: 'today', label: '今日', icon: 'today', hash: '#/today' },
  { id: 'calendar', label: '日历', icon: 'calendar', hash: '#/calendar' },
  { id: 'insights', label: '回顾', icon: 'insights', hash: '#/insights' },
  { id: 'settings', label: '我的', icon: 'settings', hash: '#/settings' },
];

const state = {
  entries: [],
  activeTab: 'today',
  user: null,        // 当前登录的账号（null = 未登录）
  logoutReason: '',  // 被登出的原因（登录页显示）
};

const viewEl = document.getElementById('view');
const topbarL = document.getElementById('topbar-l');
const topbarR = document.getElementById('topbar-r');
const tabbar = document.getElementById('tabbar');
const sidebarNav = document.getElementById('sidebar-nav');

/**
 * 重算并刷新「连续记录」显示（侧栏卡片 + 顶栏药丸）。
 *
 * 数据变了但连续天数没跟着变，是因为这个数字只在 render()/buildNav()
 * 里算 —— 而「完成今日复盘」这类操作只刷新数据、不重绘界面。
 */
function updateStreak() {
  const streak = computeStreak(state.entries);

  // 侧栏卡片
  const card = document.getElementById('streak-card');
  if (card) {
    clear(card);
    card.appendChild(h('div', { class: 'streak-card-label', text: '连续记录' }));
    card.appendChild(h('div', { class: 'streak-card-value' },
      h('span', { class: 'streak-card-num', text: String(streak.current) }),
      h('span', { class: 'streak-card-unit', text: '天' })
    ));
    card.appendChild(h('div', { class: 'streak-card-note', text: `· 本月已记 ${streak.thisMonth} 天` }));
  }

  // 顶栏药丸
  const pill = document.querySelector('.streak-pill');
  if (pill) {
    const num = pill.querySelector('b');
    if (num) num.textContent = String(streak.current);
    pill.title = `最长连续 ${streak.longest} 天`;
  }
}

/* —— 导航 —— */
function buildNav() {
  clear(tabbar);
  TABS.forEach(t => {
    tabbar.appendChild(h('button', {
      type: 'button',
      dataset: { tab: t.id },
      'aria-current': state.activeTab === t.id ? 'page' : null,
      onclick: () => navigate(t.hash),
    }, icon(t.icon, 22), h('span', { text: t.label })));
  });
  updateStreak();
  clear(sidebarNav);
  TABS.forEach(t => {
    sidebarNav.appendChild(h('a', {
      href: t.hash,
      dataset: { tab: t.id },
      'aria-current': state.activeTab === t.id ? 'page' : null,
    }, icon(t.icon, 19), h('span', { text: t.label })));
  });
  sidebarNav.appendChild(h('a', { href: '#/improvements', dataset: { tab: 'improve' } }, icon('target', 19), h('span', { text: '改进看板' })));
  sidebarNav.appendChild(h('a', { href: '#/achievements', dataset: { tab: 'gain' } }, icon('star', 19), h('span', { text: '成就' })));
  sidebarNav.appendChild(h('a', { href: '#/tags', dataset: { tab: 'tag' } }, icon('list', 19), h('span', { text: '标签管理' })));
  sidebarNav.appendChild(h('a', { href: '#/trash', dataset: { tab: 'plain' } }, icon('trash', 19), h('span', { text: '回收站' })));
}

/* —— 路由 —— */
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/today';
  const [path, query] = raw.split('?');
  const params = {};
  if (query) new URLSearchParams(query).forEach((v, k) => params[k] = v);
  return { path: '/' + path.replace(/^\//, ''), params };
}

let currentView = null;

async function render() {
  const { path, params } = parseHash();
  let matched = null, m = null;
  for (const r of ROUTES) {
    const mm = r.re.exec(path);
    if (mm) { matched = r; m = mm; break; }
  }
  if (!matched) { navigate('#/today'); return; }

  // 守卫：**必须先登录才能看内容**（访客模式已取消）
  // 未登录时只允许停留在登录 / 注册页
  if (!state.user && !matched.bare) {
    navigate('#/login');
    return;
  }

  state.activeTab = matched.tab;
  buildNav();

  if (currentView?.teardown) currentView.teardown();

  const ctx = {
    // 用 getter：ctx.refresh() 重新载入数据后，视图能立刻读到最新条目
    get entries() { return state.entries; },
    navigate,
    refresh: loadEntries,
    updateStreak,
    getParam: (k) => {
      if ((k === 'id' || k === 'week') && m) return m[1];
      return params[k] || null;
    },
    finishOnboarding: async () => {
      setSettings({ onboardingDone: true });
      navigate('#/today');
    },
    getUser: () => state.user,
    getLogoutReason: () => state.logoutReason,
    topbarLeft: null,
    topbarRight: null,
    currentUserId: () => state.user?.id || null,
    registerAccount: async (user, opts) => {
      // 注册成功即登录，直接进入应用（没有访客数据要认领）
      setScope({ type: 'user', userId: user.id });
      setSession(user, opts || { remember: true });
      state.user = user;
      await pullSettingsFromServer();
      await loadEntries();
      navigate('#/today');
    },
    setUser: async (user, opts) => {
      setScope({ type: 'user', userId: user.id });
      setSession(user, opts || { remember: true });
      state.user = user;
      state.logoutReason = '';   // 登录成功，之前「为什么被登出」的信息不再 relevant
      await pullSettingsFromServer();
      await loadEntries();
      navigate('#/today');
    },
    /** 局部更新当前用户（比如改名）——立刻反映到界面，不用刷新 */
    patchUser: (patch) => {
      if (!state.user) return;
      state.user = { ...state.user, ...patch };
      setSession(state.user);
    },
    clearUser: async () => {
      // 先跳登录页，再清数据 —— 顺序反了会被后端 401 打断
      clearSession();
      setScope({ type: 'user', userId: null });
      state.user = null;
      state.entries = [];
      navigate('#/login');
    },
    /** 停用账号保护 —— 服务端账号不能这样降级，改为提示 */
    disableAccount: async () => {
      toast('服务端账号不能停用保护，请改用「退出登录」', 'warn');
    },
    /**
     * 注销账号：服务端物理删除该账号的全部数据。
     * 返回 true/false —— 由调用方决定提示文案，
     * 避免「密码不对」和「已删除」两条 toast 一起弹出来。
     */
    deleteAccount: async (password) => {
      const u = state.user;
      if (!u) return false;
      const res = await deleteAccountWithPassword(password);
      if (!res.ok) { toast(res.error || '注销失败', 'warn'); return false; }
      clearSession();
      setScope({ type: 'user', userId: null });
      state.user = null;
      state.entries = [];
      navigate('#/login');
      return true;
    },
  };

  const view = matched.view(ctx);
  currentView = view;

  clear(topbarL);
  clear(topbarR);
  if (view.titleNode) topbarL.appendChild(view.titleNode);
  else topbarL.appendChild(h('div', { class: 'topbar-title', text: view.title || '' }));
  if (view.subtitle) topbarL.appendChild(h('div', { class: 'topbar-sub', text: view.subtitle }));
  const extraL = h('div', { class: 'topbar-l-extra' });
  topbarL.appendChild(extraL);
  ctx.topbarLeft = extraL;

  const rootRoutes = ['/today', '/calendar', '/insights', '/settings'];
  const isOnboarding = path === '/onboarding';
  if (!rootRoutes.includes(path) && !isOnboarding) {
    topbarL.insertBefore(h('button', {
      class: 'icon-btn', type: 'button', 'aria-label': '返回',
      onclick: () => history.back(),
    }, icon('back', 20)), topbarL.firstChild);
  }
  // 右侧：视图自定义内容 → 提醒铃 → 连续天数药丸（对齐设计稿）
  const extraR = h('div', { class: 'topbar-r-extra' });
  topbarR.appendChild(extraR);
  ctx.topbarRight = extraR;

  topbarR.appendChild(h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': '提醒设置',
    title: '提醒设置',
    onclick: () => navigate('#/settings'),
  }, icon('bell', 18)));

  if (!view.ownTopbarStats) {
    const st = computeStreak(state.entries);
    topbarR.appendChild(h('div', { class: 'streak-pill', title: `最长连续 ${st.longest} 天` },
      h('span', { text: '连续 ' }),
      h('b', { text: String(st.current) }),
      h('span', { text: ' 天' })
    ));
  }
  topbarR.appendChild(h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': '搜索',
    onclick: () => navigate('#/search'),
  }, icon('search', 20)));

  document.body.classList.toggle('is-bare', !!matched.bare);
  clear(viewEl);
  window.scrollTo(0, 0);
  await view.mount(viewEl);
}

function navigate(hash) {
  if (location.hash === hash) { render(); return; }
  location.hash = hash;
}

/* —— 数据 —— */
async function loadEntries() {
  try {
    state.entries = await allEntries();
    updateStreak();      // 数据变了，连续天数要立刻跟上
  } catch (err) {
    // 未登录 / 令牌失效时后端会返回 401 —— 清空列表，不要把异常往上抛
    // （否则会中断登出跳转这类流程）
    state.entries = [];
    if (err?.status === 401) {
      // 令牌被吊销（管理员强制下线 / 过期）→ 回到登录页
      state.user = null;
      clearSession();
      if (!location.hash.startsWith('#/login')) location.hash = '#/login';
    }
  }
}

/* —— 隐私锁 —— */
let bgAt = null;
const LOCK_AFTER = 60 * 1000;

async function initLock() {
  const s = getSettings();
  if (!s.privacyLockEnabled) return;
  const ok = await showLock();
  if (ok) await render();
}

function showLock() {
  return new Promise(resolve => {
    const screen = $('#lock-screen');
    const input = $('#lock-input');
    const dots = $('#lock-dots');
    const err = $('#lock-error');
    let tries = 0;
    let cooldownUntil = 0;

    screen.hidden = false;
    err.textContent = '';
    input.value = '';
    paintDots(0);

    function paintDots(n) {
      clear(dots);
      for (let i = 0; i < 4; i++) dots.appendChild(h('i', { class: i < n ? 'on' : '' }));
    }

    const onKey = async e => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); return; }
      if (e.key === 'Backspace') { input.value = input.value.slice(0, -1); paintDots(input.value.length); }
      if (/^\d$/.test(e.key)) {
        if (input.value.length >= 6) return;
        input.value += e.key;
        paintDots(input.value.length);
        if (input.value.length >= 4) setTimeout(submit, 120);
      }
    };
    async function submit() {
      if (input.value.length < 4) { err.textContent = '至少 4 位数字'; return; }
      if (Date.now() < cooldownUntil) {
        err.textContent = `尝试过多，请 ${Math.ceil((cooldownUntil - Date.now()) / 1000)} 秒后再试`;
        return;
      }
      const ok = await verifyPin(input.value);
      if (ok) {
        screen.hidden = true;
        document.removeEventListener('keydown', onKey);
        resolve(true);
      } else {
        tries++;
        input.value = '';
        paintDots(0);
        if (tries >= 5) {
          cooldownUntil = Date.now() + 5 * 60 * 1000;
          err.textContent = '尝试过多，5 分钟内不能重试';
        } else {
          err.textContent = `密码不对，还可以试 ${5 - tries} 次`;
        }
      }
    }
    document.addEventListener('keydown', onKey);
    $('#lock-reset').onclick = async () => {
      const yes = confirm('忘记密码只能清空这台设备上的全部数据，确定吗？');
      if (!yes) return;
      const { clearAllData } = await import('./core/store.js');
      await clearAllData();
      screen.hidden = true;
      document.removeEventListener('keydown', onKey);
      resolve(true);
    };
    setTimeout(() => input.focus(), 80);
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { bgAt = Date.now(); return; }
  const s = getSettings();
  if (!s.privacyLockEnabled) return;
  if (bgAt && Date.now() - bgAt > LOCK_AFTER) {
    showLock().then(ok => { if (ok) render(); });
  }
  bgAt = null;
});

/* —— 启动 —— */
async function boot() {
  applyTheme();
  setUserIdProvider(() => state.user?.id || null);

  // 令牌失效（过期 / 被管理员强制下线）→ 回到登录页。
  // 没有这个钩子的话，运行期间的每个请求都会各自 401，
  // 页面停在半加载状态，看起来像「应用坏了」。
  setUnauthorizedHandler((msg, kind) => {
    state.user = null;
    state.entries = [];
    clearSession();
    // 把原因带到登录页 —— 用户被踢下线时要能知道为什么，
    // 而不是看到一个没来由的登录框
    state.logoutReason = kind === 'forbidden'
      ? (msg || '这个账号已被停用')
      : (msg || '登录已失效，请重新登录');
    if (!location.hash.startsWith('#/login')) location.hash = '#/login';
    else render();
  });

  // 先认领身份：会话里有账号 → 向服务端确认 → 切到该账号
  const session = getSession();
  if (session) {
    const user = await getUserById(session.userId);
    if (user) {
      state.user = user;
      setScope({ type: 'user', userId: user.id });
    } else {
      // 令牌失效（过期 / 被登出 / 服务器不认）→ 回到登录页
      clearSession();
      state.user = null;
    }
  }

  if (state.user) {
    // 这几步都可能因令牌失效而 401 —— 逐个兜住，
    // 任何一个抛出去都会让 boot 崩进「应用没能启动」
    await pullSettingsFromServer().catch(() => {});
    await purgeEmptyEntries().catch(() => {});   // 清理"点开日期却没写内容"留下的空壳日记
    await loadEntries();
    await purgeExpired(30).catch(() => {});
  }

  const s = getSettings();
  const route = location.hash.replace(/^#/, '') || '/today';
  if (!state.user) {
    // 没登录一律先登录（访客模式已取消）。
    // 但不要覆盖用户直接打开的 /login 与 /register。
    if (route !== '/login' && route !== '/register') location.hash = '#/login';
  } else if (route === '/' || route === '/today') {
    // 登录后回到应用；新账号第一次进来先走引导
    if (!s.onboardingDone) location.hash = '#/onboarding';
  }

  buildNav();
  const sv = document.getElementById('sidebar-version');
  if (sv) sv.textContent = `v${APP_VERSION} · ${APP_BUILD}`;
  window.addEventListener('hashchange', render);
  await render();

  // 顶栏滚动阴影
  const onScroll = () => document.getElementById('topbar').classList.toggle('is-stuck', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true });

  // 跨越 900px 断点时重渲染（桌面侧栏 ↔ 移动标签栏，顶栏控件位置随之变化）
  let wasWide = window.matchMedia('(min-width: 900px)').matches;
  window.addEventListener('resize', () => {
    const now = window.matchMedia('(min-width: 900px)').matches;
    if (now !== wasWide) { wasWide = now; render(); }
  });

  mountBanner(document.getElementById('banner-host'));
  initReminders({
    getEntries: () => state.entries,
    onBanner: (text, action, opts) => showBanner(text, action, opts),
  });
}

boot().catch(err => {
  console.error(err);
  viewEl.innerHTML = '';
  viewEl.appendChild(h('div', { class: 'empty' },
    h('div', { class: 'empty-mark' }, icon('alert', 22)),
    h('p', { class: 'empty-title', text: '应用没能启动' }),
    h('p', { class: 'empty-note', text: err?.message || '未知错误' }),
    h('button', { class: 'btn', type: 'button', text: '重新加载', onclick: () => location.reload() })
  ));
});
