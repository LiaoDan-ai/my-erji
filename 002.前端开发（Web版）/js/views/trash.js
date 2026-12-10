/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

import { clear, confirmSheet, h, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { deletedEntries, purgeExpired, restore, softDelete } from '../core/store.js';
import { fmtDate } from '../core/util.js';
/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */






/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */





/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */




/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */



/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */


/* ============================================================
   views/trash.js —— 回收站页
   ============================================================ */

export function TrashView(ctx) {
  async function mount(container) {
    clear(container);
    const list = await deletedEntries();
    container.appendChild(h('p', { class: 'row-sub', style: { marginBottom: '12px' }, text: '删除的日记会保留 30 天，过期后自动清除。' }));

    if (!list.length) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('trash', 22)),
        h('p', { class: 'empty-title', text: '回收站是空的' }),
        h('p', { class: 'empty-note', text: '删掉的东西会先放到这里' })
      ));
      return;
    }
    const box = h('div', { class: 'rows card card-flush' });
    list.forEach(e => {
      box.appendChild(h('div', { class: 'row' },
        h('div', { class: 'row-main' },
          h('div', { class: 'row-title', text: e.title || fmtDate(e.date, 'md') }),
          h('div', { class: 'row-sub', text: `删除于 ${new Date(e.deletedAt).toLocaleString('zh-CN')}` })
        ),
        h('button', {
          class: 'btn btn-ghost btn-sm', type: 'button', text: '恢复',
          onclick: async () => { await restore(e.id); await ctx.refresh(); toast('已恢复'); mount(container); },
        })
      ));
    });
    container.appendChild(box);
    container.appendChild(h('button', {
      class: 'btn btn-danger', type: 'button', style: { marginTop: '16px' }, text: '清空回收站',
      onclick: async () => {
        const ok = await confirmSheet({ title: '清空回收站？', message: '这些日记将无法恢复。', confirmLabel: '清空', danger: true });
        if (!ok) return;
        for (const e of list) await softDelete(e.id);
        await purgeExpired(0);
        toast('回收站已清空');
        ctx.refresh(); mount(container);
      },
    }));
  }
  return { title: '回收站', subtitle: '', mount };
}

