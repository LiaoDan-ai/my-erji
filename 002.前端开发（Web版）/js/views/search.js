/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

import { clear, h } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { WEEKDAY_CN, fmtDate, fromDateStr } from '../core/util.js';
import { formatTag } from '../domain/tags.js';
/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */






/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */





/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */




/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */



/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */


/* ============================================================
   views/search.js —— 搜索页
   ============================================================ */

export function SearchView(ctx) {
  let keyword = ctx.getParam('q') || '';
  let tagFilter = ctx.getParam('tag') || '';

  function mount(container) {
    clear(container);
    const input = h('input', {
      class: 'input search-input', type: 'search', value: keyword,
      placeholder: '搜索日记内容、标签、改进项',
      'aria-label': '搜索',
      oninput: e => { keyword = e.target.value; paint(); },
    });
    container.appendChild(h('div', { class: 'search-bar' }, icon('search', 18), input));

    if (tagFilter) {
      container.appendChild(h('div', { class: 'chips', style: { marginBottom: '12px' } },
        h('button', {
          class: 'chip is-on', type: 'button',
          onclick: () => { tagFilter = ''; paint(); },
        }, formatTag(tagFilter), h('span', { class: 'chip-remove' }, '×'))
      ));
    }

    const resultHost = h('div', { class: 'search-results' });
    container.appendChild(resultHost);
    paint();

    function paint() {
      clear(resultHost);
      const kw = keyword.trim().toLowerCase();
      const list = ctx.entries.filter(e => {
        if (tagFilter && !(e.tags || []).includes(tagFilter)) return false;
        if (!kw) return true;
        const hay = [
          e.title, e.reflection, ...(e.happy || []), ...(e.unhappy || []),
          ...(e.gains || []), ...(e.tags || []), ...(e.mood?.tags || []),
          ...(e.improvements || []).map(i => i.content),
        ].join(' ').toLowerCase();
        return hay.includes(kw);
      });

      resultHost.appendChild(h('p', { class: 'search-count', text: kw || tagFilter ? `找到 ${list.length} 篇` : `共 ${list.length} 篇日记` }));

      if (!list.length) {
        resultHost.appendChild(h('div', { class: 'empty' },
          h('div', { class: 'empty-mark' }, icon('search', 22)),
          h('p', { class: 'empty-title', text: '没有找到' }),
          h('p', { class: 'empty-note', text: '换个词试试，或者把范围放宽' })
        ));
        return;
      }
      list.forEach(e => {
        const snippet = pickSnippet(e, keyword.trim());
        const item = h('button', {
          class: 'tl-item', type: 'button',
          onclick: () => ctx.navigate(`#/entry/${e.id}`),
        },
          h('div', { class: 'tl-date' },
            h('span', { class: 'tl-day mono', text: String(Number(e.date.slice(8))) }),
            h('span', { class: 'tl-dow', text: WEEKDAY_CN[fromDateStr(e.date).getDay()] })
          ),
          h('div', { class: 'tl-main' },
            h('div', { class: 'tl-title', text: e.title || fmtDate(e.date, 'md') }),
            h('div', { class: 'tl-snip' }, highlight(snippet.text, keyword.trim()))
          )
        );
        resultHost.appendChild(item);
      });
    }
  }

  return { title: '搜索', subtitle: '', mount };
}

function pickSnippet(entry, kw) {
  const fields = [entry.reflection, ...(entry.happy || []), ...(entry.unhappy || []), ...(entry.gains || [])].filter(Boolean);
  if (!kw) return { text: (entry.title || fields[0] || '（空）').slice(0, 60) };
  for (const f of fields) {
    const i = f.toLowerCase().indexOf(ww(kw));
    if (i >= 0) return { text: f.slice(Math.max(0, i - 14), i + 46) };
  }
  return { text: (entry.title || fields[0] || '（空）').slice(0, 60) };
}
function ww(s) { return s.toLowerCase(); }

/** 高亮关键词：只使用 textContent，绝不拼接 HTML */
function highlight(text, kw) {
  const frag = document.createDocumentFragment();
  if (!kw) { frag.appendChild(document.createTextNode(text)); return frag; }
  const lower = text.toLowerCase(), needle = kw.toLowerCase();
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(needle, i);
    if (idx < 0) { frag.appendChild(document.createTextNode(text.slice(i))); break; }
    if (idx > i) frag.appendChild(document.createTextNode(text.slice(i, idx)));
    const mark = h('mark', { text: text.slice(idx, idx + needle.length) });
    frag.appendChild(mark);
    i = idx + needle.length;
  }
  return frag;
}

