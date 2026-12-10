/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

import { clear, debounce, h, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { countWords, deleteAttachment, getAttachment, getEntryByDate, getSettings, hardDelete, newEntry, putAttachment, putEntry, setSettings } from '../core/store.js';
import { toDateStr, todayStr, uid } from '../core/util.js';
import { register } from '../domain/account.js';
import { MOOD_SCORES, MOOD_TAGS, PROMPTS, SUGGESTED_TAGS, defaultTitle, hasContent, promptFor } from '../domain/analytics.js';
import { tagChip, tagName } from '../domain/tags.js';
/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */





/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */




/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */



/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */


/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

/* ============================================================
   views/today.js —— 今日页（写日记）
   结构对齐 UI 美术稿：顶栏是日期与保存状态，正文是一张张分区卡片
   ============================================================ */

export function TodayView(ctx) {
  let entry = null;
  let editingDate = todayStr();
  let isDraft = false;          // 只是点开看了，还没写任何内容
  let promptIndex = { happy: 0, unhappy: 0, reflection: 0, gains: 0 };

  const saveState = h('span', { class: 'save-state' });
  const titleInput = h('input', {
    class: 'topbar-title-input', type: 'text', 'aria-label': '日记标题',
    placeholder: '给今天起个标题',
    oninput: e => { entry.title = e.target.value; persist(); },
  });

  async function load() {
    editingDate = ctx.getParam('date') || todayStr();
    entry = await getEntryByDate(editingDate);
    if (!entry) {
      // 同一天可能存在「已删除」的旧记录：它仍占着 date 唯一索引，
      // 不清掉的话新建会撞约束、导致保存失败。先硬删再新建。
      const stale = await getEntryByDate(editingDate, { includeDeleted: true });
      if (stale) await hardDelete(stale.id);
      entry = newEntry(editingDate);
      entry.title = defaultTitle(editingDate);
      isDraft = true;            // 写了内容才落盘
    }
    titleInput.value = entry.title || '';
  }

  /** 重新载入内存中的日记列表，并把当前 entry 指向最新副本 */
  async function reloadEntry() {
    await ctx.refresh();
    const fresh = ctx.entries.find(e => e.date === editingDate && !e.deletedAt);
    if (fresh) entry = fresh;
  }

  /** 草稿阶段（一个字没写）不落盘，避免凭空多出空日记 */
  function shouldSkipSave() {
    return isDraft && !hasContent(entry);
  }

  const persist = debounce(async () => {
    if (shouldSkipSave()) return;
    isDraft = false;
    entry.wordCount = countWords(entry);
    entry.updatedAt = new Date().toISOString();
    try {
      await putEntry(entry);
      saveState.textContent = '已保存 ✓ ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      saveState.classList.remove('is-err');
      // 同步刷新内存列表：改进看板等其它页面才能立刻看到最新状态
      await reloadEntry();
    } catch (err) {
      saveState.textContent = '保存失败';
      saveState.classList.add('is-err');
      toast('内容没有保存成功，请立即导出备份', 'warn');
    }
  }, 800);

  /** 立即落盘（状态、截止日期这类需要马上同步给看板的改动） */
  async function saveNow() {
    persist.cancel();
    if (shouldSkipSave()) return;
    isDraft = false;
    entry.wordCount = countWords(entry);
    entry.updatedAt = new Date().toISOString();
    try {
      await putEntry(entry);
      saveState.textContent = '已保存 ✓ ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      await reloadEntry();
    } catch (err) {
      saveState.textContent = '保存失败';
      toast('内容没有保存成功，请立即导出备份', 'warn');
    }
  }

  /* —— 分区头：色条 + 标题 + 右侧说明 —— */
  function head(accent, title, note, extra) {
    return h('div', { class: 'section-head' },
      h('i', { class: 'bar' }),
      h('h2', { class: 'section-title', text: title }),
      note ? h('span', { class: 'section-note', text: note }) : null,
      extra || null
    );
  }

  function block(accent, title, note, ...content) {
    return h('section', { class: 'block', dataset: { accent } },
      head(accent, title, note),
      ...content
    );
  }

  /**
   * 让区块标题右侧的计数跟着内容实时更新。
   * head() 只拿到当时的字符串快照，内容变了不会自己变 —— 这里用
   * MutationObserver 把 note 元素的文字同步过去（心情区原本就是这个做法）。
   */
  const noteObservers = [];
  function liveNote(section, noteEl) {
    const target = section.querySelector('.section-note');
    if (!target || !noteEl) return;
    const sync = () => { target.textContent = noteEl.textContent; };
    const obs = new MutationObserver(sync);
    obs.observe(noteEl, { childList: true, characterData: true, subtree: true });
    noteObservers.push(obs);
  }

  /* —— 心情 —— */
  function moodPicker() {
    const row = h('div', { class: 'mood-row' });
    const note = h('span', { class: 'section-note' });
    const tags = h('div', { class: 'mood-tags' }, h('div', { class: 'chips' }));

    function paint() {
      clear(row);
      MOOD_SCORES.forEach(m => {
        const on = entry.mood.score === m.score;
        row.appendChild(h('button', {
          class: `mood-btn${on ? ' is-on' : ''}`, type: 'button',
          'aria-pressed': String(on), 'aria-label': `心情${m.label}`, title: m.label,
          onclick: () => {
            entry.mood.score = on ? undefined : m.score;
            paint(); persist();
          },
        }, h('span', { class: 'mood-emoji', text: m.emoji })));
      });
      const sel = MOOD_SCORES.find(m => m.score === entry.mood.score);
      note.textContent = sel ? `已选 ${sel.score} 分 · ${sel.label}` : '还没选';
      clear(tags);
      const chips = h('div', { class: 'chips' });
      MOOD_TAGS.forEach(t => {
        const on = entry.mood.tags.includes(t);
        chips.appendChild(h('button', {
          class: `chip${on ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(on),
          onclick: () => {
            const i = entry.mood.tags.indexOf(t);
            if (i >= 0) entry.mood.tags.splice(i, 1); else entry.mood.tags.push(t);
            paint(); persist();
          },
        }, t));
      });
      tags.appendChild(chips);
    }
    paint();
    return { row, note, tags };
  }

  /* —— 条目型内容 —— */
  function itemList({ getItems, placeholder, onChange }) {
    const wrap = h('div', { class: 'item-list' });
    const note = h('span', { class: 'section-note' });
    function render(focusLast = false) {
      clear(wrap);
      note.textContent = `${getItems().length} 条`;
      // 注意：必须通过 getItems() 取实时数组。保存后 entry 会指向新副本，
      // 若在这里捕获旧数组，用户的输入就会写到已经不用的对象上（内容丢失）。
      getItems().forEach((text, i) => {
        const input = h('input', {
          class: 'item-input', type: 'text', value: text, placeholder,
          oninput: e => { getItems()[i] = e.target.value; onChange(); },
        });
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        wrap.appendChild(h('div', { class: 'item-row' },
          h('i', { class: 'item-dot' }),
          input,
          h('button', {
            class: 'item-del', type: 'button', 'aria-label': '删除这一条',
            onclick: () => { getItems().splice(i, 1); onChange(); render(); },
          }, icon('close', 14))
        ));
      });
      wrap.appendChild(h('button', { class: 'item-add', type: 'button', onclick: () => add() },
        icon('plus', 14), '添加一条'));
      if (focusLast) {
        const inputs = wrap.querySelectorAll('.item-input');
        inputs[inputs.length - 1]?.focus();
      }
    }
    function add() { getItems().push(''); render(true); onChange(); }
    render();
    return { wrap, note };
  }

  /* —— 改进项 —— */
  function improvementList() {
    const wrap = h('div', { class: 'imp-list' });
    const note = h('span', { class: 'section-note' });
    const STATUS = { todo: '待改进', doing: '进行中', done: '已改进' };

    const dayOffset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toDateStr(d); };
    const thisSunday = () => { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() + (6 - dow)); return toDateStr(d); };
    function render(focusLast = false) {
      clear(wrap);
      entry.improvements.forEach((imp, i) => {
        const done = imp.status === 'done';
        const over = !done && imp.dueDate && imp.dueDate < todayStr();
        const statusSel = h('select', {
          class: 'select select-sm', 'aria-label': '改进项状态',
          onchange: async e => {
            const item = entry.improvements[i];      // 实时取，避免写到旧副本
            item.status = e.target.value;
            item.doneDate = item.status === 'done' ? new Date().toISOString() : null;
            item.updatedAt = new Date().toISOString();
            await saveNow(); render();
          },
        },
          h('option', { value: 'todo', text: '待改进' }),
          h('option', { value: 'doing', text: '进行中' }),
          h('option', { value: 'done', text: '已改进' })
        );
        statusSel.value = imp.status;
        const due = h('input', {
          class: 'input input-sm imp-due-input', type: 'date', value: imp.dueDate || '', 'aria-label': '截止日期',
          onchange: async e => { entry.improvements[i].dueDate = e.target.value || undefined; await saveNow(); render(); },
        });
        const presets = imp.dueDate ? null : h('div', { class: 'imp-presets' },
          [['今天', dayOffset(0)], ['明天', dayOffset(1)], ['本周日', thisSunday()], ['一周后', dayOffset(7)]]
            .map(([label, val]) => h('button', {
              class: 'imp-preset', type: 'button', text: label,
              onclick: async () => { entry.improvements[i].dueDate = val; await saveNow(); render(); },
            }))
        );
        wrap.appendChild(h('div', { class: 'imp-row' },
          h('span', { class: 'imp-check', 'aria-hidden': 'true', text: done ? '✓' : '' }),
          h('input', {
            class: 'imp-content', type: 'text', value: imp.content, placeholder: '具体要做的一步是什么？',
            oninput: e => { entry.improvements[i].content = e.target.value; persist(); },
          }),
          h('div', { class: 'imp-meta' },
            statusSel,
            h('label', { class: 'imp-due' }, h('span', { text: '截止' }), due),
            h('button', {
              class: 'item-del', type: 'button', 'aria-label': '删除改进项',
              onclick: () => { entry.improvements.splice(i, 1); persist(); render(); },
            }, icon('close', 14))
          ),
          presets
        ));
        if (over) wrap.querySelector('.imp-due')?.classList.add('is-overdue');
      });
      wrap.appendChild(h('button', {
        class: 'item-add', type: 'button',
        onclick: () => {
          entry.improvements.push({ id: uid(), content: '', status: 'todo', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
          persist(); render(true);
        },
      }, icon('plus', 14), '添加改进项'));
      const open = entry.improvements.filter(i => i.status !== 'done').length;
      note.textContent = entry.improvements.length
        ? `${entry.improvements.length} 项${open ? ` · 另 ${open} 项待跟进` : ''}`
        : '还没有';
      if (focusLast) {
        const cs = wrap.querySelectorAll('.imp-content');
        cs[cs.length - 1]?.focus();
      }
    }
    render();
    return { wrap, note };
  }

  /* —— 标签 —— */
  function tagChips() {
    const wrap = h('div', { class: 'chips' });
    const note = h('span', { class: 'section-note' });
    function paint() {
      clear(wrap);
      entry.tags.forEach(t => {
        wrap.appendChild(tagChip(t, {
          className: 'chip is-on',
          onRemove: () => { entry.tags = entry.tags.filter(x => x !== t); persist(); paint(); },
        }));
      });
      const used = new Set(entry.tags.map(tagName));
      SUGGESTED_TAGS.filter(t => !used.has(tagName(t))).forEach(t => {
        wrap.appendChild(h('button', {
          class: 'chip chip-add', type: 'button',
          onclick: () => { entry.tags.push(t); persist(); paint(); },
        }, '+ ' + t));
      });
      const input = h('input', {
        class: 'tag-input', type: 'text', placeholder: '自定义标签', maxlength: '20',
        onkeydown: e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const v = input.value.trim().replace(/^#/, '');
            if (v && !entry.tags.includes(v) && entry.tags.length < 20) { entry.tags.push(v); persist(); paint(); }
          }
        },
      });
      wrap.appendChild(input);
      note.textContent = `${entry.tags.length} 个 · 最多 20 个`;
    }
    paint();
    return { wrap, note };
  }

  /* —— 附件 —— */
  function attachmentStrip() {
    const strip = h('div', { class: 'attach-strip' });
    const note = h('span', { class: 'section-note' });
    async function paint() {
      clear(strip);
      for (const a of entry.attachments || []) {
        const rec = await getAttachment(a.id);
        const url = rec?.blob ? URL.createObjectURL(rec.blob) : null;
        strip.appendChild(h('div', { class: 'attach-cell' },
          url ? h('img', { src: url, alt: '日记附件', loading: 'lazy' }) : null,
          h('button', {
            class: 'attach-del', type: 'button', 'aria-label': '删除图片',
            onclick: async () => {
              entry.attachments = entry.attachments.filter(x => x.id !== a.id);
              await deleteAttachment(a.id);
              persist(); paint();
            },
          }, icon('close', 11))
        ));
      }
      const input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr-only' });
      strip.appendChild(input);
      strip.appendChild(h('button', { class: 'attach-add', type: 'button', onclick: () => input.click() },
        icon('image', 18), h('span', { text: '图片' })));
      input.addEventListener('change', async () => {
        const files = [...input.files].slice(0, 9 - (entry.attachments?.length || 0));
        for (const file of files) {
          try {
            const { blob, width, height } = await compressImage(file);
            const id = uid();
            // 附件表对 entry_id 有外键 —— 日记行必须先在服务端落盘
            isDraft = false;          // 只加图片也算「有内容」，别被草稿逻辑跳过
            await saveNow();
            await putAttachment(id, blob, { entry_id: entry.id, mime: 'image/jpeg', width, height });
            entry.attachments.push({ id, mime: 'image/jpeg', size: blob.size, width, height, createdAt: new Date().toISOString() });
          } catch (err) {
            toast('这张图片没能加上：' + (err.message || '格式不支持'), 'warn');
          }
        }
        input.value = '';
        persist(); paint();
      });
      note.textContent = `${(entry.attachments?.length || 0)} / 9 张`;
    }
    paint();
    return { strip, note };
  }

  /* —— 组装 —— */
  async function mount(container) {
    await load();
    clear(container);

    // 未来的日期：不可书写
    if (editingDate > todayStr()) {
      container.appendChild(h('div', { class: 'empty' },
        h('div', { class: 'empty-mark' }, icon('calendar', 20)),
        h('p', { class: 'empty-title', text: '还没到这一天' }),
        h('p', { class: 'empty-note', text: '日记只能写在今天和过去的日子。' }),
        h('button', { class: 'btn', type: 'button', text: '回到今天', onclick: () => ctx.navigate('#/today') })
      ));
      return;
    }

    // 顶栏：保存状态 + 补写昨天
    ctx.topbarRight?.appendChild(saveState);
    if (ctx.topbarLeft) {
      ctx.topbarLeft.appendChild(h('button', {
        class: 'topbar-link', type: 'button', text: '补写昨天 →',
        onclick: () => ctx.navigate(`#/today?date=${yesterday()}`),
      }));
    }

    const page = h('section', { class: 'today' });

    /* 心情 */
    const mood = moodPicker();
    const moodSec = h('section', { class: 'block', dataset: { accent: 'mood' } },
      head('mood', '今天的心情', mood.note.textContent),
      mood.row, mood.tags
    );
    page.appendChild(moodSec);
    // 说明文字随选择变化
    liveNote(moodSec, mood.note);

    /* 开心的事 */
    const happyList = itemList({
      getItems: () => entry.happy, placeholder: promptFor('happy', 0), onChange: persist,
    });
    const happySec = h('section', { class: 'block', dataset: { accent: 'happy' } },
      head('happy', '开心的事', happyList.note.textContent), happyList.wrap);
    page.appendChild(happySec);
    liveNote(happySec, happyList.note);

    /* 不开心的事 */
    const sadList = itemList({
      getItems: () => entry.unhappy, placeholder: promptFor('unhappy', 0), onChange: persist,
    });
    const sadSec = h('section', { class: 'block', dataset: { accent: 'sad' } },
      head('sad', '不开心的事', sadList.note.textContent), sadList.wrap);
    page.appendChild(sadSec);
    liveNote(sadSec, sadList.note);

    /* 反思 */
    const refl = h('textarea', {
      class: 'textarea reflection', rows: '4',
      placeholder: promptFor('reflection', 0),
      'aria-label': '反思',
      oninput: e => { entry.reflection = e.target.value; persist(); },
    });
    refl.value = entry.reflection;
    const reflNote = h('span', { class: 'section-note' });
    const refreshReflNote = () => { reflNote.textContent = entry.reflection ? `${entry.reflection.length} 字` : ''; };
    refreshReflNote();
    refl.addEventListener('input', refreshReflNote);
    page.appendChild(h('section', { class: 'block', dataset: { accent: 'reflect' } },
      head('reflect', '反思', '', h('button', {
        class: 'hint-link', type: 'button', text: '换一题 ↻',
        onclick: () => {
          promptIndex.reflection = (promptIndex.reflection + 1) % PROMPTS.reflection.length;
          refl.placeholder = promptFor('reflection', promptIndex.reflection);
        },
      })),
      refl,
      h('p', { class: 'hint', text: '写一句就够：今天最让你在意的是什么？' })
    ));

    /* 改进 */
    const imp = improvementList();
    const impSec = h('section', { class: 'block', dataset: { accent: 'improve' } },
      head('improve', '改进', imp.note.textContent),
      imp.wrap,
      h('p', { class: 'hint', text: '设了截止日期，改进看板就会按时间排序、把逾期的标红提醒你。' })
    );
    page.appendChild(impSec);
    liveNote(impSec, imp.note);

    /* 收获 */
    const gainList = itemList({
      getItems: () => entry.gains, placeholder: promptFor('gains', 0), onChange: persist,
    });
    const gainSec = h('section', { class: 'block', dataset: { accent: 'gain' } },
      head('gain', '收获', gainList.note.textContent), gainList.wrap);
    page.appendChild(gainSec);
    liveNote(gainSec, gainList.note);

    /* 标签 */
    const tags = tagChips();
    const tagSec = h('section', { class: 'block', dataset: { accent: 'improve' } },
      head('improve', '标签', tags.note.textContent), tags.wrap);
    page.appendChild(tagSec);
    liveNote(tagSec, tags.note);

    /* 附件 */
    const att = attachmentStrip();
    const attSec = h('section', { class: 'block', dataset: { accent: 'plain' } },
      head('plain', '附件', att.note.textContent),
      att.strip,
      h('p', { class: 'attach-note', text: '单张 ≤5MB · 压缩后存到服务器，换设备也带得走' })
    );
    page.appendChild(attSec);
    liveNote(attSec, att.note);

    /* 完成 */
    const completeBtn = h('button', {
      class: 'btn btn-accent complete-btn', type: 'button',
      onclick: () => toggleComplete(),
    }, entry.completed ? '今天已完成 · 继续补充' : '完成今日复盘');
    page.appendChild(h('div', { class: 'complete-row' },
      completeBtn,
      h('span', { class: 'complete-foot', text: '已自动保存 · 今日 ' + (entry.wordCount || 0) + ' 字' })
    ));

    container.appendChild(page);

    const onHide = () => persist.flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    cleanup = () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      noteObservers.splice(0).forEach(o => o.disconnect());
      persist.flush();
    };

    function toggleComplete() {
      const hasMood = typeof entry.mood.score === 'number';
      const hasReflection = !!(entry.reflection || '').trim();
      const hasContent = (entry.happy.length + entry.unhappy.length + entry.gains.length) > 0;
      if (!entry.completed && !(hasMood && hasReflection && hasContent)) {
        const missing = [];
        if (!hasMood) missing.push('选一下今天的心情');
        if (!hasReflection) missing.push('写一句反思');
        if (!hasContent) missing.push('记一件开心或不开心的事');
        toast('还差：' + missing.join('、') + '（内容已保存，可以之后再补）');
        return;
      }
      entry.completed = !entry.completed;
      entry.completedAt = entry.completed ? new Date().toISOString() : null;
      completeBtn.textContent = entry.completed ? '今天已完成 · 继续补充' : '完成今日复盘';
      completeBtn.classList.toggle('is-done', entry.completed);
      // 必须等保存真正落库，再刷新并重算连续天数 ——
      // 否则会在写入完成前拉数据，拿到 completed 还是 false 的旧状态
      // （表现就是「连续记录」要刷新页面才变）
      persist.flush().then(async () => {
        await ctx.refresh();
        ctx.updateStreak?.();
        if (entry.completed) toast('今天已收好 ✓');
      });
    }
  }

  let cleanup = () => {};

  return {
    titleNode: titleInput,
    subtitle: '',
    mount,
    teardown: () => cleanup(),
  };
}

function yesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* 图片压缩：长边 ≤1600，JPEG q0.82 */
async function compressImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('只支持图片');
  const bitmap = await loadBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h2 = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h2);
  ctx.drawImage(bitmap, 0, 0, w, h2);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.82));
  if (!blob) throw new Error('压缩失败');
  return { blob, width: w, height: h2 };
}

function loadBitmap(file) {
  if (window.createImageBitmap) return createImageBitmap(file).catch(() => loadViaImg(file));
  return loadViaImg(file);
}
function loadViaImg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
    img.src = url;
  });
}
