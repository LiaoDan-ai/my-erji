/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

import { PBKDF2_ITERATIONS, derivePassword, randomSalt, safeEqual } from '../core/crypto.js';
import { clear, confirmSheet, h, sheet, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { allEntries, attachmentCount, clearAllData, exportSnapshot, getSettings, importSnapshot, setSettings, toMarkdown, toPlainText } from '../core/store.js';
import { APP_BUILD, APP_VERSION } from '../core/version.js';
import { rescheduleReminders, sendTestNotification } from '../domain/reminders.js';
import { accountGroup } from './account.js';
/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */





/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */




/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */



/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */


/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   views/settings.js —— 我的（设置）
   索引页按设计稿分组，条目跳转到子页（?sub=xxx）
   ============================================================ */

/* ============================================================
   索引页
   ============================================================ */
export function SettingsView(ctx) {
  async function mount(container) {
    clear(container);
    const s = getSettings();

    /* —— 账号 —— */
    container.appendChild(accountGroup(ctx));

    /* —— 写作 —— */
    const writing = h('div', { class: 'rows' });
    writing.appendChild(navRow('提醒设置', s.reminderEnabled ? `每天 ${s.reminderTime}` : '已关闭', () => go('reminder')));
    writing.appendChild(navRow('模板与提示语', templateLabel(s.templateId), () => go('template')));
    writing.appendChild(navRow('标签管理', `${(await allEntries()).length ? countTags(ctx) : 0} 个标签`, () => ctx.navigate('#/tags')));
    container.appendChild(group('写作', writing));

    /* —— 外观与隐私 —— */
    const look = h('div', { class: 'rows' });
    look.appendChild(navRow('外观（主题与字号）', `${themeLabel(s.theme)} · ${fontLabel(s.fontScale)}`, () => go('appearance')));
    look.appendChild(navRow('隐私锁（本地 PIN）', s.privacyLockEnabled ? '已开启' : '未开启', () => go('privacy')));
    container.appendChild(group('外观与隐私', look));

    /* —— 数据 —— */
    const data = h('div', { class: 'rows' });
    data.appendChild(navRow('导出与导入', 'Markdown / JSON / TXT', () => go('data')));
    data.appendChild(h('div', { class: 'row' },
      h('div', { class: 'row-main' }, h('div', { class: 'row-title', text: '云同步' })),
      h('div', { class: 'row-value', text: 'V1.2 即将上线' })
    ));
    container.appendChild(group('数据', data));

    /* —— 关于 —— */
    const about = h('div', { class: 'rows' });
    about.appendChild(navRow('关于、隐私政策与反馈', `v${APP_VERSION}`, () => go('about')));
    container.appendChild(group('关于', about));

    function go(sub) { ctx.navigate(`#/settings?sub=${sub}`); }
  }

  return { title: '我的', subtitle: '', mount };
}

/* ============================================================
   子页面
   ============================================================ */
export function SettingsSubView(ctx) {
  const sub = ctx.getParam('sub') || 'about';

  async function mount(container) {
    clear(container);
    const s = getSettings();

    if (sub === 'reminder') return renderReminder(container, s, ctx);
    if (sub === 'template') return renderTemplate(container, s, ctx);
    if (sub === 'appearance') return renderAppearance(container, s, ctx);
    if (sub === 'privacy') return renderPrivacy(container, s, ctx);
    if (sub === 'data') return renderData(container, s, ctx);
    return renderAbout(container, s, ctx);
  }

  return { title: SUB_TITLES[sub] || '设置', subtitle: '', mount, bare: false };
}

const SUB_TITLES = {
  reminder: '提醒设置', template: '模板与提示语', appearance: '外观',
  privacy: '隐私锁', data: '导出与导入', about: '关于',
};

/* —— 提醒 —— */
/** 提醒子页的倒计时定时器（离开页面时清理） */
let _reminderCleanup = null;

function renderReminder(container, s, ctx) {
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  const status = reminderStatus(s, perm);
  // 倒计时每分钟走一次，保证「约 X 分钟后」不会过时
  const ticker = setInterval(() => status.refresh(), 60000);
  const timeInput = h('input', {
    class: 'input input-sm', type: 'time', value: s.reminderTime,
    onchange: e => {
      setSettings({ reminderTime: e.target.value });
      rescheduleReminders();      // 立刻重排，并补一次「已经到点」的检查
      status.refresh();           // 状态面板同步刷新（下次提醒时间要跟着变）
      toast('提醒时间已更新');
      ctx.refresh();
    },
  });
  const textInput = h('input', {
    class: 'input', type: 'text', value: s.reminderText,
    oninput: e => setSettings({ reminderText: e.target.value }),
  });

  const card = h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '每日提醒' })),
    h('label', { class: 'switch' },
      h('div', {},
        h('div', { class: 'switch-text', text: '开启每日提醒' }),
        h('div', { class: 'switch-hint', text: '到点提醒你写今天的日记' })
      ),
      h('input', { type: 'checkbox', checked: s.reminderEnabled, onchange: e => { setSettings({ reminderEnabled: e.target.checked }); ctx.refresh(); } }),
      h('span', { class: 'switch-track' })
    ),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: '提醒时间' }), timeInput),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: '提醒文案' }), textInput),
    status,
    perm === 'unsupported'
      ? h('p', { class: 'chart-sub', text: '当前浏览器不支持系统通知，应用内提醒仍然有效。' })
      : perm === 'denied'
        ? h('p', { class: 'chart-sub', text: '系统通知已被拒绝。在浏览器设置里允许本站通知后即可收到提醒。' })
        : h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button', text: '测试一条通知',
            onclick: () => {
              if (!('Notification' in window)) { toast('这个浏览器不支持系统通知', 'warn'); return; }
              if (Notification.permission === 'default') {
                Notification.requestPermission().then(p => {
                  if (p === 'granted') { sendTestNotification(s.reminderText); toast('已发送一条测试通知'); }
                  else toast('没有拿到通知权限，应用内横幅仍然会提醒你', 'warn');
                  status.refresh();          // 权限状态变了，刷新状态面板
                });
              } else if (Notification.permission === 'granted') {
                sendTestNotification(s.reminderText);
                toast('已发送一条测试通知');
              } else {
                toast('系统通知已被拒绝，应用内横幅仍然会提醒你', 'warn');
              }
            },
          }),
    h('label', { class: 'switch' },
      h('div', {},
        h('div', { class: 'switch-text', text: '每周周报提醒' }),
        h('div', { class: 'switch-hint', text: '周五提醒你看看这一周' })
      ),
      h('input', { type: 'checkbox', checked: s.weeklyReportEnabled, onchange: e => { setSettings({ weeklyReportEnabled: e.target.checked }); ctx.refresh(); } }),
      h('span', { class: 'switch-track' })
    ),
    h('p', { class: 'chart-stat', text: '说明：网页应用在后台的推送能力受浏览器限制（iOS 需先「添加到主屏幕」，微信内置浏览器基本收不到）。应用打开时的提醒条始终可靠。' })
  );
  container.appendChild(card);
  clearInterval(_reminderCleanup);
  _reminderCleanup = ticker;
}

/* —— 模板 —— */
function renderTemplate(container, s, ctx) {
  const templateSel = h('select', { class: 'select', 'aria-label': '模板', onchange: e => { setSettings({ templateId: e.target.value }); toast('新日记将使用该模板'); } },
    h('option', { value: 'standard5', text: '标准五格（开心 / 不开心 / 反思 / 改进 / 收获）' }),
    h('option', { value: 'simple3', text: '极简三格（开心 / 不开心 / 收获）' }),
    h('option', { value: 'free', text: '自由写作' }),
    h('option', { value: 'gratitude', text: '感恩日记（今日三件好事）' })
  );
  templateSel.value = s.templateId;

  container.appendChild(h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '日记模板' })),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: '新建日记时使用' }), templateSel),
    h('label', { class: 'switch' },
      h('div', {},
        h('div', { class: 'switch-text', text: '显示引导提问' }),
        h('div', { class: 'switch-hint', text: '在空白处给一句提示' })
      ),
      h('input', { type: 'checkbox', checked: s.promptsEnabled, onchange: e => setSettings({ promptsEnabled: e.target.checked }) }),
      h('span', { class: 'switch-track' })
    ),
    h('label', { class: 'switch' },
      h('div', {},
        h('div', { class: 'switch-text', text: '提问轮换' }),
        h('div', { class: 'switch-hint', text: '每次换一句问法' })
      ),
      h('input', { type: 'checkbox', checked: s.promptRotationEnabled, onchange: e => setSettings({ promptRotationEnabled: e.target.checked }) }),
      h('span', { class: 'switch-track' })
    )
  ));
}

/* —— 外观 —— */
function renderAppearance(container, s, ctx) {
  const themeSel = h('select', { class: 'select', 'aria-label': '主题', onchange: e => { setSettings({ theme: e.target.value }); applyTheme(); ctx.refresh(); } },
    h('option', { value: 'system', text: '跟随系统' }),
    h('option', { value: 'light', text: '浅色' }),
    h('option', { value: 'dark', text: '深色' })
  );
  themeSel.value = s.theme;
  const fontSel = h('select', { class: 'select', 'aria-label': '字号', onchange: e => { setSettings({ fontScale: e.target.value }); applyTheme(); } },
    h('option', { value: 'sm', text: '小' }),
    h('option', { value: 'md', text: '标准' }),
    h('option', { value: 'lg', text: '大' }),
    h('option', { value: 'xl', text: '特大' })
  );
  fontSel.value = s.fontScale;

  container.appendChild(h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '外观' })),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: '主题' }), themeSel),
    h('div', { class: 'field' }, h('span', { class: 'field-label', text: '正文字号' }), fontSel)
  ));
}

/* —— 隐私锁 —— */
function renderPrivacy(container, s, ctx) {
  container.appendChild(h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '隐私锁（本地 PIN）' })),
    h('p', { class: 'chart-sub', style: { marginBottom: '14px' }, text: '离开 1 分钟后回来需要输入 4–6 位数字。密码只存在这台设备上，无法找回。' }),
    h('label', { class: 'switch' },
      h('div', {},
        h('div', { class: 'switch-text', text: '开启隐私锁' }),
        h('div', { class: 'switch-hint', text: s.privacyLockEnabled ? '已开启' : '未开启' })
      ),
      h('input', {
        type: 'checkbox', checked: s.privacyLockEnabled,
        onchange: async e => {
          if (e.target.checked) {
            const ok = await askPin();
            if (!ok) { e.target.checked = false; return; }
          } else {
            setSettings({ privacyLockEnabled: false, pinHash: null, pinSalt: null });
          }
          ctx.refresh();
        },
      }),
      h('span', { class: 'switch-track' })
    ),
    s.privacyLockEnabled ? h('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', text: '修改密码',
      onclick: async () => { if (await askPin('修改密码')) toast('密码已更新'); },
    }) : null
  ));
}

/* —— 数据 —— */
function renderData(container, s, ctx) {
  const note = h('p', { class: 'chart-sub', text: '正在统计占用…' });

  container.appendChild(h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '导出备份' })),
    h('p', { class: 'chart-sub', style: { marginBottom: '12px' }, text: '导出文件直接生成在这台设备上，不经服务器。' }),
    h('div', { class: 'stack' },
      exportBtn('Markdown（.md）', '人可读，适合打印或分享', async () => {
        const list = await allEntries();
        download('diary-' + todayTag() + '.md', await toMarkdown(list), 'text/markdown');
      }),
      exportBtn('JSON（.json）', '完整备份，可再导入恢复', async () => {
        const snap = await exportSnapshot();
        download('diary-' + todayTag() + '.json', JSON.stringify(snap, null, 2), 'application/json');
      }),
      exportBtn('纯文本（.txt）', '最简单的存档', async () => {
        const list = await allEntries();
        download('diary-' + todayTag() + '.txt', await toPlainText(list), 'text/plain');
      })
    ),
    h('div', { class: 'chart-head', style: { marginTop: '24px' } }, h('div', { class: 'chart-title', text: '导入恢复' })),
    h('button', {
      class: 'btn btn-ghost btn-block', type: 'button', text: '选择 JSON 备份文件',
      onclick: () => doImport(ctx),
    }),
    note
  ));

  (async () => {
    try {
      const all = await allEntries({ includeDeleted: true });
      const n = await attachmentCount();
      const words = all.reduce((s2, e) => s2 + (e.wordCount || 0), 0);
      note.textContent = `共 ${all.length} 篇 · ${words.toLocaleString('zh-CN')} 字 · ${n} 张图片`;
    } catch { note.textContent = '占用统计不可用'; }
  })();
}

function exportBtn(title, sub, onClick) {
  return h('button', { class: 'row', type: 'button', style: { width: '100%' }, onclick: async () => { await onClick(); toast('导出完成'); } },
    h('div', { class: 'row-main' },
      h('div', { class: 'row-title', text: title }),
      h('div', { class: 'row-sub', text: sub })
    ),
    icon('down', 18, 'row-chev')
  );
}

function doImport(ctx) {
  const input = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const snap = JSON.parse(await file.text());
      const body = h('div', {},
        h('p', { class: 'row-sub', style: { marginBottom: '14px' }, text: `备份包含 ${snap.entries?.length || 0} 篇日记。` }),
        radioGroup([
          { value: 'merge', label: '合并（同名保留较新的）', checked: true },
          { value: 'replace', label: '覆盖（先清空现有数据）' },
        ])
      );
      sheet({
        title: '导入恢复',
        body,
        actions: [
          { label: '取消', kind: 'btn-ghost' },
          {
            label: '开始导入', kind: 'btn',
            onClick: async () => {
              const mode = body.querySelector('input[name="importmode"]:checked')?.value || 'merge';
              try {
                const res = await importSnapshot(snap, mode);
                const future = res.skippedFuture ? ` · 未来日期 ${res.skippedFuture} 条未导入` : '';
                toast(`导入完成：新增 ${res.added} · 更新 ${res.updated} · 跳过 ${res.skipped}${future}`);
                ctx.refresh();
                ctx.navigate('#/today');
              } catch (err) {
                toast('导入失败：' + (err.message || '文件格式不正确'), 'warn');
              }
            },
          },
        ],
      });
    } catch {
      toast('这个文件读不出来，请确认是本应用导出的 JSON 备份', 'warn');
    }
  });
  input.click();
}

function radioGroup(options) {
  return h('div', { class: 'stack' }, options.map(o =>
    h('label', { class: 'radio-row' },
      h('input', { type: 'radio', name: 'importmode', value: o.value, checked: !!o.checked }),
      h('span', { text: o.label })
    )
  ));
}

/* —— 关于 —— */
function renderAbout(container, s, ctx) {
  container.appendChild(h('section', { class: 'chart-card' },
    h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '日记本' })),
    h('p', { class: 'chart-sub', text: `版本 ${APP_VERSION}（${APP_BUILD}） · 本地优先的个人复盘工具` }),
    h('p', { class: 'chart-stat', style: { lineHeight: '1.8' }, text: '你的日记与账号都只保存在这台设备上，不联网、不上传、没有第三方统计。请定期用「导出与导入」备份一份，换设备或清理浏览器数据时日记才不会丢。' }),
    h('div', { class: 'chart-head', style: { marginTop: '20px' } }, h('div', { class: 'chart-title', text: '清空所有数据' })),
    h('button', {
      class: 'btn btn-danger btn-block', type: 'button', text: '清空这台设备上的全部数据',
      onclick: async () => {
        const ok = await confirmSheet({
          title: '清空所有数据？',
          message: '所有日记、附件与设置都会被删除，无法恢复。建议先导出备份。',
          confirmLabel: '清空', danger: true,
        });
        if (!ok) return;
        await clearAllData();
        toast('数据已清空');
        ctx.navigate('#/today');
        ctx.refresh();
      },
    })
  ));
}

/* ============================================================
   小组件
   ============================================================ */
function group(label, rowsEl) {
  return h('section', { class: 'set-group' },
    h('div', { class: 'group-label', text: label }),
    rowsEl
  );
}

function navRow(title, value, onClick) {
  return h('button', { class: 'row', type: 'button', onclick: onClick },
    h('div', { class: 'row-main' }, h('div', { class: 'row-title', text: title })),
    value ? h('div', { class: 'row-value', text: value }) : null,
    icon('chevron', 16, 'row-chev')
  );
}

function templateLabel(id) {
  return { standard5: '标准五格', simple3: '极简三格', free: '自由写作', gratitude: '感恩日记' }[id] || '标准五格';
}
function themeLabel(t) {
  return { system: '跟随系统', light: '浅色', dark: '深色' }[t] || '跟随系统';
}
function fontLabel(f) {
  return { sm: '小', md: '标准', lg: '大', xl: '特大' }[f] || '标准';
}
function countTags(ctx) {
  const set = new Set();
  for (const e of ctx.entries) for (const t of e.tags || []) set.add(t);
  return set.size;
}

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function todayTag() { return new Date().toISOString().slice(0, 10); }

/* ============================================================
   PIN 锁（与应用锁共用同一套派生算法）
   ============================================================ */
export async function askPin(title = '设置密码') {
  if (!globalThis.crypto?.subtle) {
    toast('当前环境不支持加密运算（需要 https 或 localhost），应用锁不可用', 'warn');
    return false;
  }
  return new Promise(resolve => {
    const input = h('input', { class: 'input', type: 'password', inputmode: 'numeric', placeholder: '4–6 位数字', maxlength: '6' });
    const err = h('p', { class: 'row-sub', style: { color: 'var(--critical)', minHeight: '18px' } });
    sheet({
      title,
      body: h('div', {},
        h('p', { class: 'row-sub', style: { marginBottom: '12px' }, text: '密码只保存在这台设备上，无法找回。忘了只能清空数据。' }),
        input, err),
      actions: [
        { label: '取消', kind: 'btn-ghost', onClick: () => resolve(false) },
        {
          label: '确定', kind: 'btn',
          onClick: async () => {
            const v = input.value.trim();
            if (!/^\d{4,6}$/.test(v)) { err.textContent = '请输入 4–6 位数字'; return false; }
            await setPin(v);
            resolve(true);
          },
        },
      ],
      onClose: () => resolve(false),
    });
  });
}

export async function setPin(pin) {
  const salt = randomSalt(16);
  const hash = await derivePassword(pin, salt, PBKDF2_ITERATIONS);
  setSettings({ pinHash: hash, pinSalt: salt, privacyLockEnabled: true });
}

export async function verifyPin(pin) {
  const s = getSettings();
  if (!s.pinHash || !s.pinSalt) return true;
  const hash = await derivePassword(String(pin || ''), s.pinSalt, PBKDF2_ITERATIONS);
  return safeEqual(hash, s.pinHash);
}

export function applyTheme() {
  const s = getSettings();
  if (s.theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = s.theme;
  document.documentElement.dataset.fontscale = s.fontScale || 'md';
}


/* ============================================================
   提醒状态说明：当前是否开启、下次什么时候提醒、能不能收到
   ============================================================ */
function reminderStatus(s, perm) {
  const box = h('div', { class: 'remind-status' });

  /** 重绘状态面板（提醒时间、权限、开关变化后调用） */
  function refresh() {
    clear(box);
    const now = getSettings();
    const p = ('Notification' in window) ? Notification.permission : 'unsupported';
    const next = nextReminderAt(now.reminderTime);
    const rows = [
      ['当前状态', now.reminderEnabled ? '已开启' : '已关闭'],
      ['提醒时间', now.reminderTime],
      ['下次提醒', now.reminderEnabled ? next.text : '—'],
    ];
    if (p === 'granted') rows.push(['通知权限', '已授权（应用在后台也能收到）']);
    else if (p === 'denied') rows.push(['通知权限', '已拒绝（仅应用内横幅）']);
    else rows.push(['通知权限', '未授权（仅应用内横幅）']);

    box.appendChild(h('div', { class: 'remind-status-title', text: '提醒状态' }));
    rows.forEach(([k, v]) => box.appendChild(h('div', { class: 'remind-status-row' },
      h('span', { class: 'remind-status-key', text: k }),
      h('span', { class: 'remind-status-val', text: v })
    )));
    box.appendChild(h('p', { class: 'remind-status-note', text: '网页应用没有后台推送服务器：应用关闭或浏览器被杀掉时收不到提醒。授权系统通知后，即使切到别的标签页也能收到；否则需要应用开着，才会在页面顶部出现横幅。' }));
  }

  refresh();
  box.refresh = refresh;
  return box;
}

/** 下次提醒的时间描述 */
function nextReminderAt(hhmm) {
  const [h, m] = String(hhmm || '22:00').split(':').map(Number);
  const now = new Date();
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  let when;
  if (target > now) {
    when = '今天 ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  } else {
    target.setDate(target.getDate() + 1);
    when = '明天 ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }
  const mins = Math.round((target - now) / 60000);
  return { when, text: when + '（约 ' + (mins >= 60 ? Math.floor(mins / 60) + ' 小时 ' + (mins % 60) + ' 分' : mins + ' 分钟') + '后）' };
}
