/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

import { clear, confirmSheet, h, sheet, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { putEntry } from '../core/store.js';
import { DEFAULT_TAG_EMOJI, tagFreq } from '../domain/analytics.js';
import { composeTag, pickEmoji, splitTag, tagChip } from '../domain/tags.js';
/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */






/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */





/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */




/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */



/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */


/* ============================================================
   views/tags.js —— 标签管理页
   ============================================================ */

export function TagsView(ctx) {
  function mount(container) {
    clear(container);
    const freq = tagFreq(ctx.entries);

    /* 顶栏右侧：新建标签 */
    ctx.topbarRight?.appendChild(h('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', text: '＋ 新建标签',
      onclick: () => editTag(null),
    }));

    container.appendChild(h('p', { class: 'group-label', text: `全部标签 · ${freq.length} 个` }));

    if (!freq.length) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('list', 22)),
        h('p', { class: 'empty-title', text: '还没有标签' }),
        h('p', { class: 'empty-note', text: '在写日记时加标签，之后就能按标签回看' })
      ));
      return;
    }

    const list = h('div', { class: 'rows card card-flush' });
    freq.forEach(t => {
      const { name } = splitTag(t.label);
      list.appendChild(h('div', { class: 'row tag-row' },
        h('div', { class: 'row-main' },
          h('div', { class: 'row-title row-title-inline' },
            tagChip(t.label),
            h('span', { class: 'row-sub', text: `${t.value} 篇日记` })
          )
        ),
        h('div', { class: 'tag-actions' },
          h('button', { class: 'link-btn', type: 'button', text: '重命名', onclick: () => editTag(t.label) }),
          h('button', { class: 'link-btn', type: 'button', text: '合并', onclick: () => mergeTag(t.label) }),
          h('button', { class: 'link-btn is-danger', type: 'button', text: '删除', onclick: () => removeTag(t.label) })
        )
      ));
    });
    container.appendChild(list);

    container.appendChild(h('p', { class: 'chart-sub', style: { marginTop: '14px' }, text: '删除标签不会影响日记正文，只解除关联' }));

    /* —— 新建 / 重命名 —— */
    async function editTag(oldTag) {
      const cur = oldTag ? splitTag(oldTag) : { emoji: '', name: '' };
      const nameInput = h('input', { class: 'input', type: 'text', value: cur.name, placeholder: '标签名称' });
      const emojiBtn = h('button', { class: 'emoji-trigger', type: 'button' },
        h('span', { class: 'emoji-trigger-face', text: cur.emoji || '🙂' }),
        h('span', { text: '换表情' })
      );
      let emoji = cur.emoji;
      emojiBtn.addEventListener('click', async () => {
        const picked = await pickEmoji(emoji);
        if (picked === null) return;
        emoji = picked;
        emojiBtn.querySelector('.emoji-trigger-face').textContent = emoji || '🙂';
      });

      const body = h('div', {},
        h('div', { class: 'field' },
          h('span', { class: 'field-label', text: '标签' }),
          h('div', { class: 'emoji-row' }, emojiBtn, nameInput)
        ),
        h('p', { class: 'chart-sub', text: '表情会显示在标签前面，例如 😊健康' })
      );

      sheet({
        title: oldTag ? '重命名标签' : '新建标签',
        body,
        actions: [
          { label: '取消', kind: 'btn-ghost' },
          {
            label: '保存', kind: 'btn',
            onClick: async () => {
              const name = nameInput.value.trim().replace(/^#/, '');
              if (!name) { toast('给标签起个名字', 'warn'); return false; }
              const next = composeTag(emoji, name, DEFAULT_TAG_EMOJI);
              if (oldTag) {
                await renameTag(oldTag, next);
                toast('已重命名');
              } else {
                toast('已创建标签，去写日记时用上吧');
              }
              await ctx.refresh();
              mount(container);
              return true;
            },
          },
        ],
      });
    }

    /* —— 合并 —— */
    async function mergeTag(from) {
      const others = freq.filter(t => t.label !== from);
      if (!others.length) { toast('没有可以合并进来的标签', 'warn'); return; }
      const body = h('div', {},
        h('p', { class: 'chart-sub', style: { marginBottom: '12px' }, text: `把「${from}」合并到下面某个标签，两者会变成同一个。` }),
        h('div', { class: 'stack' }, others.map(t =>
          h('button', {
            class: 'row', type: 'button', style: { width: '100%' },
            onclick: async () => {
              await mergeTagInto(from, t.label);
              toast('已合并');
              await ctx.refresh();
              mount(container);
            },
          },
            h('div', { class: 'row-main' }, h('div', { class: 'row-title' }, tagChip(t.label))),
            h('div', { class: 'row-value', text: `${t.value} 篇` })
          )
        ))
      );
      sheet({ title: '合并标签', body, actions: [{ label: '取消', kind: 'btn-ghost' }] });
    }

    /* —— 重命名：作用于全部日记 —— */
    async function renameTag(oldTag, newTag) {
      for (const e of ctx.entries) {
        if (e.tags?.includes(oldTag)) {
          e.tags = e.tags.map(t => (t === oldTag ? newTag : t));
          await putEntry(e);
        }
      }
    }

    /* —— 合并：把 from 并入 into，并去重 —— */
    async function mergeTagInto(from, into) {
      for (const e of ctx.entries) {
        if (e.tags?.includes(from)) {
          e.tags = e.tags.map(t => (t === from ? into : t)).filter((t, i, arr) => arr.indexOf(t) === i);
          await putEntry(e);
        }
      }
    }

    /* —— 删除 —— */
    async function removeTag(tag) {
      const name = splitTag(tag).name;
      const ok = await confirmSheet({
        title: `删除标签「${name}」？`,
        message: '日记正文不会受影响，只是这个标签会从所有日记上移除。',
        confirmLabel: '删除', danger: true,
      });
      if (!ok) return;
      for (const e of ctx.entries) {
        if (e.tags?.includes(tag)) {
          e.tags = e.tags.filter(x => x !== tag);
          await putEntry(e);
        }
      }
      toast('标签已删除');
      await ctx.refresh();
      mount(container);
    }
  }

  return { title: '标签管理', subtitle: '', mount };
}

