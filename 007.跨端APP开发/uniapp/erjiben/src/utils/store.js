/* ============================================================
   utils/store.js —— 数据层（跨端）

   与 002 的 core/store.js 同构：
   · 日记、附件、设置都来自后端（005），本地只留偏好缓存
   · 账号只在服务端，一号一库由服务端保证

   与 002 的差别：
   · 没有 IndexedDB（小程序不支持），改用服务端接口
   · 设置仍写一份本地缓存（uni.storage），并异步同步到服务端
   ============================================================ */

import { attachments as attachmentsApi, entries as entriesApi, settingsApi } from './api.js';
import { todayStr, uid } from './util.js';
import { hasContent } from './analytics.js';

const SCHEMA_VERSION = 1;
const SETTINGS_KEY = 'diary.settings.v1';

/* ============================================================
   设置
   ============================================================ */
export const DEFAULT_SETTINGS = {
  reminderEnabled: true,
  reminderTime: '22:00',
  reminderText: '今天还没写日记，花 3 分钟回顾一下吧',
  weeklyReportEnabled: true,
  weeklyReportTime: '20:00',
  weeklyReportDay: 5,
  theme: 'system',
  fontScale: 'md',
  templateId: 'standard5',
  promptsEnabled: true,
  promptRotationEnabled: true,
  privacyLockEnabled: false,
  pinHash: null,
  pinSalt: null,
  biometricEnabled: false,
  customTags: [],
  cloudSyncEnabled: true,
  onboardingDone: false,
  analyticsEnabled: true,
  lastOpenedDate: null,
  lastNotifiedDate: null,
  lastWeeklyNotifiedKey: null,
  collapsedSections: [],
};

export function getSettings() {
  try {
    const raw = uni.getStorageSync(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return { ...DEFAULT_SETTINGS, ...obj };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function setSettings(patch) {
  const next = { ...getSettings(), ...patch };
  try { uni.setStorageSync(SETTINGS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  settingsApi.put(patch).catch(() => {});   // 同步到服务端，失败不打扰用户
  return next;
}

export function resetSettings() {
  try { uni.removeStorageSync(SETTINGS_KEY); } catch { /* ignore */ }
  return { ...DEFAULT_SETTINGS };
}

/** 从服务端拉设置，覆盖本地（登录后调用） */
export async function pullSettingsFromServer() {
  // 没登录就别发请求（会 401，还会在控制台留红）
  const { getToken } = await import('./api.js');
  if (!getToken()) return getSettings();
  try {
    const remote = await settingsApi.get();
    if (remote && Object.keys(remote).length) {
      const merged = { ...DEFAULT_SETTINGS, ...remote, ...getSettings() };
      uni.setStorageSync(SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch { /* 服务器不可用时继续用本地设置 */ }
  return getSettings();
}

/* ============================================================
   日记
   ============================================================ */
export async function allEntries({ includeDeleted = false } = {}) {
  if (includeDeleted) {
    const live = await entriesApi.list();
    const gone = await entriesApi.trash();
    return [...live, ...gone].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  const list = await entriesApi.list();
  return list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export async function getEntry(id) {
  try { return await entriesApi.get(id); }
  catch (err) { if (err?.status === 404) return null; throw err; }
}

export async function getEntryByDate(date, { includeDeleted = false } = {}) {
  if (includeDeleted) {
    const all = await allEntries({ includeDeleted: true });
    return all.find(e => e.date === date) || null;
  }
  try { return await entriesApi.getByDate(date); }
  catch (err) { if (err?.status === 404) return null; throw err; }
}

export async function putEntry(entry) {
  // 产品约束：不能新建未来日期的日记（界面已拦，这里兜底）
  if (entry?.date && entry.date > todayStr()) {
    const existing = await getEntry(entry.id);
    if (!existing) throw new Error('不能为还没到的日期写日记');
  }
  const payload = { ...entry, schemaVersion: entry.schemaVersion ?? SCHEMA_VERSION };
  try {
    return await entriesApi.put(payload);
  } catch (err) {
    if (err?.message?.includes('这一天已经有一篇')) {
      throw new Error('这一天已经有一篇日记了，请直接编辑那篇');
    }
    throw err;
  }
}

export async function softDelete(id) { await entriesApi.remove(id); }
export async function restore(id) { return await entriesApi.restore(id); }
export async function hardDelete(id) { await entriesApi.hardRemove(id); }

export async function purgeExpired(days = 30) { return await entriesApi.purgeExpired(days); }

export async function deletedEntries() {
  const list = await entriesApi.trash();
  return list.sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : a.deletedAt > b.deletedAt ? -1 : 0));
}

/** 清理空壳日记（点开日期却没写内容就落盘的条目） */
export async function purgeEmptyEntries() {
  try { return await entriesApi.purgeEmpty(); }
  catch { return 0; }
}

/* ============================================================
   附件
   ============================================================ */
/**
 * 上传附件。
 * source 可以是 dataURL（页面已压缩好），也可以是本地文件路径。
 * meta 必须带 entry_id —— 附件表对日记有外键。
 */
export async function putAttachment(id, source, meta = {}) {
  return await attachmentsApi.upload({ id, ...meta }, source);
}

export async function getAttachment(id) {
  try {
    const d = await attachmentsApi.download(id);
    return { id, mime: d.mime, dataUrl: `data:${d.mime || 'image/jpeg'};base64,${d.data_base64}` };
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export async function deleteAttachment(id) { await attachmentsApi.remove(id); }
export async function attachmentCount() { return await attachmentsApi.count(); }

/* ============================================================
   导入 / 导出
   ============================================================ */
export async function exportSnapshot({ from, to } = {}) {
  const list = await allEntries({ includeDeleted: false });
  const filtered = list.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  const atts = [];
  for (const e of filtered) {
    for (const a of e.attachments || []) {
      const rec = await getAttachment(a.id);
      if (rec?.dataUrl) atts.push({ id: a.id, mime: rec.mime, data: rec.dataUrl });
    }
  }
  return {
    app: 'diary',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    entries: filtered,
    attachments: atts,
  };
}

export async function importSnapshot(snapshot, mode = 'merge') {
  if (!snapshot || snapshot.app !== 'diary' || !Array.isArray(snapshot.entries)) {
    throw new Error('这不是有效的日记备份文件');
  }
  const today = todayStr();
  let added = 0, updated = 0, skipped = 0, skippedFuture = 0;
  const backup = { entries: [], attachments: [] };

  for (const e of snapshot.entries) {
    if (e.date > today) { skippedFuture++; continue; }
    const old = await getEntry(e.id);
    if (old) backup.entries.push(old);
    if (old && mode === 'merge' && old.updatedAt > e.updatedAt) { skipped++; continue; }
    if (old) { await putEntry({ ...old, ...e }); updated++; }
    else { await putEntry(e); added++; }
  }
  return { added, updated, skipped, skippedFuture, backup };
}

export async function rollbackImport(backup) {
  if (!backup) return;
  for (const e of backup.entries || []) {
    try { await putEntry(e); } catch { /* ignore */ }
  }
}

/* ============================================================
   条目工厂
   ============================================================ */
export function newEntry(date = todayStr()) {
  const now = new Date().toISOString();
  return {
    id: uid(),
    date,
    title: `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`,
    mood: { score: undefined, tags: [] },
    happy: [],
    unhappy: [],
    reflection: '',
    improvements: [],
    gains: [],
    tags: [],
    attachments: [],
    templateId: 'standard5',
    completed: false,
    completedAt: null,
    starred: false,
    wordCount: 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: undefined,
    syncVersion: 0,
    schemaVersion: SCHEMA_VERSION,
  };
}

export function countWords(entry) {
  const parts = [
    entry.title || '',
    ...(entry.happy || []),
    ...(entry.unhappy || []),
    entry.reflection || '',
    ...(entry.gains || []),
    ...(entry.improvements || []).map(i => i.content || ''),
  ];
  return parts.join('').replace(/\s/g, '').length;
}

/** 内容判定（与 002 一致，转出去给页面用） */
export { hasContent };

/* ============================================================
   导出为文本
   ============================================================ */
export function toMarkdown(entriesList) {
  const lines = [`# 日记导出`, '', `导出时间：${new Date().toLocaleString('zh-CN')}`, ''];
  for (const e of entriesList) {
    lines.push(`## ${e.date} ${e.title || ''}`.trim());
    if (e.mood?.score) lines.push(`心情：${e.mood.score}/5${e.mood.tags?.length ? `（${e.mood.tags.join('、')}）` : ''}`);
    if (e.happy?.length) { lines.push('', '**开心的事**'); e.happy.forEach(x => lines.push(`- ${x}`)); }
    if (e.unhappy?.length) { lines.push('', '**不开心的事**'); e.unhappy.forEach(x => lines.push(`- ${x}`)); }
    if (e.reflection) { lines.push('', '**反思**', e.reflection); }
    if (e.improvements?.length) {
      lines.push('', '**改进**');
      e.improvements.forEach(i => lines.push(`- [${i.status === 'done' ? 'x' : ' '}] ${i.content}`));
    }
    if (e.gains?.length) { lines.push('', '**收获**'); e.gains.forEach(x => lines.push(`- ${x}`)); }
    if (e.tags?.length) lines.push('', `标签：${e.tags.join(' ')}`);
    lines.push('', '---', '');
  }
  return lines.join('\n');
}

export function toPlainText(entriesList) {
  const lines = [`日记导出  ${new Date().toLocaleString('zh-CN')}`, ''];
  for (const e of entriesList) {
    lines.push(`${e.date}  ${e.title || ''}`.trim());
    if (e.mood?.score) lines.push(`心情：${e.mood.score}/5`);
    if (e.happy?.length) { lines.push('开心：'); e.happy.forEach(x => lines.push(`  · ${x}`)); }
    if (e.unhappy?.length) { lines.push('不开心：'); e.unhappy.forEach(x => lines.push(`  · ${x}`)); }
    if (e.reflection) lines.push(`反思：${e.reflection}`);
    if (e.improvements?.length) { lines.push('改进：'); e.improvements.forEach(i => lines.push(`  · [${i.status === 'done' ? '√' : ' '}] ${i.content}`)); }
    if (e.gains?.length) { lines.push('收获：'); e.gains.forEach(x => lines.push(`  · ${x}`)); }
    if (e.tags?.length) lines.push(`标签：${e.tags.join(' ')}`);
    lines.push('');
  }
  return lines.join('\n');
}
