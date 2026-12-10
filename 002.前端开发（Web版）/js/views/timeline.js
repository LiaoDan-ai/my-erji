/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

import { clear, h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { WEEK_HEAD, fmtDate, fmtMonth, fromDateStr } from '../core/util.js';
import { MOOD_SCORES } from '../domain/analytics.js';
import { formatTag } from '../domain/tags.js';
/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */






/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */





/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */




/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */



/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */


/* ============================================================
   views/timeline.js —— 时间轴页
   ============================================================ */

export function TimelineView(ctx) {
  function mount(container) {
    clear(container);
    const list = h('div', { class: 'timeline' });

    const groups = new Map();
    for (const e of ctx.entries) {
      const mk = e.date.slice(0, 7);
      if (!groups.has(mk)) groups.set(mk, []);
      groups.get(mk).push(e);
    }
    const months = [...groups.keys()].sort().reverse();

    if (!months.length) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('note', 20)),
        h('p', { class: 'empty-title', text: '还没有日记' }),
        h('p', { class: 'empty-note', text: '从今天开始也不迟' }),
        h('button', { class: 'btn', type: 'button', text: '写今天的日记', onclick: () => ctx.navigate('#/today') })
      ));
      return;
    }

    for (const mk of months) {
      container.appendChild(h('h2', { class: 'section-title', style: { margin: '20px 0 4px' }, text: fmtMonth(mk) }));
      const listEl = h('div', { class: 'timeline' });
      for (const e of groups.get(mk)) {
        const mood = MOOD_SCORES.find(m => m.score === e.mood?.score);
        const snippet = (e.happy?.[0] || e.unhappy?.[0] || e.reflection || '').slice(0, 42);
        listEl.appendChild(h('button', {
          class: 'tl-item', type: 'button',
          onclick: () => ctx.navigate(`#/entry/${e.id}`),
        },
          h('div', { class: 'tl-date' },
            h('span', { class: 'tl-day mono', text: String(Number(e.date.slice(8))) }),
            h('span', { class: 'tl-dow', text: WEEK_HEAD[(fromDateStr(e.date).getDay() + 6) % 7] })
          ),
          h('div', { class: 'tl-main' },
            h('div', { class: 'tl-title', text: e.title || fmtDate(e.date, 'md') }),
            snippet ? h('div', { class: 'tl-snip', text: snippet }) : null,
            (e.tags?.length || e.improvements?.length)
              ? h('div', { class: 'tl-meta' },
                e.tags?.length ? h('span', { text: e.tags.map(formatTag).join(' ') }) : null,
                e.improvements?.length ? h('span', { class: 'badge', text: `改进 ${e.improvements.length}` }) : null
              )
              : null
          ),
          mood ? h('span', { class: 'tl-mood', text: mood.emoji }) : h('span', { class: 'tl-mood' })
        ));
      }
      container.appendChild(listEl);
    }
  }

  return { title: '时间轴', subtitle: '', mount };
}

