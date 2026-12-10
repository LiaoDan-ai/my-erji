/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

import { chartCard, dataTable, lineChart, rankedBars, segmentedBar } from '../core/charts.js';
import { clear, h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { addDays, startOfWeek, todayStr } from '../core/util.js';
import { MOOD_SCORES, RANGE_PRESETS, achievements, allImprovements, computeStreak, moodSeries, moodStats, tagFreq, weekReport, weeksWithEntries } from '../domain/analytics.js';
import { tile } from './_shared.js';
/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */





/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */




/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */



/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */


/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* ============================================================
   views/insights.js —— 回顾（趋势 / 概览 / 入口）
   结构对齐 UI 美术稿：粒度切换在顶栏右侧，统计在图下方
   ============================================================ */

/* 心情分布用的暖色阶（设计稿语言：暖=好，冷=低落） */
const MOOD_BAR = {
  5: '#B25E05', 4: '#DE9C3C', 3: '#9AA3B0', 2: '#6FA6DF', 1: '#24569E',
};

export function InsightsView(ctx) {
  let rangeId = 'd30';
  let gran = 'day';

  function mount(container) {
    clear(container);
    clear(ctx.topbarRight);

    /* —— 顶栏右侧：粒度分段控件 —— */
    const seg = h('div', { class: 'segmented' });
    [['day', '按日'], ['week', '按周'], ['month', '按月']].forEach(([id, label]) => {
      seg.appendChild(h('button', {
        class: `chip-btn${gran === id ? ' is-on' : ''}`, type: 'button',
        onclick: () => { gran = id; [...seg.children].forEach((b, i) => b.classList.toggle('is-on', ['day', 'week', 'month'][i] === gran)); paint(); },
      }, label));
    });
    ctx.topbarRight?.appendChild(seg);

    const chartHost = h('div');
    container.appendChild(chartHost);

    /* —— 概览与入口 —— */
    const lower = h('div');
    container.appendChild(lower);

    paint();

    function paint() {
      clear(chartHost);
      clear(lower);

      const preset = RANGE_PRESETS.find(p => p.id === rangeId);
      const from = preset.from(), to = preset.to();
      const slice = ctx.entries.filter(e => e.date >= from && e.date <= to);

      /* 1. 心情趋势 */
      const points = moodSeries(slice, from, to, gran);
      const s = moodStats(slice);
      const valid = points.filter(p => p.value !== null);
      const avg = valid.length ? valid.reduce((a, p) => a + p.value, 0) / valid.length : null;
      const max = valid.length ? Math.max(...valid.map(p => p.value)) : null;
      const min = valid.length ? Math.min(...valid.map(p => p.value)) : null;

      const rangeSel = h('select', { class: 'select select-sm', 'aria-label': '时间范围' },
        RANGE_PRESETS.map(p => h('option', { value: p.id, text: p.label }))
      );
      rangeSel.value = rangeId;
      rangeSel.addEventListener('change', () => { rangeId = rangeSel.value; paint(); });

      const trendBody = h('div');
      const trend = chartCard({
        accent: 'improve',
        title: '心情趋势',
        note: rangeSel,
        body: trendBody,
        table: () => dataTable(
          [{ key: 'date', label: '日期' }, { key: 'mood', label: '心情', num: true }, { key: 'title', label: '标题' }],
          points.filter(p => p.value !== null).map(p => ({
            date: p.date, mood: Number(p.value.toFixed(1)), title: p.entry?.title || '—',
          }))
        ),
      });
      chartHost.appendChild(trend.card);
      lineChart(trendBody, {
        points,
        onPointClick: e => ctx.navigate(`#/entry/${e.id}`),
        ariaLabel: '心情趋势折线图',
        xLabel: p => (gran === 'day' ? String(p.date).slice(8) : p.label),
      });
      trend.card.appendChild(h('p', {
        class: 'chart-stat',
        text: avg !== null
          ? `均值 ${avg.toFixed(1)} · 最高 ${max} · 最低 ${min} · 已记录 ${valid.length} 天`
          : '这段时间还没有记录',
      }));

      /* 2. 心情分布 */
      const distBody = h('div');
      const dist = chartCard({
        accent: 'mood',
        title: '心情分布',
        sub: `${s.count} 天有心情记录`,
        body: distBody,
        table: () => dataTable(
          [{ key: 'label', label: '心情' }, { key: 'count', label: '天数', num: true }, { key: 'pct', label: '占比', num: true }],
          MOOD_SCORES.map(m => ({
            label: `${m.emoji} ${m.label}`,
            count: s.dist[m.score],
            pct: s.count ? Math.round((s.dist[m.score] / s.count) * 100) + '%' : '—',
          }))
        ),
      });
      chartHost.appendChild(dist.card);
      segmentedBar(distBody, {
        segments: MOOD_SCORES.map(m => ({ label: `${m.emoji} ${m.label}`, value: s.dist[m.score], color: MOOD_BAR[m.score] })),
      });

      /* 3. 本周概览 */
      const week = weekReport(ctx.entries, startOfWeek(todayStr()));
      const imps = allImprovements(ctx.entries);
      const doing = imps.filter(i => i.status === 'doing').length;
      lower.appendChild(h('section', { class: 'chart-card' },
        h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '本周概览' })),
        h('div', { class: 'stat-row' },
          tile('记录天数', `${week.days}`, '/7', 'var(--ink)'),
          tile('心情均值', week.avgMood !== null ? week.avgMood.toFixed(1) : '—', '', 'var(--purple-deep)'),
          tile('开心的事', String(week.happyTotal), '件', 'var(--amber)'),
          tile('改进进行中', String(doing), '项', 'var(--green)')
        )
      ));

      /* 4. 入口列表 */
      const weeks = weeksWithEntries(ctx.entries);
      const tf = tagFreq(ctx.entries);
      const streak = computeStreak(ctx.entries);
      const ach = achievements(ctx.entries, streak);
      const gotAch = ach.filter(a => a.got).length;
      const rows = h('div', { class: 'rows' });
      const addRow = (title, value, onClick) => {
        rows.appendChild(h('button', { class: 'row', type: 'button', onclick: onClick },
          h('div', { class: 'row-main' }, h('div', { class: 'row-title', text: title })),
          h('div', { class: 'row-value', text: value }),
          icon('chevron', 16, 'row-chev')
        ));
      };
      if (weeks.length) {
        addRow('本周周报', `${weeks[0].slice(5).replace('-', '/')} - ${addDays(weeks[0], 6).slice(5).replace('-', '/')}`, () => ctx.navigate(`#/report/${weeks[0]}`));
      }
      addRow('改进看板', `${imps.filter(i => i.status !== 'done').length} 项待跟进`, () => ctx.navigate('#/improvements'));
      addRow('标签词频', tf.length ? `${tf[0].label} ${tf[0].value} 次` : '还没有标签', () => ctx.navigate('#/tags'));
      addRow('成就与连续记录', `连续 ${streak.current} 天`, () => ctx.navigate('#/achievements'));
      lower.appendChild(h('section', { class: 'report-card' }, rows));

      /* 5. 标签排行 */
      if (tf.length) {
        const tagBody = h('div');
        const tagCard = chartCard({
          accent: 'reflect',
          title: '标签词频',
          sub: '这段时间你把注意力放在了什么上',
          body: tagBody,
          table: () => dataTable(
            [{ key: 'label', label: '标签' }, { key: 'value', label: '次数', num: true }],
            tagFreq(slice)
          ),
        });
        lower.appendChild(tagCard.card);
        rankedBars(tagBody, { items: tf.slice(0, 8), unit: '次', emptyText: '这段时间还没有加标签' });
      }
    }
  }

  return { title: '回顾', subtitle: '', mount };
}

