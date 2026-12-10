/* ============================================================
   utils/tags.js —— 标签逻辑（跨端）

   与 002 的 domain/tags.js 同构，去掉了 DOM 相关部分
   （002 里用 h() 构造 chip，跨端用模板渲染）。
   ============================================================ */

import { DEFAULT_TAG_EMOJI } from './analytics.js';

export { DEFAULT_TAG_EMOJI };

/** 把标签拆成 { emoji, name } */
export function splitTag(tag) {
  const s = String(tag || '').trim();
  if (!s) return { emoji: '', name: '' };
  const m = s.match(/^(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*)\s*/u);
  if (m) return { emoji: m[1].trim(), name: s.slice(m[0].length).trim() };
  return { emoji: '', name: s };
}

/** 规范化：emoji + 名称 → 标签字符串 */
export function formatTag(tag) {
  const { emoji, name } = splitTag(tag);
  if (!name) return '';
  if (emoji) return emoji + name;
  const fallback = DEFAULT_TAG_EMOJI[name];
  return fallback ? fallback + name : name;
}

/** 只取名称 */
export function tagName(tag) {
  return splitTag(tag).name;
}

/** 取表情（没有则用默认表里的） */
export function tagEmoji(tag) {
  const { emoji, name } = splitTag(tag);
  return emoji || DEFAULT_TAG_EMOJI[name] || '';
}

/** 由表情与名称组装标签 */
export function composeTag(emoji, name, defaults = DEFAULT_TAG_EMOJI) {
  const clean = String(name || '').trim().replace(/^#/, '');
  if (!clean) return '';
  const e = emoji || defaults[clean] || '';
  return e ? e + clean : clean;
}

/** 一组标签里出现过哪些名称 */
export function usedTagNames(entries) {
  const set = new Set();
  for (const e of entries || []) {
    for (const t of e.tags || []) {
      const n = tagName(t);
      if (n) set.add(n);
    }
  }
  return set;
}

/** 标签词频（带表情），用于标签管理页排序 */
export function tagCounts(entries) {
  const map = new Map();
  for (const e of entries || []) {
    for (const t of e.tags || []) {
      const name = tagName(t);
      if (!name) continue;
      const cur = map.get(name) || { name, emoji: tagEmoji(t), count: 0 };
      cur.count++;
      map.set(name, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
}

/**
 * 重命名标签：把所有日记里的旧标签换成新标签。
 * @returns {Promise<number>} 改动的日记条数
 */
export async function renameTag(entries, oldTag, newTag) {
  let changed = 0;
  for (const e of entries || []) {
    if (!(e.tags || []).includes(oldTag)) continue;
    e.tags = e.tags.map(t => (t === oldTag ? newTag : t));
    await putEntrySafe(e);
    changed++;
  }
  return changed;
}

/**
 * 合并标签：把 from 并入 into，并去重。
 */
export async function mergeTagInto(entries, from, into) {
  let changed = 0;
  for (const e of entries || []) {
    if (!(e.tags || []).includes(from)) continue;
    const set = [];
    for (const t of e.tags) {
      const v = t === from ? into : t;
      if (!set.includes(v)) set.push(v);
    }
    e.tags = set;
    await putEntrySafe(e);
    changed++;
  }
  return changed;
}

/**
 * 删除标签：从所有日记上移除（正文不受影响）。
 */
export async function removeTag(entries, tag) {
  let changed = 0;
  for (const e of entries || []) {
    if (!(e.tags || []).includes(tag)) continue;
    e.tags = e.tags.filter(t => t !== tag);
    await putEntrySafe(e);
    changed++;
  }
  return changed;
}

/* 延迟引入，避免循环依赖 */
let _putEntry = null;
export function _bindPutEntry(fn) { _putEntry = fn; }
async function putEntrySafe(e) {
  if (_putEntry) return _putEntry(e);
  const { putEntry } = await import('./store.js');
  return putEntry(e);
}
