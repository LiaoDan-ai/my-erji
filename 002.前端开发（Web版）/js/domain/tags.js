/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

import { h, sheet } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { DEFAULT_TAG_EMOJI } from './analytics.js';
/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */




/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */



/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */


/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* ============================================================
   domain/tags.js —— 标签领域
   标签是字符串，可以以一个表情开头，例如「😊健康」。
   显示时：带表情 → 😊健康；不带表情 → #健康（与旧数据兼容）。
   ============================================================ */

/* 表情在字符串开头（允许带变体选择符 U+FE0F） */
const EMOJI_HEAD = /^\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*\s*/u;

/** 把标签拆成 { emoji, name } */
export function splitTag(tag) {
  const s = String(tag || '').trim();
  if (!s) return { emoji: '', name: '' };
  const m = s.match(EMOJI_HEAD);
  if (!m) return { emoji: '', name: s };
  return { emoji: m[0].trim(), name: s.slice(m[0].length).trim() };
}

/**
 * 显示用文本：😊健康 / #读书
 * 标签本身没带表情时，内置标签回落到默认表情（工作→💼、健康→💪…），
 * 自定义标签保持 #名称，直到用户在标签管理里挑一个表情。
 */
export function formatTag(tag) {
  const { emoji, name } = splitTag(tag);
  if (!name) return '';
  if (emoji) return emoji + name;
  const fallback = DEFAULT_TAG_EMOJI[name];
  return fallback ? fallback + name : '#' + name;
}

/** 去掉表情，只留名称（用于搜索、去重、合并） */
export function tagName(tag) {
  return splitTag(tag).name;
}

/** 标签芯片 */
export function tagChip(tag, { onRemove, className = 'chip' } = {}) {
  const { emoji: raw, name } = splitTag(tag);
  const emoji = raw || DEFAULT_TAG_EMOJI[name] || '';
  const el = h('span', { class: `${className}${emoji ? '' : ' is-plain'}`, title: name },
    emoji ? h('span', { class: 'chip-emoji', text: emoji }) : null,
    h('span', { text: name })
  );
  if (onRemove) {
    el.appendChild(h('button', {
      class: 'chip-remove', type: 'button', 'aria-label': `移除标签 ${name}`,
      onclick: e => { e.stopPropagation(); onRemove(); },
    }, icon('close', 10)));
  }
  return el;
}

/* ============================================================
   表情选择器
   ============================================================ */
const EMOJIS = [
  '😊', '🙂', '😐', '😕', '😣', '😄', '🥰', '😍',
  '🤔', '😮', '😴', '🥱', '😭', '😤', '😡', '🤯',
  '😎', '🥳', '🤗', '😌', '😔', '🫠', '🥺', '😇',
  '💼', '🌱', '💪', '🏠', '💬', '📚', '💰', '💡',
  '🎯', '🏃', '🍀', '☕', '🍵', '🍎', '🌸', '⚡',
  '🔥', '✨', '🎨', '🎧', '🧘', '🐱', '🐶', '🐼',
  '🦊', '🐧', '🦄', '🌊', '⛰️', '🌙', '☀️', '🌧️',
];

/**
 * 打开表情选择面板。
 * 返回 Promise<string>：选中的表情（空串 = 不要表情；null = 用户取消）
 */
export function pickEmoji(current = '') {
  return new Promise(resolve => {
    let picked = current || '';
    const grid = h('div', { class: 'emoji-grid' });
    const preview = h('div', { class: 'emoji-preview' });

    function paint() {
      while (grid.firstChild) grid.removeChild(grid.firstChild);
      preview.textContent = picked || '（不带表情）';
      preview.classList.toggle('is-empty', !picked);
      EMOJIS.forEach(e => {
        grid.appendChild(h('button', {
          class: `emoji-btn${picked === e ? ' is-on' : ''}`, type: 'button',
          onclick: () => { picked = picked === e ? '' : e; paint(); },
        }, e));
      });
    }
    paint();

    const input = h('input', {
      class: 'input', type: 'text', placeholder: '也可以粘贴任意表情', maxlength: '4',
      oninput: e => {
        const v = e.target.value.trim();
        picked = EMOJI_HEAD.test(v) ? v : '';
        paint();
      },
    });

    sheet({
      title: '给标签挑个表情',
      body: h('div', {},
        preview,
        grid,
        h('div', { class: 'field', style: { marginTop: '12px' } },
          h('span', { class: 'field-label', text: '自定义表情' }), input)
      ),
      actions: [
        { label: '不要表情', kind: 'btn-ghost', onClick: () => resolve('') },
        { label: '确定', kind: 'btn', onClick: () => resolve(picked) },
      ],
      onClose: () => resolve(null),
    });
  });
}

/**
 * 组合「表情 + 名称」为标签字符串。
 * 若名称与内置建议同名而用户未选表情，自动补上默认表情。
 */
export function composeTag(emoji, name, defaults = DEFAULT_TAG_EMOJI) {
  const clean = String(name || '').trim().replace(/^#/, '');
  if (!clean) return '';
  const e = emoji || defaults[clean] || '';
  return e ? e + clean : clean;
}
