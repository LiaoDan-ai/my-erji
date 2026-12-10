/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

import { clear, h } from '../core/dom.js';
import { iconFilled } from '../core/icons.js';
import { achievements, computeStreak } from '../domain/analytics.js';
/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */






/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */





/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */




/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */



/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */


/* ============================================================
   views/achievements.js —— 成就页
   ============================================================ */

export function AchievementsView(ctx) {
  function mount(container) {
    clear(container);
    const streak = computeStreak(ctx.entries);
    const list = achievements(ctx.entries, streak);
    const got = list.filter(a => a.got).length;
    const total = ctx.entries.length;

    /* —— 顶部概览 —— */
    container.appendChild(h('section', { class: 'ach-hero' },
      h('div', { class: 'ach-hero-top' },
        iconFilled('medal', 32, 'ach-hero-medal'),
        h('div', { class: 'ach-hero-num', text: String(streak.current) }),
        h('div', { class: 'ach-hero-label', text: '天连续记录' })
      ),
      h('div', { class: 'ach-hero-stats' },
        heroStat('最长连续', streak.longest + ' 天'),
        heroStat('本月记录', streak.thisMonth + ' 天'),
        heroStat('累计记录', total + ' 篇'),
        heroStat('已获得徽章', got + ' / ' + list.length)
      )
    ));

    /* —— 里程碑徽章 —— */
    container.appendChild(h('h2', { class: 'section-title', style: { margin: '22px 0 10px' }, text: '里程碑徽章' }));

    const grid = h('div', { class: 'ach-grid' });
    list.forEach(a => {
      const pct = Math.max(0, Math.min(100, Math.round((a.progress / a.target) * 100)));
      grid.appendChild(h('div', { class: `ach${a.got ? ' is-got' : ''}` },
        h('div', { class: 'ach-mark' }, iconFilled('medal', 40)),
        h('div', { class: 'ach-name', text: a.name }),
        h('div', { class: 'ach-desc', text: a.desc }),
        h('div', { class: 'ach-track' }, h('div', { class: 'ach-fill', style: { width: pct + '%' } })),
        h('div', { class: 'ach-progress mono', text: a.got ? '已获得' : `进度 ${a.progress} / ${a.target} ${a.unit}` })
      ));
    });
    container.appendChild(grid);
  }
  return { title: '成就', subtitle: '', mount };
}

function heroStat(label, value) {
  return h('div', { class: 'ach-hero-stat' },
    h('div', { class: 'ach-hero-stat-label', text: label }),
    h('div', { class: 'ach-hero-stat-value', text: value })
  );
}

