/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

import { clear, h, toast } from '../core/dom.js';
import { getEntry, putEntry } from '../core/store.js';
import { todayStr } from '../core/util.js';
import { allImprovements, overdueItems } from '../domain/analytics.js';
/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */






/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */





/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */




/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */



/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */


/* ============================================================
   views/improvements.js —— 改进看板
   ============================================================ */

export function ImprovementsView(ctx) {
  let sortBy = 'due';       // due | created | status
  let onlyOverdue = false;

  function mount(container) {
    clear(container);
    clear(ctx.topbarRight);   // 重绘前清掉旧的排序/统计控件，避免越堆越多
    const all = allImprovements(ctx.entries);
    const overdue = overdueItems(all);
    const done = all.filter(i => i.status === 'done');
    const rate = all.length ? Math.round((done.length / all.length) * 100) : 0;
    const since30 = Date.now() - 30 * 86400000;
    const recentDone = done.filter(i => i.doneDate && new Date(i.doneDate).getTime() >= since30).length;

    /* —— 顶栏右侧：排序 + 闭环率 —— */
    const sortSel = h('select', {
      class: 'select select-sm', 'aria-label': '排序',
      onchange: e => { sortBy = e.target.value; mount(container); },
    },
      h('option', { value: 'due', text: '按截止日期' }),
      h('option', { value: 'created', text: '按创建时间' }),
      h('option', { value: 'status', text: '按状态' })
    );
    sortSel.value = sortBy;
    ctx.topbarRight?.appendChild(sortSel);
    ctx.topbarRight?.appendChild(h('div', { class: 'streak-pill', title: '改进闭环率' },
      h('span', { text: `闭环率 ${rate}%` }),
      h('span', { text: `· 近 30 天完成 ${recentDone} 项` })
    ));

    /* —— 逾期提醒 —— */
    if (overdue.length) {
      container.appendChild(h('div', { class: 'overdue-banner' },
        h('i', { class: 'overdue-dot' }),
        h('span', { class: 'overdue-text', text: `${overdue.length} 项改进已逾期，建议今天处理` }),
        h('button', {
          class: 'banner-link', type: 'button', text: onlyOverdue ? '看全部 ›' : '只看逾期 ›',
          onclick: () => { onlyOverdue = !onlyOverdue; mount(container); },
        })
      ));
    }

    /* —— 三列看板 —— */
    const visible = (i) => !onlyOverdue || (i.status !== 'done' && i.dueDate && i.dueDate < todayStr());
    const groups = [
      { key: 'todo', title: '待改进', items: all.filter(i => i.status === 'todo') },
      { key: 'doing', title: '进行中', items: all.filter(i => i.status === 'doing') },
      { key: 'done', title: '已改进', items: all.filter(i => i.status === 'done'), collapsible: true },
    ].map(g => ({ ...g, items: g.items.filter(visible).sort(sorter) }));

    const cols = h('div', { class: 'board' });
    groups.forEach(g => {
      const itemsHost = h('div', { class: 'board-items' });
      const col = h('div', { class: `board-col col-${g.key}` },
        h('div', { class: 'board-col-head' },
          h('span', { class: 'board-col-title', text: g.title }),
          h('span', { class: 'board-title-right' },
            h('span', { class: 'board-count', text: String(g.items.length) }),
            g.collapsible ? h('button', {
              class: 'board-toggle', type: 'button', 'aria-expanded': 'true', text: '收起',
              onclick: e => {
                const collapsed = itemsHost.classList.toggle('is-collapsed');
                e.target.textContent = collapsed ? '展开' : '收起';
                e.target.setAttribute('aria-expanded', String(!collapsed));
              },
            }) : null
          )
        ),
        itemsHost
      );
      if (!g.items.length) {
        itemsHost.appendChild(h('p', { class: 'board-empty', text: g.key === 'done' ? '还没有完成的改进' : '这里是空的' }));
      }
      g.items.forEach(i => {
        const isOver = i.status !== 'done' && i.dueDate && i.dueDate < todayStr();
        const overDays = isOver ? Math.max(1, Math.round((Date.now() - new Date(i.dueDate).getTime()) / 86400000)) : 0;
        const card = h('div', { class: 'board-item' },
          h('div', { class: 'board-item-text', text: i.content || '（空）' }),
          h('div', { class: 'board-item-meta' },
            i.status === 'done'
              ? h('span', { class: 'is-done', text: (i.doneDate || i.date).slice(5, 10) + ' 完成' })
              : [
                isOver ? h('span', { class: 'is-overdue', text: `已逾期 ${overDays} 天` }) : null,
                i.dueDate ? h('span', { class: isOver ? 'is-overdue' : '', text: '截止 ' + i.dueDate.slice(5) }) : null,
                h('span', { text: i.date.slice(5) + ' 创建' }),
              ].filter(Boolean)
          ),
          h('div', { class: 'board-actions' },
            i.status === 'todo'
              ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { await setStatus(i, 'doing'); mount(container); } }, '开始做')
              : i.status === 'doing'
                ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { await setStatus(i, 'done'); mount(container); } }, '标记完成')
                : h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { await setStatus(i, 'doing'); mount(container); } }, '重新打开')
          )
        );
        itemsHost.appendChild(card);
      });
      cols.appendChild(col);
    });
    container.appendChild(cols);

    container.appendChild(h('p', { class: 'chart-sub', style: { marginTop: '16px' }, text: '改进项来自每篇日记的「改进」分区，会自动汇总到这里；完成状态记在改进项上，与写在哪篇日记无关。' }));
  }

  function sorter(a, b) {
    if (sortBy === 'created') return (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    if (sortBy === 'status') return (a.status < b.status ? -1 : a.status > b.status ? 1 : 0);
    const ad = a.dueDate || '9999-99-99', bd = b.dueDate || '9999-99-99';
    return ad < bd ? -1 : ad > bd ? 1 : 0;
  }

  async function setStatus(item, status) {
    const prev = item.status;
    item.status = status;
    item.doneDate = status === 'done' ? new Date().toISOString() : null;
    item.updatedAt = new Date().toISOString();
    const entry = await getEntry(item.entryId);
    if (!entry) return;
    const target = (entry.improvements || []).find(x => x.id === item.id);
    if (target) { target.status = status; target.doneDate = item.doneDate; target.updatedAt = item.updatedAt; }
    try {
      await putEntry(entry);
    } catch (err) {
      item.status = prev;                              // 写失败就还原
      toast(err.message || '没能保存这一条改动', 'warn');
      return;
    }
    await ctx.refresh();          // 重新载入，让看板计数与列归属同步更新
  }

  return { title: '改进看板', subtitle: '', mount, ownTopbarStats: true };
}

