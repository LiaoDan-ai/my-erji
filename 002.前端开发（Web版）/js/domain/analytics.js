/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

import { WEEKDAY_CN, addDays, diffDays, fromDateStr, monthKey, startOfWeek, toDateStr, todayStr } from '../core/util.js';
/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */




/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */



/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */


/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   domain/analytics.js —— 领域逻辑
   连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
   纯函数，不依赖 DOM 与存储，便于单测。
   ============================================================ */

/* ============================================================
   心情定义
   ============================================================ */
export const MOOD_SCORES = [
  { score: 5, emoji: '😄', label: '很好' },
  { score: 4, emoji: '🙂', label: '不错' },
  { score: 3, emoji: '😐', label: '一般' },
  { score: 2, emoji: '😕', label: '低落' },
  { score: 1, emoji: '😣', label: '很差' },
];

export const MOOD_POSITIVE = ['开心', '满足', '感动', '兴奋', '骄傲', '平静'];
export const MOOD_NEGATIVE = ['难过', '焦虑', '愤怒', '疲惫', '孤独', '烦躁'];
export const MOOD_NEUTRAL = ['普通', '紧张', '麻木', '迷茫'];
export const MOOD_TAGS = [...MOOD_POSITIVE, ...MOOD_NEGATIVE, ...MOOD_NEUTRAL];

/** 内置标签的默认表情（标签显示为「表情 + 名称」） */
export const DEFAULT_TAG_EMOJI = {
  '工作': '💼', '家庭': '🏠', '成长': '🌱', '健康': '💪',
  '社交': '💬', '学习': '📚', '财务': '💰', '灵感': '💡',
};
export const SUGGESTED_TAGS = Object.entries(DEFAULT_TAG_EMOJI).map(([n, e]) => e + n);

/* ============================================================
   引导提问
   ============================================================ */
export const PROMPTS = {
  happy: [
    '今天最让你开心的一件小事是？',
    '今天有什么让你松了一口气的事？',
    '今天谁说的一句话让你笑了？',
  ],
  unhappy: [
    '今天最烦心的是什么？',
    '有什么事你现在还放不下？',
    '如果今天可以重做一遍，你会改掉哪一步？',
  ],
  reflection: [
    '为什么会这样？如果重来一次你会怎么做？',
    '这件事，你觉得更多是运气还是能力问题？',
    '如果给今天打个分，你会打几分？为什么？',
  ],
  gains: [
    '今天学到了什么新东西？',
    '有什么是你现在能做到、昨天还做不到的？',
    '今天有哪一刻，你觉得自己比昨天更好？',
  ],
  improvement: [
    '明天具体要做的一步是什么？',
    '如果这件事重复发生，你想改掉哪个环节？',
  ],
};

export function promptFor(section, index = 0) {
  const list = PROMPTS[section] || [];
  if (!list.length) return '';
  return list[index % list.length];
}

/* ============================================================
   内容判定
   ——「点开一个日期但一个字没写」不应该产生一条日记。
   ——自动生成的标题不算内容。
   ============================================================ */
export function defaultTitle(dateStr) {
  const d = fromDateStr(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAY_CN[d.getDay()]}`;
}

export function hasContent(entry) {
  if (!entry) return false;
  if (typeof entry.mood?.score === 'number') return true;
  if ((entry.mood?.tags || []).length) return true;
  if ((entry.happy || []).some(t => (t || '').trim())) return true;
  if ((entry.unhappy || []).some(t => (t || '').trim())) return true;
  if ((entry.gains || []).some(t => (t || '').trim())) return true;
  if ((entry.reflection || '').trim()) return true;
  if ((entry.improvements || []).some(i => (i.content || '').trim())) return true;
  if ((entry.tags || []).length) return true;
  if ((entry.attachments || []).length) return true;
  const title = (entry.title || '').trim();
  if (title && title !== defaultTitle(entry.date)) return true;   // 改过标题 = 有内容
  return false;
}

/* ============================================================
   连续天数（FR-D2）
   相邻两篇日记间隔 ≤1 天为连续；间隔 ≥2 天断开。
   每个自然月可用 1 次「护盾」豁免一次断签。
   ============================================================ */
export function computeStreak(entries) {
  const dates = entries
    // 只算「已完成」的日记 —— 与服务端 fn_streak 的口径保持一致
    // （服务端是 WHERE completed = 1 AND deleted_at IS NULL）。
    // 不一致的话会出现：写了一半还没点完成，连续天数就提前 +1。
    .filter(e => !e.deletedAt && e.completed)
    .map(e => e.date)
    .filter(Boolean)
    .sort();

  const today = todayStr();
  let current = 0, longest = 0;
  let chain = 0;
  const shieldUsed = new Set();

  for (let i = 0; i < dates.length; i++) {
    if (i === 0) { chain = 1; continue; }
    const gap = diffDays(dates[i - 1], dates[i]);
    if (gap === 1) {
      chain += 1;
    } else if (gap === 2) {
      // 断签一天：尝试用当月护盾
      const missing = addDays(dates[i - 1], 1);
      const mk = monthKey(missing);
      if (!shieldUsed.has(mk)) {
        shieldUsed.add(mk);
        chain += 1;
      } else {
        chain = 1;
      }
    } else {
      chain = 1;
    }
    longest = Math.max(longest, chain);
  }

  // 当前连续：最后一篇距今 ≤1 天才算「还活着」
  if (dates.length) {
    const last = dates[dates.length - 1];
    const alive = diffDays(last, today) <= 1;
    current = alive ? chain : 0;
  }

  const month = monthKey(today);
  const thisMonth = dates.filter(d => monthKey(d) === month).length;

  return {
    current,
    longest,
    total: dates.length,
    thisMonth,
    shieldMonths: [...shieldUsed],
  };
}

/* ============================================================
   心情统计
   ============================================================ */
export function moodStats(entries) {
  // 口径对齐服务端 v_mood_stats：只统计「已完成且未删除」的日记
  const scored = entries.filter(
    e => !e.deletedAt && e.completed && e.mood && typeof e.mood.score === 'number'
  );
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const e of scored) { dist[e.mood.score]++; sum += e.mood.score; }
  const count = scored.length;
  return {
    count,
    avg: count ? sum / count : null,
    dist,
    positiveRate: count ? (dist[4] + dist[5]) / count : null,
    negativeRate: count ? (dist[1] + dist[2]) / count : null,
  };
}

/**
 * 心情时间序列：按日 / 周 / 月聚合。
 * 缺失日期留 null（不插值、不补零）。
 */
export function moodSeries(entries, from, to, granularity = 'day') {
  // 口径对齐服务端 v_mood_stats
  const byDate = new Map(
    entries.filter(e => !e.deletedAt && e.completed && e.mood?.score).map(e => [e.date, e])
  );
  const points = [];

  if (granularity === 'day') {
    let cur = from;
    while (cur <= to) {
      const e = byDate.get(cur);
      points.push({ date: cur, value: e ? e.mood.score : null, entry: e || null });
      cur = addDays(cur, 1);
    }
  } else if (granularity === 'week') {
    let cur = startOfWeek(from);
    while (cur <= to) {
      const end = addDays(cur, 6);
      const vals = [];
      let sample = null;
      let d = cur;
      while (d <= end) {
        const e = byDate.get(d);
        if (e) { vals.push(e.mood.score); sample = e; }
        d = addDays(d, 1);
      }
      points.push({
        date: cur,
        value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
        entry: sample,
        count: vals.length,
        label: `${cur.slice(5)} 起`,
      });
      cur = addDays(cur, 7);
    }
  } else {
    let cur = from.slice(0, 8) + '01';
    while (cur <= to) {
      const mk = monthKey(cur);
      const vals = [];
      let sample = null;
      for (const e of entries) {
        if (monthKey(e.date) === mk && e.mood?.score) { vals.push(e.mood.score); sample = e; }
      }
      points.push({
        date: cur,
        value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
        entry: sample,
        count: vals.length,
        label: mk,
      });
      const d = fromDateStr(cur);
      d.setMonth(d.getMonth() + 1);
      cur = toDateStr(d);
    }
  }
  return points;
}

/* ============================================================
   周报（FR-C2）
   ============================================================ */
export function weekReport(entries, weekStart) {
  const weekEnd = addDays(weekStart, 6);
  const list = entries.filter(e => e.date >= weekStart && e.date <= weekEnd && !e.deletedAt);
  const stats = moodStats(list);

  const happy = [];
  const gains = [];
  for (const e of list) {
    for (const i of e.happy || []) happy.push({ text: i, date: e.date, entry: e });
    for (const g of e.gains || []) gains.push({ text: g, date: e.date, entry: e });
  }
  // ★ 优先，其余按时间倒序
  const byStar = (a, b) => {
    const sa = a.entry?.starred ? 0 : 1, sb = b.entry?.starred ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return a.date < b.date ? 1 : -1;
  };
  happy.sort(byStar);
  gains.sort(byStar);

  const improvements = list.flatMap(e => (e.improvements || []).map(i => ({ ...i, date: e.date, entry: e })));
  const doneCount = improvements.filter(i => i.status === 'done').length;
  const openCount = improvements.length - doneCount;
  const improved = list.filter(e => e.completed).length;

  return {
    weekStart, weekEnd, list, stats,
    days: list.length, improved, target: 7,
    happy: happy.slice(0, 5), happyTotal: happy.length,
    gains: gains.slice(0, 5), gainsTotal: gains.length,
    improvements, doneCount, openCount,
    closureRate: improvements.length ? doneCount / improvements.length : null,
    avgMood: stats.avg,
  };
}

/** 存在日记的自然周（倒序） */
export function weeksWithEntries(entries) {
  const set = new Set(entries.filter(e => !e.deletedAt).map(e => startOfWeek(e.date)));
  return [...set].sort().reverse();
}

/* ============================================================
   改进项
   ============================================================ */
export function allImprovements(entries) {
  const list = [];
  for (const e of entries) {
    if (e.deletedAt) continue;
    for (const i of e.improvements || []) {
      list.push({ ...i, entryId: e.id, date: e.date, title: e.title });
    }
  }
  return list;
}

export function overdueItems(items) {
  const today = todayStr();
  return items.filter(i => i.status !== 'done' && i.dueDate && i.dueDate < today);
}

/* ============================================================
   标签统计
   ============================================================ */
export function tagFreq(entries) {
  const map = new Map();
  for (const e of entries) {
    // 口径对齐服务端 v_tag_freq：只算已完成且未删除的日记
    if (e.deletedAt || !e.completed) continue;
    for (const t of e.tags || []) map.set(t, (map.get(t) || 0) + 1);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/* ============================================================
   成就与里程碑（FR-C7）
   ============================================================ */
export function achievements(entries, streak) {
  const total = entries.filter(e => !e.deletedAt).length;
  const words = entries.reduce((sum, e) => sum + (e.wordCount || 0), 0);
  return [
    { id: 's7', name: '一周不辍', desc: '连续记录 7 天', got: streak.longest >= 7, progress: Math.min(streak.longest, 7), target: 7, unit: '天' },
    { id: 's30', name: '月之恒心', desc: '连续记录 30 天', got: streak.longest >= 30, progress: Math.min(streak.longest, 30), target: 30, unit: '天' },
    { id: 's100', name: '百日之约', desc: '连续记录 100 天', got: streak.longest >= 100, progress: Math.min(streak.longest, 100), target: 100, unit: '天' },
    { id: 's365', name: '一年之后', desc: '连续记录 365 天', got: streak.longest >= 365, progress: Math.min(streak.longest, 365), target: 365, unit: '天' },
    { id: 'e10', name: '开篇', desc: '累计 10 篇日记', got: total >= 10, progress: Math.min(total, 10), target: 10, unit: '篇' },
    { id: 'e50', name: '积累', desc: '累计 50 篇日记', got: total >= 50, progress: Math.min(total, 50), target: 50, unit: '篇' },
    { id: 'e100', name: '厚积', desc: '累计 100 篇日记', got: total >= 100, progress: Math.min(total, 100), target: 100, unit: '篇' },
    { id: 'w5000', name: '五万字', desc: '累计写下 5000 字', got: words >= 5000, progress: Math.min(words, 5000), target: 5000, unit: '字' },
  ];
}

/* ============================================================
   鼓励语（FR-D3）
   ============================================================ */
export const ENCOURAGEMENTS = [
  '记录本身就有意义。',
  '今天也把一天过明白了。',
  '写下来的事，就不算没发生过。',
  '不用写得完整，写下来就好。',
  '你在认真过每一天，这很了不起。',
  '慢一点也没关系，别停下就行。',
  '能坚持下来的日子，都算数。',
  '今天这一步，未来的你会记得。',
];

/* ============================================================
   时间区间预设（回顾页筛选）
   ============================================================ */
export const RANGE_PRESETS = [
  { id: 'week', label: '本周', from: () => startOfWeek(todayStr()), to: () => todayStr() },
  { id: 'd30', label: '近 30 天', from: () => addDays(todayStr(), -29), to: () => todayStr() },
  { id: 'd90', label: '近 90 天', from: () => addDays(todayStr(), -89), to: () => todayStr() },
  { id: 'year', label: '今年', from: () => `${todayStr().slice(0, 4)}-01-01`, to: () => todayStr() },
  { id: 'all', label: '全部', from: () => '1970-01-01', to: () => todayStr() },
];
