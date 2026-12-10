/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

import { clear, h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { WEEK_HEAD, diffDays, fmtMonth, fromDateStr, toDateStr, todayStr } from '../core/util.js';
import { moodStats } from '../domain/analytics.js';
import { tile } from './_shared.js';
/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */





/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */




/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */



/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */


/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

/* ============================================================
   views/calendar.js —— 日历（打卡色块）
   结构对齐 UI 美术稿：月份卡 + 本月统计卡
   规则：今天以后不可书写（界面禁用 + 数据层兜底）
   ============================================================ */

function moodClass(score) {
  if (typeof score !== 'number') return '';
  if (score >= 4) return 'mood-good';
  if (score === 3) return 'mood-mid';
  return 'mood-low';
}

export function CalendarView(ctx) {
  let cursor = todayStr().slice(0, 7); // YYYY-MM

  function mount(container) {
    clear(container);
    clear(ctx.topbarRight);
    const wrap = h('section', { class: 'cal-wrap' });

    /* —— 顶栏右侧：月份切换 + 今天 —— */
    const monthLabel = h('span', { class: 'cal-month-label', text: fmtMonth(cursor) });
    const switcher = h('div', { class: 'cal-month' },
      h('button', { type: 'button', 'aria-label': '上个月', onclick: () => shift(-1) }, chevron('left')),
      monthLabel,
      h('button', { type: 'button', 'aria-label': '下个月', onclick: () => shift(1) }, chevron('right'))
    );
    const todayBtn = h('button', {
      class: 'cal-today', type: 'button', text: '今天',
      onclick: () => { cursor = todayStr().slice(0, 7); paint(); },
    });
    const wide = window.matchMedia('(min-width: 900px)').matches;
    if (wide) {
      ctx.topbarRight?.appendChild(switcher);
      ctx.topbarRight?.appendChild(todayBtn);
    }

    /* —— 月份卡 —— */
    const calTitle = h('div', { class: 'chart-title', text: fmtMonth(cursor) });
    const calNote = h('div', { class: 'chart-sub', text: '' });
    const grid = h('div', { class: 'cal-grid' });
    const legend = h('div', { class: 'cal-legend' });

    const calCard = h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {}, calTitle, calNote)
      ),
      h('div', { class: 'cal-week' }, WEEK_HEAD.map(w => h('span', { text: w }))),
      grid,
      legend
    );
    if (!wide) {
      wrap.appendChild(h('div', { class: 'cal-toolbar' }, switcher, todayBtn));
    }
    wrap.appendChild(calCard);

    /* —— 本月统计卡 —— */
    const statCard = h('section', { class: 'chart-card' });
    wrap.appendChild(statCard);

    container.appendChild(wrap);
    paint();

    function shift(delta) {
      const d = fromDateStr(cursor + '-01');
      d.setMonth(d.getMonth() + delta);
      cursor = toDateStr(d).slice(0, 7);
      paint();
    }

    function paint() {
      monthLabel.textContent = fmtMonth(cursor);
      calTitle.textContent = fmtMonth(cursor);

      const byDate = new Map(ctx.entries.map(e => [e.date, e]));
      const today = todayStr();
      const first = fromDateStr(cursor + '-01');
      const year = first.getFullYear();
      const month = first.getMonth();
      const lead = (first.getDay() + 6) % 7;

      /* 网格：整 6 周，含上下月补齐 */
      clear(grid);
      const start = new Date(year, month, 1 - lead);
      for (let i = 0; i < 42; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const date = toDateStr(d);
        const inMonth = d.getMonth() === month;
        const e = byDate.get(date);
        const isFuture = date > today;

        const cell = h('button', {
          class: 'cal-cell', type: 'button',
          'aria-label': `${d.getMonth() + 1}月${d.getDate()}日${isFuture ? '，还没到，不能写' : e ? '，有记录' : '，没有记录'}`,
          onclick: () => {
            if (isFuture) return;                      // 未来不可写
            ctx.navigate(date === today ? '#/today' : `#/today?date=${date}`);
          },
        }, h('span', { text: String(d.getDate()) }));

        if (!inMonth) cell.classList.add('is-other-month');
        if (e) {
          cell.classList.add('has-entry');
          const mc = moodClass(e.mood?.score);
          if (mc) cell.classList.add(mc);             // 无心情分数时 moodClass 返回空串
        } else cell.classList.add('is-none');
        if (isFuture) cell.classList.add('is-future');
        if (date === today) cell.classList.add('is-today');
        grid.appendChild(cell);
      }

      /* 图例 */
      clear(legend);
      [
        ['mood-good', '心情 ≥4 · 很好/不错'],
        ['mood-mid', '心情 3 · 一般'],
        ['mood-low', '心情 1-2 · 低落'],
        ['', '无记录'],
      ].forEach(([cls, label]) => {
        const token = cls === 'mood-good' ? '--field-6' : cls === 'mood-mid' ? '--field-7' : cls === 'mood-low' ? '--field-8' : '--field-5';
        legend.appendChild(h('span', { class: 'cal-legend-item' },
          h('i', { class: 'cal-swatch', style: { background: `var(${token})` } }),
          h('span', { text: label })
        ));
      });

      /* 本月统计 */
      const monthEntries = ctx.entries.filter(e => e.date.startsWith(cursor));
      const stats = moodStats(monthEntries);
      const longestThisMonth = longestStreak(monthEntries.map(e => e.date));
      calNote.textContent = `本月已记 ${monthEntries.length} 天 · 最长连续 ${longestThisMonth} 天`;

      clear(statCard);
      statCard.appendChild(h('div', { class: 'stat-row' },
        tile('本月记录', String(monthEntries.length), '天', 'var(--purple-deep)'),
        tile('平均心情', stats.avg !== null ? stats.avg.toFixed(1) : '—', stats.avg !== null ? '/ 5' : '', 'var(--ink)'),
        tile('最长连续', String(longestThisMonth), '天', 'var(--brand)')
      ));
      statCard.appendChild(h('button', {
        class: 'cal-more', type: 'button',
        onclick: () => ctx.navigate('#/timeline'),
      }, h('span', { text: '查看本月日记' }), icon('chevron', 16)));
    }
  }

  return { title: '日历', subtitle: '', mount, ownTopbarStats: true };
}


/** 一组日期里的最长连续天数 */
function longestStreak(dates) {
  const sorted = [...new Set(dates)].sort();
  let best = 0, cur = 0, prev = null;
  for (const d of sorted) {
    cur = prev && diffDays(prev, d) === 1 ? cur + 1 : 1;
    prev = d;
    best = Math.max(best, cur);
  }
  return best;
}

function chevron(dir) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '15'); svg.setAttribute('height', '15');
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = dir === 'left' ? '<path d="M15 19l-7-7 7-7"/>' : '<path d="M9 5l7 7-7 7"/>';
  return svg;
}
