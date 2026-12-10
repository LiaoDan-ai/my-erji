/* ============================================================
   core/store.js —— 数据访问层

   V1.2：数据放在服务端（MySQL），前端通过 005.后端开发 的 API 读写。
        本地只保留偏好设置（localStorage），并与服务器同步。

   函数签名与 V1.0.1（IndexedDB 版）保持一致，
   所以各个视图不用改调用方式，只换了一层实现。

   —— 访客模式已取消 ——
   没有账号就没有数据可看，路由层会强制跳登录页。
   ============================================================ */

import { attachments as attachmentsApi, entries as entriesApi, settingsApi } from './api.js';
import { todayStr } from './util.js';

const SCHEMA_VERSION = 1;
const SETTINGS_KEY = 'diary.settings.v1';

/* ============================================================
   作用域
   服务端是「一号一库」（每个账号独立 schema），
   前端不再需要按 userId 切本地库，只保留这个接口给兼容代码用。
   ============================================================ */
let scope = { type: 'user', userId: null };

export function setScope(next) {
  scope = next || { type: 'user', userId: null };
  return scope;
}
export function getScope() { return scope; }
export function activeDbName() { return 'server'; }

/* ============================================================
   条目
   ============================================================ */

/** 全部日记（默认按日期倒序，与旧实现一致）。 */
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
  try {
    return await entriesApi.get(id);
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export async function getEntryByDate(date, { includeDeleted = false } = {}) {
  if (includeDeleted) {
    const all = await allEntries({ includeDeleted: true });
    return all.find(e => e.date === date) || null;
  }
  try {
    return await entriesApi.getByDate(date);
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

/** 彻底删除（不进回收站）。 */
export async function hardDelete(id) {
  await entriesApi.hardRemove(id);
  return true;
}

export async function putEntry(entry) {
  // 产品约束：不能**新建**未来日期的日记（界面已拦，这里兜底）。
  // 已经存在的历史数据（加限制之前写的）继续允许修改，否则用户会被自己的旧数据锁死。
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

export async function softDelete(id) {
  await entriesApi.remove(id);
}

export async function restore(id) {
  return await entriesApi.restore(id);
}

/** 回收站：保留 N 天后彻底清除。 */
export async function purgeExpired(days = 30) {
  return await entriesApi.purgeExpired(days);
}

export async function deletedEntries() {
  const list = await entriesApi.trash();
  return list.sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : a.deletedAt > b.deletedAt ? -1 : 0));
}

/* ============================================================
   附件
   ============================================================ */
export async function putAttachment(id, blob, meta = {}) {
  await attachmentsApi.upload({ id, ...meta }, blob);
}
export async function getAttachment(id) {
  try {
    const { blob, mime } = await attachmentsApi.download(id);
    return { id, blob, mime };
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}
export async function deleteAttachment(id) {
  await attachmentsApi.remove(id);
}
export async function attachmentCount() {
  return await attachmentsApi.count();
}

/* ============================================================
   设置
   本地存一份（秒开），同时异步同步到服务端（换设备能带走）。
   ============================================================ */
const DEFAULT_SETTINGS = {
  reminderEnabled: true,
  reminderTime: '22:00',
  reminderText: '今天还没写日记，花 3 分钟回顾一下吧',
  weeklyReportEnabled: true,
  weeklyReportTime: '20:00',
  weeklyReportDay: 5, // 周五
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
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function setSettings(patch) {
  const next = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch (err) {
    throw new Error('设置保存失败：浏览器存储空间不足');
  }
  // 同步到服务端（失败不打扰用户，本地已经有副本）
  settingsApi.put(patch).catch(() => {});
  return next;
}

export function resetSettings() {
  localStorage.removeItem(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS };
}

/** 从服务端拉设置，覆盖本地（登录后调用）。 */
export async function pullSettingsFromServer() {
  try {
    const remote = await settingsApi.get();
    if (remote && Object.keys(remote).length) {
      const merged = { ...DEFAULT_SETTINGS, ...remote, ...getSettings() };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch {
    /* 服务器不可用时继续用本地设置 */
  }
  return getSettings();
}

/* ============================================================
   数据清理
   ============================================================ */

/** 清理"空壳日记"：点开日期却没写任何内容就落盘的条目。 */
export async function purgeEmptyEntries() {
  return await entriesApi.purgeEmpty();
}

/** 列出本机所有日记相关的数据库 —— 服务端版没有本地库，返回空。 */
export async function listDiaryDatabases() {
  return [];
}

/** 终极重置：清空本地缓存（服务端数据由账号删除接口处理）。 */
export async function wipeEverything() {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith('diary.')) localStorage.removeItem(k);
  }
  for (const k of Object.keys(sessionStorage)) {
    if (k.startsWith('diary.')) sessionStorage.removeItem(k);
  }
  return 0;
}

/** 清空当前账号的全部日记（设置页「清空数据」用）。 */
export async function clearAllData() {
  const all = await allEntries({ includeDeleted: true });
  for (const e of all) {
    await hardDelete(e.id).catch(() => {});
  }
  return all.length;
}

/* —— 条目工厂 —— */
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

function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ============================================================
   导出 / 导入
   ============================================================ */
export async function exportSnapshot({ from, to } = {}) {
  const list = await allEntries({ includeDeleted: false });
  const filtered = list.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  const atts = [];
  for (const e of filtered) {
    for (const a of e.attachments || []) {
      const rec = await getAttachment(a.id);
      if (rec?.blob) {
        atts.push({ id: a.id, mime: rec.mime, data: await blobToDataURL(rec.blob) });
      }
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

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function dataURLToBlob(url) {
  const [head, b64] = String(url).split(',');
  const mime = /:(.*?);/.exec(head)?.[1] || 'application/octet-stream';
  const bin = atob(b64 || '');
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export async function importSnapshot(snapshot, mode = 'merge') {
  if (!snapshot || snapshot.app !== 'diary' || !Array.isArray(snapshot.entries)) {
    throw new Error('这不是有效的日记备份文件');
  }
  const today = todayStr();
  let added = 0, updated = 0, skipped = 0, skippedFuture = 0;

  // 先备份被覆盖的旧条目，出错可以回滚
  const backup = { entries: [], attachments: [] };
  for (const e of snapshot.entries) {
    const old = await getEntry(e.id);
    if (old) backup.entries.push(old);
  }

  for (const e of snapshot.entries) {
    if (e.date > today) { skippedFuture++; continue; }
    const old = await getEntry(e.id);
    if (old && mode === 'merge' && old.updatedAt > e.updatedAt) { skipped++; continue; }
    if (old) {
      await putEntry({ ...old, ...e });
      updated++;
    } else {
      await putEntry(e);
      added++;
    }
    for (const a of e.attachments || []) {
      const att = (snapshot.attachments || []).find(x => x.id === a.id);
      if (!att?.data) continue;
      try {
        await putAttachment(a.id, dataURLToBlob(att.data), { mime: att.mime });
        backup.attachments.push({ id: a.id, data: att.data, mime: att.mime });
      } catch { /* 忽略 */ }
    }
  }
  return { added, updated, skipped, skippedFuture, backup };
}

export async function rollbackImport(backup) {
  if (!backup) return;
  for (const e of backup.entries || []) {
    try { await putEntry(e); } catch { /* 忽略 */ }
  }
  for (const a of backup.attachments || []) {
    try { await putAttachment(a.id, dataURLToBlob(a.data), { mime: a.mime }); } catch { /* 忽略 */ }
  }
}

/* —— 导出为文本 —— */
export async function toMarkdown(entries) {
  const lines = [`# 日记导出`, '', `导出时间：${new Date().toLocaleString('zh-CN')}`, ''];
  for (const e of entries) {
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

export async function toPlainText(entries) {
  const lines = [`日记导出  ${new Date().toLocaleString('zh-CN')}`, ''];
  for (const e of entries) {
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
