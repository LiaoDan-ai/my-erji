/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
/* ============================================================
   core/util.js —— 日期与通用工具
   ============================================================ */
export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
/** 以周一为一周之始的表头 */
export const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日'];

/** 本地唯一 id（UUIDv4；不可用时退化为随机串） */
export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ============================================================
   日期
   ============================================================ */
export function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateStr(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayStr() { return toDateStr(new Date()); }

export function addDays(dateStr, n) {
  const d = fromDateStr(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function diffDays(a, b) {
  return Math.round((fromDateStr(b) - fromDateStr(a)) / 86400000);
}

/** 自然周起点（周一） */
export function startOfWeek(dateStr) {
  const d = fromDateStr(dateStr);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toDateStr(d);
}

export function monthKey(dateStr) { return String(dateStr).slice(0, 7); }

export function fmtDate(dateStr, style = 'full') {
  const d = fromDateStr(dateStr);
  const m = d.getMonth() + 1, day = d.getDate(), y = d.getFullYear();
  switch (style) {
    case 'md': return `${m}月${day}日`;
    case 'weekday': return WEEKDAY_CN[d.getDay()];
    case 'ymd': return `${y}年${m}月${day}日`;
    default: return `${y}年${m}月${day}日 ${WEEKDAY_CN[d.getDay()]}`;
  }
}

export function fmtMonth(mk) {
  const [y, m] = mk.split('-');
  return `${y}年${Number(m)}月`;
}

export function isToday(dateStr) { return dateStr === todayStr(); }
