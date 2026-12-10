/* ============================================================
   views/sessions.js —— 会话与设备（M5）

   在线会话总览 + 明细列表 + 强制下线
   ============================================================ */

import { clear, h, confirmSheet, toast } from '../core/dom.js';
import { ops } from '../api.js';

export function SessionsView(ctx) {
  let container;
  let host;          // 列表容器 —— load() 在模块作用域，需要能访问
  let search = '';

  async function mount(root) {
    container = root;
    clear(root);

    const searchInput = h('input', {
      class: 'input input-sm', type: 'search', placeholder: '按用户名 / IP / 设备筛选…',
      oninput: e => { search = e.target.value; debounced(); },
    });

    root.appendChild(h('div', { class: 'toolbar' },
      searchInput,
      h('div', { class: 'toolbar-spacer' }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '刷新', onclick: () => load() }),
    ));

    host = h('div');
    root.appendChild(host);
    await load();
  }

  let timer = null;
  function debounced() {
    clearTimeout(timer);
    timer = setTimeout(() => load(), 300);
  }

  async function load() {
    if (!host) return;
    let d;
    try {
      d = await ops.sessions({ q: search, limit: 200 });
    } catch (err) {
      clear(host);
      host.appendChild(h('p', { class: 'err', text: err.message || '加载失败' }));
      return;
    }

    const rows = d.sessions || [];
    const active = rows.filter(x => x.active).length;
    const adminSessions = rows.filter(x => x.is_admin_session).length;

    // 只清 host —— 不能 clear(container)，那会把工具栏（搜索框/刷新按钮）一起清掉，
    // 表现就是「刷新一次，搜索框就没了」
    clear(host);
    host.appendChild(h('div', { class: 'stat-grid' },
      stat('会话总数', rows.length, ''),
      stat('有效会话', active, ''),
      stat('管理端会话', adminSessions, ''),
    ));

    host.appendChild(h('div', { class: 'rows' },
      rows.length ? rows.map(x => sessionRow(x)) : [h('p', { class: 'muted', text: '没有会话记录' })]
    ));
  }

  function sessionRow(x) {
    return h('div', { class: 'row' },
      h('div', { class: 'row-main' },
        h('div', { class: 'row-title' },
          h('span', { text: x.username || '（已删除）' }),
          x.active ? h('span', { class: 'badge is-ok', text: '有效' }) : h('span', { class: 'badge', text: '失效' }),
          x.is_admin_session ? h('span', { class: 'badge is-warn', text: '管理端' }) : null
        ),
        h('div', { class: 'row-sub', text:
          `${x.device_label || '未知设备'} · ${x.client_ip || '—'} · 活跃 ${fmt(x.last_active_at)} · 过期 ${fmt(x.expires_at)}`
        }),
        x.user_agent ? h('div', { class: 'row-sub row-sub-dim', text: x.user_agent }) : null
      ),
      x.active ? h('button', {
        class: 'btn btn-ghost btn-sm', type: 'button', text: '强制下线',
        onclick: async () => {
          const ok = await confirmSheet({
            title: '强制下线该会话？', message: '该设备需要重新登录。', confirmLabel: '下线', danger: true,
          });
          if (!ok) return;
          try {
            await ops.revokeSession(x.id);
            toast('已强制下线');
            load();
          } catch (err) { toast(err.message, 'warn'); }
        },
      }) : null
    );
  }

  return { title: '会话', mount };
}

function stat(label, value, unit) {
  return h('div', { class: 'stat-card' },
    h('div', { class: 'stat-label', text: label }),
    h('div', { class: 'stat-value' },
      h('span', { text: String(value) }),
      unit ? h('span', { class: 'stat-unit', text: unit }) : null
    )
  );
}

function fmt(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
