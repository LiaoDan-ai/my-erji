/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

import { clear, h } from './dom.js';
/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */





/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */




/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */



/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */


/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

/* ============================================================
   charts.js —— 图表层
   规则（dataviz）：
   · 颜色最后决定，先定形式
   · 单序列不用图例（标题即说明），双序列以上必须有图例
   · 细笔画：线 2px、点 r≥4 且带 2px 同色底描边、网格 1px 实线
   · 文字一律用文本色，不穿数据色
   · 每张图都有表格视图孪生
   ============================================================ */

const NS = 'http://www.w3.org/2000/svg';

function s(tag, attrs = {}, styles = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const [k, v] of Object.entries(styles)) el.style.setProperty(k, v);
  return el;
}

/* ============================================================
   折线图 —— 心情趋势（单序列，位置即数值，颜色不重复编码）
   ============================================================ */
export function lineChart(host, opts) {
  const {
    points = [],
    yMin = 1, yMax = 5, yStep = 1,
    onPointClick,
    ariaLabel = '心情趋势图',
    emptyText = '这段时间还没有记录',
    formatValue = v => (Number.isInteger(v) ? v : v.toFixed(1)),
    xLabel = p => p.label || String(p.date).slice(5).replace('-', '/'),
  } = opts;

  clear(host);
  const valid = points.filter(p => p.value !== null && p.value !== undefined);
  if (!valid.length) {
    host.appendChild(h('div', { class: 'chart-empty', text: emptyText }));
    return { destroy() {} };
  }

  const tip = h('div', { class: 'viz-tip' });
  host.appendChild(tip);

  let svg = null;
  let cursor = -1;

  function render() {
    const width = Math.max(240, Math.floor(host.clientWidth || 320));
    const height = 210;
    const pad = { l: 12, r: 12, t: 20, b: 28 };
    const plotW = width - pad.l - pad.r;
    const plotH = height - pad.t - pad.b;

    const x = i => pad.l + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
    const y = v => pad.t + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

    svg = s('svg', { class: 'viz', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': ariaLabel, tabindex: '0' });

    // 网格（1px 实线，recessive）
    const gridG = s('g');
    for (let v = yMin; v <= yMax; v += yStep) {
      gridG.appendChild(s('line', { class: 'grid-line', x1: pad.l, x2: width - pad.r, y1: y(v), y2: y(v) }));
    }
    svg.appendChild(gridG);

    // 基线
    svg.appendChild(s('line', { class: 'axis-line', x1: pad.l, x2: width - pad.r, y1: pad.t + plotH, y2: pad.t + plotH }));

    // X 轴刻度（按可用宽度抽稀，避免标签相撞）
    const maxLabels = Math.max(2, Math.floor(plotW / 46));
    const stepX = Math.max(1, Math.ceil(points.length / maxLabels));
    points.forEach((p, i) => {
      if (i % stepX !== 0 && i !== points.length - 1) return;
      const t = s('text', { class: 'axis-label', x: x(i), y: height - 8, 'text-anchor': 'middle' });
      t.textContent = xLabel(p);
      svg.appendChild(t);
    });

    // 折线（缺失日断开，不插值）
    let d = '';
    let started = false;
    points.forEach((p, i) => {
      if (p.value === null || p.value === undefined) { started = false; return; }
      d += `${started ? 'L' : 'M'}${x(i).toFixed(2)},${y(p.value).toFixed(2)}`;
      started = true;
    });
    svg.appendChild(s('path', { d, fill: 'none', stroke: 'var(--chart)', 'stroke-width': '2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));

    // 数据点：r≥4，2px 同色底描边（与背景同色的环，避免叠压看不清）
    points.forEach((p, i) => {
      if (p.value === null || p.value === undefined) return;
      const c = s('circle', { cx: x(i), cy: y(p.value), r: 4.5, class: 'dot-ring' });
      c.dataset.idx = i;
      svg.appendChild(c);
    });

    // 直接标注：只标端点与极值，其余交给坐标轴与悬浮提示
    const lastIdx = [...points.keys()].reverse().find(i => points[i].value !== null);
    let maxIdx = -1, maxVal = -Infinity;
    points.forEach((p, i) => { if (p.value !== null && p.value > maxVal) { maxVal = p.value; maxIdx = i; } });
    const labelled = new Set();
    const addLabel = (idx, text, dy) => {
      if (idx < 0 || labelled.has(idx)) return;
      const p = points[idx];
      if (p.value === null) return;
      // 标签永远在画布内：不越上边，也不越右边
      const nearRight = x(idx) > width - pad.r - 14;
      const t = s('text', {
        class: 'axis-label',
        x: nearRight ? x(idx) - 4 : x(idx),
        y: Math.max(y(p.value) + dy, 12),
        'text-anchor': nearRight ? 'end' : 'middle',
      });
      t.setAttribute('style', 'font-weight:620;fill:var(--ink);');
      t.textContent = text;
      svg.appendChild(t);
      labelled.add(idx);
    };
    if (maxIdx >= 0 && maxIdx !== lastIdx) addLabel(maxIdx, formatValue(maxVal), -11);
    if (lastIdx >= 0) addLabel(lastIdx, formatValue(points[lastIdx].value), -11);

    // 十字准星
    const cross = s('line', { class: 'axis-line', y1: pad.t, y2: pad.t + plotH, opacity: '0' });
    svg.appendChild(cross);
    const focus = s('circle', { r: 5.5, class: 'dot-ring', opacity: '0' });
    svg.appendChild(focus);

    function nearest(clientX) {
      const rect = svg.getBoundingClientRect();
      const px = clientX - rect.left;
      let best = -1, bestD = Infinity;
      points.forEach((p, i) => {
        if (p.value === null) return;
        const d = Math.abs(x(i) - px);
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    }

    function showAt(i) {
      const p = points[i];
      if (!p || p.value === null) return;
      cursor = i;
      cross.setAttribute('x1', x(i));
      cross.setAttribute('x2', x(i));
      cross.setAttribute('opacity', '1');
      focus.setAttribute('cx', x(i));
      focus.setAttribute('cy', y(p.value));
      focus.setAttribute('opacity', '1');
      const title = p.entry?.title || String(p.date);
      tip.innerHTML = '';
      tip.appendChild(h('div', {}, h('b', { text: formatValue(p.value) })));
      tip.appendChild(h('div', { text: title }));
      if (p.count !== undefined) tip.appendChild(h('div', { text: `${p.count} 天有记录` }));
      tip.classList.add('is-on');
      const hostRect = host.getBoundingClientRect();
      const svgRect = svg.getBoundingClientRect();
      const px = svgRect.left - hostRect.left + x(i);
      const py = svgRect.top - hostRect.top + y(p.value);
      tip.style.left = Math.min(Math.max(px - 60, 0), host.clientWidth - tip.offsetWidth - 4) + 'px';
      tip.style.top = Math.max(py - tip.offsetHeight - 12, 0) + 'px';
    }

    function hide() {
      cross.setAttribute('opacity', '0');
      focus.setAttribute('opacity', '0');
      tip.classList.remove('is-on');
    }

    svg.addEventListener('pointermove', e => {
      const i = nearest(e.clientX);
      if (i >= 0) showAt(i);
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('click', e => {
      const i = nearest(e.clientX);
      if (i >= 0 && points[i].entry) onPointClick?.(points[i].entry);
    });
    svg.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const idxs = points.map((p, i) => (p.value !== null ? i : -1)).filter(i => i >= 0);
      if (!idxs.length) return;
      let pos = idxs.indexOf(cursor);
      pos = e.key === 'ArrowRight' ? Math.min(pos + 1, idxs.length - 1) : Math.max(pos - 1, 0);
      if (pos < 0) pos = 0;
      showAt(idxs[pos]);
    });
    svg.addEventListener('blur', hide);

    clear(host);
    host.appendChild(tip);
    host.appendChild(svg);
  }

  render();
  const ro = new ResizeObserver(() => render());
  ro.observe(host);
  return { destroy() { ro.disconnect(); } };
}

/* ============================================================
   分段条 —— 一个整体的构成（周心情分布）
   ============================================================ */
export function segmentedBar(host, { segments = [], total = null, legendTitle = null }) {
  clear(host);
  const sum = total ?? segments.reduce((a, s) => a + (s.value || 0), 0);
  if (!sum) {
    host.appendChild(h('div', { class: 'chart-empty', text: '这段时间还没有心情记录' }));
    return;
  }
  const bar = h('div', { class: 'segbar', role: 'img', 'aria-label': segments.map(s => `${s.label} ${s.value}`).join('，') });
  segments.forEach(seg => {
    if (!seg.value) return;
    const el = h('div', {
      class: 'segbar-seg',
      style: { flex: `${seg.value} 1 0`, background: seg.color },
      title: `${seg.label} ${seg.value} 天`,
    });
    bar.appendChild(el);
  });
  host.appendChild(bar);

  const legend = h('div', { class: 'seg-legend' });
  segments.forEach(seg => {
    legend.appendChild(h('div', { class: 'seg-legend-item' },
      h('span', { class: 'seg-swatch', style: { background: seg.color } }),
      h('span', { text: seg.label }),
      h('b', { text: String(seg.value) })
    ));
  });
  host.appendChild(legend);
  if (legendTitle) host.appendChild(h('p', { class: 'chart-sub', style: { marginTop: '10px' }, text: legendTitle }));
}

/* ============================================================
   排行条 —— 单一色相，长度即数值
   ============================================================ */
export function rankedBars(host, { items = [], color = 'var(--chart)', unit = '次', emptyText = '还没有数据' }) {
  clear(host);
  if (!items.length) {
    host.appendChild(h('div', { class: 'chart-empty', text: emptyText }));
    return;
  }
  const max = Math.max(...items.map(i => i.value));
  const list = h('div', { class: 'rank-list' });
  items.forEach(it => {
    const pct = max ? (it.value / max) * 100 : 0;
    list.appendChild(h('div', { class: 'rank-row' },
      h('span', { class: 'rank-label', text: it.label }),
      h('span', { class: 'rank-value', text: `${it.value} ${unit}` }),
      h('div', { class: 'rank-track' },
        h('div', { class: 'rank-fill', style: { width: pct + '%', background: color } })
      )
    ));
  });
  host.appendChild(list);
}

/* ============================================================
   表格视图 —— 每张图的无障碍孪生
   ============================================================ */
export function dataTable(columns, rows) {
  const table = h('table', { class: 'data-table' },
    h('thead', {}, h('tr', {}, columns.map(c =>
      h('th', { class: c.num ? 'num' : '', scope: 'col', text: c.label })
    ))),
    h('tbody', {}, rows.map(r =>
      h('tr', {}, columns.map(c =>
        h('td', { class: c.num ? 'num' : '', text: r[c.key] ?? '—' })
      ))
    ))
  );
  return table;
}

/* ============================================================
   图表卡片外壳：标题 + 工具（表格切换）+ 内容
   ============================================================ */
export function chartCard({ title, sub, tools = [], body, table, accent, note }) {
  const card = h('section', { class: 'chart-card', dataset: accent ? { accent } : undefined });
  const bodyEl = h('div', { class: 'chart-body' }, body);
  const head = h('div', { class: 'chart-head' },
    h('div', {},
      h('div', { class: 'chart-title', text: title }),
      sub ? h('div', { class: 'chart-sub', text: sub }) : null
    ),
    note ? h('div', { class: 'chart-note' }, note) : null
  );

  const allTools = [...tools];
  let tableEl = null;
  if (table) {
    tableEl = h('div', { class: 'chart-body', hidden: true }, table());
    const toggle = h('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: '表格', 'aria-pressed': 'false' });
    toggle.addEventListener('click', () => {
      const showTable = tableEl.hidden;
      tableEl.hidden = !showTable;
      bodyEl.hidden = showTable;
      toggle.textContent = showTable ? '图表' : '表格';
      toggle.setAttribute('aria-pressed', String(showTable));
    });
    allTools.push(toggle);
  }
  if (allTools.length) head.appendChild(h('div', { class: 'chart-tools' }, allTools));

  card.appendChild(head);
  card.appendChild(bodyEl);
  if (tableEl) card.appendChild(tableEl);
  return { card, bodyEl };
}
