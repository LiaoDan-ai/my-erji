/* ============================================================
   views/analytics.js —— 统计分析（M4）

   全部是聚合数据，不碰用户日记内容。
   ============================================================ */

import { chartCard, rankedBars, segmentedBar } from '../core/charts.js';
import { clear, h } from '../core/dom.js';
import { stats } from '../api.js';

const MOOD_BAR = { 5: '#B25E05', 4: '#DE9C3C', 3: '#9AA3B0', 2: '#6FA6DF', 1: '#24569E' };
const MOOD_LABEL = { 5: '很好', 4: '不错', 3: '一般', 2: '低落', 1: '很差' };

export function AnalyticsView(ctx) {
  async function mount(container) {
    clear(container);
    container.appendChild(h('p', { class: 'muted', text: '正在聚合…' }));

    let d;
    try {
      d = await stats.analytics();
    } catch (err) {
      clear(container);
      container.appendChild(h('div', { class: 'empty' },
        h('p', { class: 'empty-title', text: '加载失败' }),
        h('p', { class: 'empty-note', text: err.message || '未知错误' })
      ));
      return;
    }

    clear(container);

    /* —— 标签词频 —— */
    const tagBody = h('div');
    const tagCard = chartCard({
      accent: 'reflect',
      title: '全站标签词频',
      sub: '所有用户用过的标签 TOP 20',
      body: tagBody,
    });
    rankedBars(tagBody, {
      items: (d.tag_freq || []).map(t => ({ label: (t.emoji || '') + t.name, value: t.value })),
      unit: '次',
      emptyText: '还没有标签数据',
    });
    container.appendChild(tagCard.card);

    /* —— 心情分布 —— */
    const moodBody = h('div');
    const moodCard = chartCard({
      accent: 'mood',
      title: '全站心情分布',
      sub: d.avg_mood != null ? `用户平均心情 ${d.avg_mood} / 5` : '',
      body: moodBody,
    });
    segmentedBar(moodBody, {
      segments: (d.mood_dist || []).map(m => ({
        label: MOOD_LABEL[m.score] || String(m.score),
        value: m.count,
        color: MOOD_BAR[m.score] || 'var(--slate)',
      })),
    });
    container.appendChild(moodCard.card);

    /* —— 改进项健康度 —— */
    const imp = d.improvements || {};
    container.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '改进项健康度' }),
          h('div', { class: 'chart-sub', text: '全站改进闭环情况' })
        )
      ),
      h('div', { class: 'stat-row' },
        tile('总改进项', imp.total ?? 0, '项'),
        tile('已完成', imp.done ?? 0, '项'),
        tile('逾期', imp.overdue ?? 0, '项', imp.overdue > 0 ? 'warn' : ''),
        tile('关闭率', imp.closure_rate ?? 0, '%'),
      )
    ));

    /* —— 活跃分层 —— */
    const bucketBody = h('div');
    const bucketCard = chartCard({
      accent: 'improve',
      title: '用户活跃分层',
      sub: '按日记篇数分布',
      body: bucketBody,
    });
    rankedBars(bucketBody, {
      items: (d.activity_buckets || []).map(b => ({ label: b.label, value: b.count })),
      unit: '人',
      color: 'var(--pine)',
      emptyText: '还没有用户',
    });
    container.appendChild(bucketCard.card);

    /* —— 连续记录分布 —— */
    const streakBody = h('div');
    const streakCard = chartCard({
      accent: 'gain',
      title: '连续记录天数分布',
      sub: '按用户当前连续天数分桶',
      body: streakBody,
    });
    rankedBars(streakBody, {
      items: (d.streak_hist || []).map(s => ({ label: s.label + ' 天', value: s.count })),
      unit: '人',
      color: 'var(--purple)',
      emptyText: '还没有数据',
    });
    container.appendChild(streakCard.card);

    if (d.failed_schemas?.length) {
      container.appendChild(h('p', { class: 'muted', text: `注意：${d.failed_schemas.length} 个用户库读取失败，统计可能不完整。` }));
    }
  }

  return { title: '统计', mount };
}

function tile(label, value, unit, tone = '') {
  return h('div', { class: 'tile' },
    h('div', { class: 'tile-label', text: label }),
    h('div', { class: 'tile-value' },
      h('span', { text: String(value) }),
      unit ? h('span', { class: 'tile-unit', text: unit }) : null
    )
  );
}
