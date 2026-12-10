/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

import { h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { getSettings, setSettings } from '../core/store.js';
import { startOfWeek, todayStr } from '../core/util.js';
import { register } from './account.js';
/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */




/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */



/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */


/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

/* ============================================================
   domain/reminders.js —— 提醒
   现实约束（PRD 5.4 平台能力矩阵）：
   · 应用打开时：本地定时器 + **应用内横幅**（一定有权限、一定看得见）
   · 应用在后台：系统通知（走 Service Worker 注册，标签页存活时仍能弹）
   · 应用被关闭 / 浏览器被杀掉：无推送服务器，做不到真正后台推送
     → 这条要等 V1.2 的推送服务端
   ============================================================ */

let timer = null;
let weeklyTimer = null;
let swReg = null;
let provider = { getEntries: () => [], onBanner: null };

/* ============================================================
   初始化
   ============================================================ */
export function initReminders(p) {
  provider = p || provider;
  registerSW();
  armTimers();
  checkDue();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkDue();
  });
}

/** 设置里改了提醒时间后调用：重新排期并立刻做一次到期检查 */
export function rescheduleReminders() {
  armTimers();
  checkDue();
}

/* ============================================================
   排期
   ============================================================ */
function armTimers() {
  clearTimeout(timer);
  clearTimeout(weeklyTimer);
  const s = getSettings();
  if (s.reminderEnabled) timer = setTimeout(() => { fireDaily(); armTimers(); }, msToNext(s.reminderTime));
  if (s.weeklyReportEnabled) weeklyTimer = setTimeout(() => { fireWeekly(); armTimers(); }, msToNextWeekly(s));
}

/** 距离下一个 HH:mm 还有多少毫秒（今天已过则顺延到明天） */
function msToNext(hhmm) {
  const [h, m] = String(hhmm || '22:00').split(':').map(Number);
  const now = new Date();
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  return Math.min(target - now, 2 ** 31 - 1);
}

function msToNextWeekly(s) {
  const now = new Date();
  const target = new Date(now);
  const daysTo = ((s.weeklyReportDay ?? 5) - now.getDay() + 7) % 7;
  target.setDate(target.getDate() + daysTo);
  const [h, m] = String(s.weeklyReportTime || '20:00').split(':').map(Number);
  target.setHours(h, m, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 7);
  return Math.min(target - now, 2 ** 31 - 1);
}

/* ============================================================
   到点触发
   ============================================================ */
function fireDaily() {
  const s = getSettings();
  if (!s.reminderEnabled) return;
  if (todayCompleted()) return;
  deliver(s.reminderText, 'diary-daily', () => { location.hash = '#/today'; });
}

function fireWeekly() {
  const s = getSettings();
  if (!s.weeklyReportEnabled) return;
  const key = startOfWeek(todayStr());
  if (s.lastWeeklyNotifiedKey === key) return;
  const delivered = showNotification('日记本', '本周回顾已经生成，去看看吧', 'diary-weekly');
  if (delivered) setSettings({ lastWeeklyNotifiedKey: key });
  provider.onBanner?.('本周回顾已经生成，去看看吧', { label: '去看看', onClick: () => { location.hash = '#/insights'; } });
}

/**
 * 送达：系统通知（需授权）+ 应用内横幅（一定送达）
 *
 * 「算不算已提醒」的判定：
 *   · 系统通知发出去了 → 立即记 lastNotifiedDate
 *   · 没发出去（无权限）→ 靠横幅：横幅被看到（自动 10 秒或手动关闭）才记；
 *     页面不可见时不记，等用户回到前台再提醒一次
 * 这样既不会「通知没弹出去就当已提醒」而漏掉，也不会每次进页面都重复骚扰。
 */
function deliver(text, tag, onClick) {
  const delivered = showNotification('日记本', text, tag, onClick);
  if (delivered) {
    setSettings({ lastNotifiedDate: todayStr() });
    provider.onBanner?.(text, { label: '现在去写', onClick });
    return;
  }
  provider.onBanner?.(text, { label: '现在去写', onClick }, {
    onDismiss: () => setSettings({ lastNotifiedDate: todayStr() }),
  });
}

/**
 * 到期检查：应用打开、回到前台、或刚改了提醒时间时调用。
 * 补上「设置成已经过去的时间」这类场景——今天该提醒的必须提醒。
 */
export function checkDue() {
  const s = getSettings();
  if (!s.reminderEnabled) return;
  if (!timePassed(s.reminderTime)) return;
  if (s.lastNotifiedDate === todayStr()) return;
  if (todayCompleted()) return;
  deliver(s.reminderText, 'diary-daily', () => { location.hash = '#/today'; });
}

function timePassed(hhmm) {
  const [h, m] = String(hhmm || '22:00').split(':').map(Number);
  const now = new Date();
  return now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m);
}

function todayCompleted() {
  const t = todayStr();
  try {
    return (provider.getEntries() || []).some(e => e.date === t && e.completed);
  } catch { return false; }
}

/* ============================================================
   系统通知（走 SW 注册，标签页在后台时也能弹出）
   ============================================================ */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js')
    .then(reg => { swReg = reg; })
    .catch(() => { /* 离线缓存不可用不影响主流程 */ });
}

function showNotification(title, body, tag, onClick) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const opts = { body, tag, icon: 'assets/icon.svg', badge: 'assets/icon.svg' };
    if (swReg?.showNotification) {
      swReg.showNotification(title, opts);
    } else {
      const n = new Notification(title, opts);
      n.onclick = () => { window.focus(); onClick?.(); n.close(); };
    }
    return true;
  } catch {
    return false;
  }
}

/** 供设置页「测试一条通知」复用 */
export function sendTestNotification(text) {
  return showNotification('日记本', text || '这是一条测试通知', 'diary-test', () => { location.hash = '#/today'; });
}
