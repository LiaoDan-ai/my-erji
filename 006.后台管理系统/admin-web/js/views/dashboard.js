/* ============================================================
   views/dashboard.js —— 概览仪表盘（M1）

   指标卡 + 用户增长趋势 + 写入趋势 + 库容量 + 系统健康
   ============================================================ */

import { chartCard, lineChart } from '../core/charts.js';
import { clear, h } from '../core/dom.js';
import { stats } from '../api.js';

export function DashboardView(ctx) {
  async function mount(container) {
    clear(container);
    container.appendChild(h('p', { class: 'muted', text: '正在汇总…' }));

    let data, trend, reg, dbs;
    try {
      [data, trend, reg, dbs] = await Promise.all([
        stats.overview(),
        stats.writeTrend(30),
        stats.registrationTrend(30),
        stats.databases(),
      ]);
    } catch (err) {
      clear(container);
      container.appendChild(h('div', { class: 'empty' },
        h('p', { class: 'empty-title', text: '加载失败' }),
        h('p', { class: 'empty-note', text: err.message || '未知错误' })
      ));
      return;
    }

    const c = data.cards;
    clear(container);

    /* —— 指标卡 —— */
    container.appendChild(h('section', { class: 'stat-grid' },
      stat('总用户', c.users, '人'),
      stat('今日新增', c.today_new, '人'),
      stat('7 日新增', c.week_new, '人'),
      stat('7 日活跃', c.week_active, '人'),
      stat('总日记', c.entries, '篇'),
      stat('总字数', fmtNum(c.words), '字'),
      stat('开放改进项', c.improvements, '项'),
      stat('逾期改进项', c.improvements_overdue, '项', c.improvements_overdue > 0 ? 'warn' : ''),
    ));

    /* —— 趋势图 —— */
    const writeBody = h('div');
    const writeCard = chartCard({
      accent: 'improve',
      title: '全站日记写入趋势',
      sub: '近 30 天每天的写入量',
      body: writeBody,
    });
    const writePoints = (trend.series || []).map(p => ({ date: p.date, label: p.date.slice(5), value: p.value }));
    lineChart(writeBody, {
      points: writePoints,
      // y 值域按数据算 —— lineChart 默认是「心情 1–5」的量程，
      // 直接拿来画条数会超出上界，尖峰刺穿图表
      yMin: 0, yMax: niceMax(writePoints.map(p => p.value)), yStep: 1,
      formatValue: v => String(Math.round(v)),
      ariaLabel: '全站日记写入趋势图',
      xLabel: p => p.date.slice(5).replace('-', '/'),
    });
    container.appendChild(writeCard.card);

    const regBody = h('div');
    const regCard = chartCard({
      accent: 'reflect',
      title: '用户注册趋势',
      sub: '近 30 天每天的新增注册',
      body: regBody,
    });
    const regPoints = (reg.series || []).map(p => ({ date: p.date, label: p.date.slice(5), value: p.value }));
    lineChart(regBody, {
      points: regPoints,
      yMin: 0, yMax: niceMax(regPoints.map(p => p.value)), yStep: 1,
      formatValue: v => String(Math.round(v)),
      ariaLabel: '用户注册趋势图',
      xLabel: p => p.date.slice(5).replace('-', '/'),
    });
    container.appendChild(regCard.card);

    /* —— 库容量 + 系统健康 —— */
    const totalMb = (dbs.total_bytes / 1024 / 1024).toFixed(1);
    container.appendChild(h('div', { class: 'two-col' },
      h('section', { class: 'chart-card' },
        h('div', { class: 'chart-head' },
          h('div', {},
            h('div', { class: 'chart-title', text: '数据库容量' }),
            h('div', { class: 'chart-sub', text: `共 ${dbs.databases.length} 个库 · 合计 ${totalMb} MB` })
          )
        ),
        h('div', { class: 'rows' },
          dbs.databases.slice(0, 12).map(d => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title', text: d.schema }),
              h('div', { class: 'row-sub', text: `${d.tables} 张表 · 约 ${d.approx_rows} 行` })
            ),
            h('div', { class: 'row-value', text: fmtBytes(d.size_bytes) })
          ))
        )
      ),
      h('section', { class: 'chart-card' },
        h('div', { class: 'chart-head' },
          h('div', {},
            h('div', { class: 'chart-title', text: '系统健康' }),
            h('div', { class: 'chart-sub', text: '账号与会话状态' })
          )
        ),
        h('div', { class: 'rows' },
          healthRow('活跃会话', c.active_sessions, ''),
          healthRow('被锁定账号', c.locked, c.locked > 0 ? 'warn' : ''),
          healthRow('已禁用账号', c.disabled, c.disabled > 0 ? 'warn' : ''),
          healthRow('登录失败累计', c.failed_logins, c.failed_logins > 0 ? 'warn' : ''),
          healthRow('失效推送订阅', c.dead_pushes, c.dead_pushes > 0 ? 'warn' : ''),
        )
      ),
    ));

    /* —— 全局统计 —— */
    const g = data.global || {};
    container.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '全站汇总' }),
          h('div', { class: 'chart-sub', text: `统计于 ${g.computed_at || '—'}${g.failed_schemas?.length ? ` · ${g.failed_schemas.length} 个库读取失败` : ''}` })
        )
      ),
      h('div', { class: 'stat-row' },
        tile('有记录的用户', g.active_users ?? 0, '/ ' + (g.users ?? 0)),
        tile('平均心情', g.avg_mood ?? '—', '/ 5'),
        tile('最长连续', g.max_streak ?? 0, '天'),
        tile('人均连续', g.avg_streak ?? 0, '天'),
      )
    ));
  }

  return { title: '概览', mount };
}

/* —— 小工具 —— */

/** 把 y 上界取整成好看的刻度（1/2/5 × 10^n） */
function niceMax(values) {
  const max = Math.max(1, ...values.map(v => Number(v) || 0));
  const mag = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 5, 10]) {
    if (max <= m * mag) return Math.max(1, m * mag);
  }
  return 10 * mag;
}

function stat(label, value, unit, tone = '') {
  return h('div', { class: `stat-card${tone ? ' is-' + tone : ''}` },
    h('div', { class: 'stat-label', text: label }),
    h('div', { class: 'stat-value' },
      h('span', { text: String(value ?? '—') }),
      unit ? h('span', { class: 'stat-unit', text: unit }) : null
    )
  );
}

function tile(label, value, unit) {
  return h('div', { class: 'tile' },
    h('div', { class: 'tile-label', text: label }),
    h('div', { class: 'tile-value' },
      h('span', { text: String(value) }),
      unit ? h('span', { class: 'tile-unit', text: unit }) : null
    )
  );
}

function healthRow(label, value, tone) {
  return h('div', { class: 'row' },
    h('div', { class: 'row-main' }, h('div', { class: 'row-title', text: label })),
    h('div', { class: `row-value${tone ? ' is-' + tone : ''}`, text: String(value ?? 0) })
  );
}

function fmtNum(n) {
  const v = Number(n || 0);
  if (v >= 10000) return (v / 10000).toFixed(1) + ' 万';
  return v.toLocaleString('zh-CN');
}

function fmtBytes(b) {
  const v = Number(b || 0);
  if (v >= 1024 * 1024 * 1024) return (v / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  if (v >= 1024 * 1024) return (v / 1024 / 1024).toFixed(1) + ' MB';
  if (v >= 1024) return (v / 1024).toFixed(1) + ' KB';
  return v + ' B';
}
