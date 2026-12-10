/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

import { addTo, clear, confirmSheet, h, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { getAttachment, getEntry, putEntry, softDelete } from '../core/store.js';
import { fmtDate } from '../core/util.js';
import { MOOD_SCORES } from '../domain/analytics.js';
import { tagChip } from '../domain/tags.js';
import { MOOD_VAR, STATUS_LABEL } from './_shared.js';
/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */






/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */





/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */




/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */



/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */


/* ============================================================
   views/entry.js —— 日记详情页
   ============================================================ */

export function EntryView(ctx) {
  let entry = null;

  async function mount(container) {
    clear(container);
    const id = ctx.getParam('id');
    entry = await getEntry(id);
    if (!entry) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('note', 22)),
        h('p', { class: 'empty-title', text: '这篇日记不见了' }),
        h('p', { class: 'empty-note', text: '它可能已被删除' }),
        h('button', { class: 'btn', type: 'button', text: '回到今天', onclick: () => ctx.navigate('#/today') })
      ));
      return;
    }

    const mood = MOOD_SCORES.find(m => m.score === entry.mood?.score);
    const page = h('article', { class: 'entry-page' });

    page.appendChild(h('div', { class: 'entry-head' },
      h('div', { class: 'entry-date mono', text: fmtDate(entry.date, 'full') }),
      h('h1', { class: 'entry-title', text: entry.title || fmtDate(entry.date, 'md') })
    ));

    if (mood) {
      const chip = h('div', { class: 'entry-mood' },
        h('span', { class: 'entry-mood-emoji', text: mood.emoji }),
        h('span', { text: mood.label }),
        entry.mood.tags?.length ? h('span', { class: 'entry-mood-tags', text: entry.mood.tags.join(' · ') }) : null
      );
      chip.style.setProperty('--mood-color', MOOD_VAR[mood.score]);
      page.appendChild(chip);
    }

    // 用 addTo：没有内容的分区会返回 null，直接 appendChild 会抛错
    addTo(page,
      entrySection('happy', '⭐ 开心的事', entry.happy, 'list'),
      entrySection('sad', '😖 不开心的事', entry.unhappy, 'list'),
      entry.reflection ? entrySection('reflect', '💭 反思', entry.reflection, 'text') : null,
    );

    if (entry.improvements?.length) {
      const list = h('div', { class: 'entry-imps' });
      entry.improvements.forEach(imp => {
        const btn = h('button', {
          class: `imp-status is-${imp.status}`, type: 'button',
          'aria-label': `把「${imp.content}」标记为${imp.status === 'done' ? '待改进' : '已改进'}`,
          onclick: async () => {
            const next = imp.status === 'done' ? 'todo' : 'done';
            const prev = imp.status;
            imp.status = next;
            imp.doneDate = next === 'done' ? new Date().toISOString() : null;
            imp.updatedAt = new Date().toISOString();
            try {
              await putEntry(entry);
              btn.className = `imp-status is-${next}`;
              btn.textContent = next === 'done' ? '✓' : '';
              toast(next === 'done' ? '已记为改进完成' : '已改回待改进');
            } catch (err) {
              imp.status = prev;                       // 写失败就还原，别让界面和实际不一致
              toast(err.message || '没能保存这一条改动', 'warn');
            }
          },
        }, imp.status === 'done' ? '✓' : '');
        list.appendChild(h('div', { class: 'entry-imp' },
          btn,
          h('div', { class: 'entry-imp-main' },
            h('div', { class: 'entry-imp-text', text: imp.content }),
            h('div', { class: 'entry-imp-meta', text: `${STATUS_LABEL[imp.status]}${imp.dueDate ? ' · 截止 ' + imp.dueDate : ''}` })
          )
        ));
      });
      addTo(page, entrySection('improve', '🎯 改进', list, 'node'));
    }

    addTo(page, entrySection('gain', '🌱 收获', entry.gains, 'list'));

    if (entry.tags?.length) {
      page.appendChild(h('div', { class: 'entry-tags' }, entry.tags.map(t => tagChip(t))));
    }

    if (entry.attachments?.length) {
      const strip = h('div', { class: 'attach-strip is-static' });
      for (const a of entry.attachments) {
        const cell = h('div', { class: 'attach-cell' });
        import('../core/store.js').then(async m => {
          const rec = await m.getAttachment(a.id);
          if (rec?.blob) cell.prepend(h('img', { src: URL.createObjectURL(rec.blob), alt: '附件图片', loading: 'lazy' }));
        });
        strip.appendChild(cell);
      }
      addTo(page, entrySection('plain', '📎 附件', strip, 'node'));
    }

    page.appendChild(h('div', { class: 'entry-actions' },
      h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => ctx.navigate(`#/today?date=${entry.date}`) }, icon('edit', 17), '继续编辑'),
      h('button', {
        class: 'btn btn-danger', type: 'button',
        onclick: async () => {
          const ok = await confirmSheet({ title: '删除这篇日记？', message: '删除后会放进回收站，30 天内可以恢复。', confirmLabel: '删除', danger: true });
          if (!ok) return;
          await softDelete(entry.id);
          await ctx.refresh();          // 立刻刷新，日历/时间轴/看板当场就不显示了
          toast('已放进回收站');
          ctx.navigate('#/calendar');
        },
      }, icon('trash', 17), '删除')
    ));

    container.appendChild(page);
  }

  function entrySection(accent, title, content, type) {
    if (!content || (Array.isArray(content) && !content.length)) return null;
    const sec = h('section', { class: 'entry-block', dataset: { accent } },
      h('h2', { class: 'entry-block-title' }, h('i', { class: 'bar' }), h('span', { text: title })));
    if (type === 'list') {
      const ul = h('ul', { class: 'entry-list' });
      content.forEach(i => ul.appendChild(h('li', { text: i })));
      sec.appendChild(ul);
    } else if (type === 'text') {
      sec.appendChild(h('p', { class: 'entry-text', text: content }));
    } else {
      sec.appendChild(content);
    }
    return sec;
  }

  return { title: '日记', subtitle: '', mount };
}

