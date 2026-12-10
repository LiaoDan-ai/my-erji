/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

import { segmentedBar } from '../core/charts.js';
import { clear, h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { putEntry } from '../core/store.js';
import { WEEKDAY_CN, addDays, fmtDate, fromDateStr, startOfWeek, todayStr } from '../core/util.js';
import { MOOD_SCORES, weekReport, weeksWithEntries } from '../domain/analytics.js';
import { MOOD_VAR, STATUS_LABEL, arrow, tile } from './_shared.js';
/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

/* ============================================================
   views/report.js —— 周报页
   ============================================================ */






/* ============================================================
   views/report.js —— 周报页
   ============================================================ */





/* ============================================================
   views/report.js —— 周报页
   ============================================================ */




/* ============================================================
   views/report.js —— 周报页
   ============================================================ */



/* ============================================================
   views/report.js —— 周报页
   ============================================================ */


/* ============================================================
   views/report.js —— 周报页
   ============================================================ */

export function ReportView(ctx) {
  let weekStart = ctx.getParam('week') || startOfWeek(todayStr());

  function mount(container) {
    clear(container);
    const rep = weekReport(ctx.entries, weekStart);
    const weeks = weeksWithEntries(ctx.entries);

    const nav = h('div', { class: 'report-nav' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': '上一周', onclick: () => { weekStart = addDays(weekStart, -7); mount(container); } }, arrow('left')),
      h('span', { class: 'report-range mono', text: `${rep.weekStart} – ${rep.weekEnd}` }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': '下一周', onclick: () => { weekStart = addDays(weekStart, 7); mount(container); } }, arrow('right'))
    );
    container.appendChild(nav);

    if (weeks.length > 1) {
      const sel = h('select', { class: 'select select-sm', 'aria-label': '选择周次' },
        weeks.map(w => h('option', { value: w, text: `${w} 那周` })));
      sel.value = weekStart;
      sel.addEventListener('change', e => { weekStart = e.target.value; mount(container); });
      container.appendChild(h('div', { class: 'report-picker' }, sel));
    }

    if (!rep.list.length) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('note', 22)),
        h('p', { class: 'empty-title', text: '这一周没有记录' }),
        h('p', { class: 'empty-note', text: '空白的一周不代表失败，只是还没开始' })
      ));
      return;
    }

    container.appendChild(h('div', { class: 'stat-row' },
      tile('记录', String(rep.days), '/7 天'),
      tile('心情均值', rep.avgMood !== null ? rep.avgMood.toFixed(1) : '—', '/ 5'),
      tile('开心', String(rep.happyTotal), '件'),
      tile('改进完成', `${rep.doneCount}`, `/${rep.improvements.length}`)
    ));

    const s = rep.stats;
    const distBody = h('div', { class: 'chart-body-inner' });
    const card = h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' }, h('div', {}, h('div', { class: 'chart-title', text: '这一周的心情' }))),
      distBody
    );
    container.appendChild(card);
    segmentedBar(distBody, {
      segments: MOOD_SCORES.map(m => ({ label: `${m.emoji} ${m.label}`, value: s.dist[m.score], color: MOOD_VAR[m.score] })),
    });

    if (rep.happy.length) {
      container.appendChild(summaryBlock('⭐ 这一周的开心事', rep.happy, rep.happyTotal, '开心事'));
    }
    if (rep.gains.length) {
      container.appendChild(summaryBlock('🌱 这一周的收获', rep.gains, rep.gainsTotal, '收获'));
    }
    if (rep.improvements.length) {
      const block = h('section', { class: 'report-block' }, h('h2', { class: 'entry-block-title', text: '🎯 改进进展' }));
      rep.improvements.forEach(i => {
        block.appendChild(h('div', { class: 'report-imp' },
          h('span', { class: `imp-dot is-${i.status}` }),
          h('span', { class: 'report-imp-text', text: i.content }),
          h('span', { class: 'report-imp-status', text: STATUS_LABEL[i.status] })
        ));
      });
      container.appendChild(block);
    }

    container.appendChild(h('h2', { class: 'section-title', style: { margin: '28px 0 8px' }, text: '这一周的日记' }));
    const list = h('div', { class: 'timeline' });
    rep.list.slice().reverse().forEach(e => {
      const mood = MOOD_SCORES.find(m => m.score === e.mood?.score);
      list.appendChild(h('button', {
        class: 'tl-item', type: 'button',
        onclick: () => ctx.navigate(`#/entry/${e.id}`),
      },
        h('div', { class: 'tl-date' },
          h('span', { class: 'tl-day mono', text: String(Number(e.date.slice(8))) }),
          h('span', { class: 'tl-dow', text: WEEKDAY_CN[fromDateStr(e.date).getDay()] })
        ),
        h('div', { class: 'tl-main' },
          h('div', { class: 'tl-title', text: e.title || fmtDate(e.date, 'md') }),
          h('div', { class: 'tl-snip', text: (e.happy?.[0] || e.unhappy?.[0] || e.reflection || '').slice(0, 44) })
        ),
        mood ? h('span', { class: 'tl-mood', text: mood.emoji }) : h('span', { class: 'tl-mood' })
      ));
    });
    container.appendChild(list);
  }

  function summaryBlock(title, items, total, kind) {
    const block = h('section', { class: 'report-block' },
      h('h2', { class: 'entry-block-title', text: `${title}（共 ${total}）` })
    );
    items.forEach(it => {
      const star = h('button', {
        class: `star-btn${it.entry?.starred ? ' is-on' : ''}`, type: 'button',
        'aria-label': '在周报里置顶',
        onclick: async () => {
          it.entry.starred = !it.entry.starred;
          await putEntry(it.entry);
          star.classList.toggle('is-on');
        },
      }, '★');
      block.appendChild(h('div', { class: 'report-item' },
        h('span', { class: 'report-item-text', text: it.text }),
        h('button', {
          class: 'report-item-date', type: 'button', text: it.date.slice(5).replace('-', '/'),
          onclick: () => ctx.navigate(`#/entry/${it.entry.id}`),
        }),
        star
      ));
    });
    return block;
  }

  return { title: '周报', subtitle: '', mount };
}

