/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

import { clear, h, sheet, toast } from '../core/dom.js';
import { login, passwordStrength, register, validatePassword, validateUsername } from '../domain/account.js';
import { brandBlock, errorLine } from './_shared.js';
/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

/* ============================================================
   views/register.js —— 注册页
   ============================================================ */






/* ============================================================
   views/register.js —— 注册页
   ============================================================ */





/* ============================================================
   views/register.js —— 注册页
   ============================================================ */




/* ============================================================
   views/register.js —— 注册页
   ============================================================ */



/* ============================================================
   views/register.js —— 注册页
   ============================================================ */


/* ============================================================
   views/register.js —— 注册页
   ============================================================ */

export function RegisterView(ctx) {
  function mount(container) {
    clear(container);
    const err = errorLine();
    const username = h('input', { class: 'input auth-input', id: 'auth-username', type: 'text', autocomplete: 'username', placeholder: '2–20 个字，中文 / 字母 / 数字 / 下划线' });
    const password = h('input', { class: 'input auth-input', id: 'auth-password', type: 'password', autocomplete: 'new-password', placeholder: '至少 8 位，含字母和数字' });
    const confirmPwd = h('input', { class: 'input auth-input', id: 'auth-confirm', type: 'password', autocomplete: 'new-password', placeholder: '再输一次' });
    const strength = h('div', { class: 'auth-strength' });

    const showStrength = () => {
      clear(strength);
      const s = passwordStrength(password.value);
      if (!password.value) return;
      const lvl = s.level === '弱' ? 1 : s.level === '中' ? 2 : 3;
      const cls = s.level === '弱' ? 'weak' : s.level === '中' ? 'mid' : 'strong';
      const bar = h('div', { class: 'auth-strength-bar' },
        h('i', { class: `is-l${lvl}` })
      );
      strength.appendChild(bar);
      strength.appendChild(h('span', { class: `auth-strength-text is-${cls}`, text: `强度：${s.level}` }));
    };
    password.addEventListener('input', showStrength);

    const submit = h('button', { class: 'btn btn-accent btn-block auth-submit', type: 'submit' }, '注册并保护我的日记');

    const form = h('form', { class: 'auth-form', onsubmit: async e => {
      e.preventDefault();
      err.textContent = '';
      const uv = validateUsername(username.value);
      if (!uv.ok) { err.textContent = uv.error; return; }
      const pv = validatePassword(password.value);
      if (!pv.ok) { err.textContent = pv.error; return; }
      if (password.value !== confirmPwd.value) { err.textContent = '两次输入的密码不一样'; return; }

      submit.disabled = true;
      submit.textContent = '正在创建…';
      const res = await register(username.value, password.value);
      submit.disabled = false;
      submit.textContent = '注册并保护我的日记';
      if (!res.ok) { err.textContent = res.error; return; }
      showRecoveryCode(res.user, res.recoveryCode);
    } },
      h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '用户名' }), username),
      h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '密码' }), password),
      strength,
      h('label', { class: 'auth-field' }, h('span', { class: 'field-label', text: '确认密码' }), confirmPwd),
      err,
      submit,
      h('div', { class: 'auth-links' },
        h('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: '已有账号，去登录', onclick: () => ctx.navigate('#/login') })
      )
    );

    container.appendChild(h('div', { class: 'auth-wrap' },
      brandBlock('起个用户名，用密码把日记锁起来'),
      form,
      h('p', { class: 'auth-foot', text: '账号会存在服务端。忘记密码需要用注册时给出的恢复码。' })
    ));

    setTimeout(() => username.focus(), 80);

    function showRecoveryCode(user, code) {
      sheet({
        title: '把恢复码存好',
        body: h('div', {},
          h('p', { class: 'row-sub', style: { marginBottom: '14px' }, text: '它只会出现这一次。服务端不保存明文，这串码是你唯一的退路。' }),
          h('div', { class: 'recovery-code', text: code }),
          h('p', { class: 'row-sub', style: { marginTop: '12px' }, text: '建议截图或抄在纸上。以后在登录页点「忘记密码」就能用它重置。' })
        ),
        actions: [
          {
            label: '我已保存，进入应用', kind: 'btn',
            onClick: async () => {
              await ctx.registerAccount(user, { remember: true });
              toast('账号已创建');
            },
          },
        ],
      });
    }
  }

  return { title: '注册', subtitle: '', mount, bare: true };
}
