/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

import { clear, confirmSheet, h, sheet, toast } from '../core/dom.js';
import { wipeEverything } from '../core/store.js';
import { login, register, resetPasswordWithRecoveryCode } from '../domain/account.js';
import { brandBlock, errorLine } from './_shared.js';
/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */





/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */




/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */



/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */


/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* ============================================================
   views/auth.js —— 登录页 / 注册页
   本地账号：不联网、不上传。注册后这台设备就需要密码才能打开。
   ============================================================ */

/* —— 品牌头 —— */

function field({ label, type = 'text', placeholder = '', value = '', autocomplete, inputmode, oninput }) {
  const input = h('input', {
    class: 'input auth-input', type, placeholder, value,
    autocomplete, inputmode, oninput,
  });
  return h('label', { class: 'auth-field' },
    h('span', { class: 'field-label', text: label }),
    input
  );
}


/* ============================================================
   登录
   ============================================================ */
export function LoginView(ctx) {
  function mount(container) {
    clear(container);
    const err = errorLine();
    // 被管理员强制下线 / 账号被停用时，把原因显示出来 ——
    // 用户不该看到一个没来由的登录框
    const reason = ctx.getLogoutReason?.();
    if (reason) {
      err.textContent = reason;
      err.classList.add('is-notice');
    }
    const username = h('input', { class: 'input auth-input', id: 'auth-username', type: 'text', autocomplete: 'username', placeholder: '你的用户名' });
    const password = h('input', { class: 'input auth-input', id: 'auth-password', type: 'password', autocomplete: 'current-password', placeholder: '你的密码' });
    const remember = h('input', { type: 'checkbox', checked: true });

    const submit = h('button', { class: 'btn btn-block auth-submit', type: 'submit' }, '登录');

    const form = h('form', { class: 'auth-form', onsubmit: async e => {
      e.preventDefault();
      err.textContent = '';
      submit.disabled = true;
      submit.textContent = '正在验证…';
      const res = await login(username.value, password.value, { remember: remember.checked });
      submit.disabled = false;
      submit.textContent = '登录';
      if (!res.ok) {
        err.textContent = res.error;
        password.value = '';
        password.focus();
        return;
      }
      await ctx.setUser(res.user, { remember: remember.checked });
      toast(`欢迎回来，${res.user.username}`);
    } },
      h('label', { class: 'auth-field' },
        h('span', { class: 'field-label', text: '用户名' }),
        username
      ),
      h('label', { class: 'auth-field' },
        h('span', { class: 'field-label', text: '密码' }),
        password
      ),
      err,
      submit,
      h('label', { class: 'auth-remember' }, remember, h('span', { text: '在这台设备上记住我' })),
      h('div', { class: 'auth-links' },
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: '忘记密码？', onclick: openRecover }),
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: '注册新账号', onclick: () => ctx.navigate('#/register') })
      ),
      h('div', { class: 'auth-links auth-links-danger' },
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: '密码和恢复码都没有了？', onclick: openWipe })
      )
    );

    container.appendChild(h('div', { class: 'auth-wrap' },
      brandBlock('输入用户名和密码，打开你的日记'),
      form,
      h('p', { class: 'auth-foot', text: '登录后才能查看日记。账号与数据都存在你的服务器上。' })
    ));

    setTimeout(() => username.focus(), 80);

    /** 终极逃生门：密码与恢复码都丢了 → 清空这台设备上的一切重来 */
    async function openWipe() {
      const ok = await confirmSheet({
        title: '清空这台设备上的全部数据？',
        message: '账号、日记、附件、设置都会被删除，无法恢复。这是忘记密码又丢了恢复码时唯一的办法。',
        confirmLabel: '全部清空', danger: true,
      });
      if (!ok) return;
      const { wipeEverything } = await import('../core/store.js');
      const n = await wipeEverything();
      toast('已清空，正在重新开始…');
      setTimeout(() => location.reload(), 600);
    }

    async function openRecover() {      const nameInput = h('input', { class: 'input', type: 'text', placeholder: '用户名' });
      const codeInput = h('input', { class: 'input', type: 'text', placeholder: '注册时给你的恢复码', autocapitalize: 'characters' });
      const pwdInput = h('input', { class: 'input', type: 'password', placeholder: '新密码（至少 8 位，含字母和数字）' });
      const e2 = errorLine();
      sheet({
        title: '用恢复码重置密码',
        body: h('div', {},
          h('p', { class: 'row-sub', style: { marginBottom: '14px' }, text: '恢复码是注册时给你的一串 8 位字符。没有它就只能清空这台设备上的数据重来。' }),
          h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '用户名' }), nameInput),
          h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '恢复码' }), codeInput),
          h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '新密码' }), pwdInput),
          e2
        ),
        actions: [
          { label: '取消', kind: 'btn-ghost' },
          {
            label: '重置密码', kind: 'btn',
            onClick: async () => {
              e2.textContent = '';
              const res = await resetPasswordWithRecoveryCode(nameInput.value, codeInput.value, pwdInput.value);
              if (!res.ok) { e2.textContent = res.error; return false; }
              toast('密码已重置，用新密码登录吧');
              username.value = nameInput.value;
              password.focus();
              return true;
            },
          },
        ],
      });
    }
  }

  return { title: '登录', subtitle: '', mount, bare: true };
}

/* ============================================================
   注册
   ============================================================ */
