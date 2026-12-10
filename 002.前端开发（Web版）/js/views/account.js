/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

import { confirmSheet, h, sheet, toast } from '../core/dom.js';
import { icon } from '../core/icons.js';
import { changePassword, getUserById, login, regenerateRecoveryCode, register, renameAccount, verifyCurrentPassword } from '../domain/account.js';
/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */





/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */




/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */



/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */


/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/account.js —— 「我的 › 账号」卡片与操作
   本地账号：用户名 + 密码，注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   账号卡片（设计稿：头像 + 身份说明 + 右侧操作）
   ============================================================ */
export function accountGroup(ctx) {
  const user = ctx.getUser();

  if (!user) {
    const card = h('div', { class: 'account-card' },
      h('div', { class: 'account-avatar', text: '访' }),
      h('div', { class: 'account-mini' },
        h('div', { class: 'account-name', text: '未登录' }),
        h('div', { class: 'account-sub', text: '登录后才能查看和记录日记' })
      ),
      h('button', { class: 'btn btn-accent btn-sm', type: 'button', text: '去登录', onclick: () => ctx.navigate('#/login') })
    );
    return card;
  }

  const card = h('div', { class: 'account-card' },
    h('div', { class: 'account-avatar', text: user.username.slice(0, 1) }),
    h('div', { class: 'account-mini' },
      h('div', { class: 'account-name', text: user.username }),
      h('div', { class: 'account-sub', text: '本地账号 · 仅存于这台设备' })
    ),
    h('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', text: '管理',
      onclick: () => ctx.navigate('#/settings?sub=account'),
    })
  );
  return card;
}

/* ============================================================
   账号子页（#/settings?sub=account）
   ============================================================ */
export function accountSubView(ctx) {
  const user = ctx.getUser();

  async function mount(container) {
    const rows = h('div', { class: 'rows' });

    if (!user) {
      container.appendChild(h('section', { class: 'chart-card' },
        h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '账号' })),
        h('p', { class: 'chart-sub', text: '登录后才能查看和记录日记。' }),
        h('button', { class: 'btn btn-accent btn-block', type: 'button', text: '去登录', onclick: () => ctx.navigate('#/login') }),
        h('button', { class: 'btn btn-ghost btn-block', type: 'button', text: '注册新账号', onclick: () => ctx.navigate('#/register') })
      ));
      return;
    }

    rows.appendChild(rowBtn('修改用户名', '当前：' + user.username, async () => {
      const next = await promptText('修改用户名', '新的用户名', user.username);
      if (!next) return;
      const res = await renameAccount(user.id, next);
      if (!res.ok) { toast(res.error, 'warn'); return; }
      // 先更新内存里的当前用户，再重绘——否则界面还显示旧名字
      ctx.patchUser({ username: res.user.username });
      toast('用户名已修改');
      ctx.navigate('#/settings?sub=account');
    }));
    rows.appendChild(rowBtn('修改密码', '需要先验证当前密码', async () => {
      if (await changePasswordFlow(user)) { toast('密码已修改'); ctx.refresh(); }
    }));
    rows.appendChild(rowBtn('重新生成恢复码', '忘记密码时用它重置', async () => {
      if (await recoveryCodeFlow(user)) toast('新的恢复码已生成');
    }));
    rows.appendChild(rowBtn('退出登录', '退出后需要密码才能再次打开', async () => {
      await ctx.clearUser();
      toast('已退出登录');
    }, true));
    rows.appendChild(rowBtn('注销账号并删除数据', '删除账号与服务端的全部日记、附件', async () => {
      const ok = await confirmSheet({
        title: '注销账号并删除全部数据？',
        message: '账号和服务器上的日记、附件会被全部删除，无法恢复。建议先导出备份。',
        confirmLabel: '全部删除', danger: true,
      });
      if (!ok) return;
      const pass = await askPassword('验证密码');
      if (!pass) return;
      // 只有真的删掉了才提示成功；失败时 ctx.deleteAccount 已经提示过了
      if (await ctx.deleteAccount(pass)) toast('账号与数据已删除');
    }, true));

    container.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' }, h('div', { class: 'chart-title', text: '账号' })),
      h('div', { class: 'account-card', style: { marginBottom: '16px' } },
        h('div', { class: 'account-avatar', text: user.username.slice(0, 1) }),
        h('div', { class: 'account-mini' },
          h('div', { class: 'account-name', text: user.username }),
          h('div', { class: 'account-sub', text: `数据存在服务端 · 一号一库隔离` })
        )
      ),
      rows
    ));
  }

  return { title: '账号', subtitle: '', mount };
}

/* ============================================================
   小组件
   ============================================================ */
function rowBtn(title, sub, onClick, danger) {
  return h('button', { class: 'row', type: 'button', onclick: onClick },
    h('div', { class: 'row-main' },
      h('div', { class: 'row-title', style: danger ? { color: 'var(--critical)' } : {}, text: title }),
      sub ? h('div', { class: 'row-sub', text: sub }) : null
    ),
    icon('chevron', 16, 'row-chev')
  );
}

function promptText(title, label, initial) {
  return new Promise(resolve => {
    const input = h('input', { class: 'input', type: 'text', value: initial || '' });
    const err = h('p', { class: 'row-sub', style: { color: 'var(--critical)', minHeight: '18px' } });
    sheet({
      title,
      body: h('div', {}, h('label', { class: 'field-label', text: label }), input, err),
      actions: [
        { label: '取消', kind: 'btn-ghost', onClick: () => resolve(null) },
        {
          label: '确定', kind: 'btn',
          onClick: () => {
            const v = input.value.trim();
            if (!v) { err.textContent = '不能为空'; return false; }
            resolve(v); return true;
          },
        },
      ],
      onClose: () => resolve(null),
    });
  });
}

/**
 * 收集并**验证**密码。
 *
 * 密码哈希只存在服务端，前端比对不了 —— 必须问后端（verifyCurrentPassword）。
 * 密码不对时弹窗不关，错误显示在输入框下方。
 */
function askPassword(title, { hint = '' } = {}) {
  return new Promise(resolve => {
    const input = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' });
    const err = h('p', { class: 'row-sub', style: { color: 'var(--critical)', minHeight: '18px' } });
    sheet({
      title,
      body: h('div', {}, input, hint ? h('p', { class: 'row-sub', text: hint }) : null, err),
      actions: [
        { label: '取消', kind: 'btn-ghost', onClick: () => resolve(null) },
        {
          label: '确定', kind: 'btn',
          onClick: async () => {
            if (!input.value) { err.textContent = '请输入密码'; return false; }
            err.textContent = '';
            const res = await verifyCurrentPassword(input.value);
            if (!res.ok) { err.textContent = res.error; return false; }   // 弹窗不关
            resolve(input.value);
            return true;
          },
        },
      ],
      onClose: () => resolve(null),
    });
  });
}

let userIdProvider = () => null;
export function setUserIdProvider(fn) { userIdProvider = fn; }
function currentUserId() { return userIdProvider(); }

async function changePasswordFlow(user) {
  const oldPwd = await askPassword('验证当前密码');
  if (!oldPwd) return false;
  const next = await promptText('设置新密码', '新密码（至少 8 位，含中文或字母 + 数字）', '');
  if (!next) return false;
  const res = await changePassword(user.id, oldPwd, next);
  if (!res.ok) { toast(res.error, 'warn'); return false; }
  return true;
}

async function recoveryCodeFlow(user) {
  const pwd = await askPassword('验证当前密码');
  if (!pwd) return false;
  const res = await regenerateRecoveryCode(user.id, pwd);
  if (!res.ok) { toast(res.error, 'warn'); return false; }
  sheet({
    title: '新的恢复码',
    body: h('div', {},
      h('p', { class: 'row-sub', style: { marginBottom: '14px' }, text: '旧的恢复码已经作废。这串只出现这一次。' }),
      h('div', { class: 'recovery-code', text: res.recoveryCode })
    ),
    actions: [{ label: '我已保存', kind: 'btn' }],
  });
  return true;
}
