/* ============================================================
   views/audit.js —— 审计日志（M9）

   日志存在 diary_meta.change_log 里（entity='admin_action'），
   不新建任何表。
   ============================================================ */

import { clear, h } from '../core/dom.js';
import { ops } from '../api.js';

const ACTION_LABEL = {
  lock_user: '锁定账号',
  unlock_user: '解锁账号',
  disable_user: '禁用账号',
  enable_user: '启用账号',
  reset_password: '重置密码',
  revoke_sessions: '强制下线',
  delete_user: '注销账号',
  revoke_session: '下线会话',
  remove_push_subscription: '清理推送订阅',
  cleanup_push_subscriptions: '批量清理推送订阅',
  toggle_reminder: '开关提醒',
  reset_sync_cursor: '重置游标',
  purge_trash: '清理回收站',
  purge_empty_entries: '清理空草稿',
};

export function AuditView(ctx) {
  let container;
  let host;          // 列表容器 —— load() 在模块作用域

  async function mount(root) {
    container = root;
    clear(root);

    const actionSel = h('select', { class: 'select select-sm', onchange: () => load() },
      h('option', { value: '', text: '全部操作' }),
      Object.entries(ACTION_LABEL).map(([k, v]) => h('option', { value: k, text: v }))
    );

    root.appendChild(h('div', { class: 'toolbar' },
      actionSel,
      h('div', { class: 'toolbar-spacer' }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '刷新', onclick: () => load() }),
    ));

    host = h('div');
    root.appendChild(host);
    await load();
  }

  async function load() {
    if (!container) return;
    const sel = container.querySelector('.select');
    let d;
    try {
      d = await ops.audit({ limit: 200, action: sel?.value || '' });
    } catch (err) {
      clear(container);
      container.appendChild(h('p', { class: 'err', text: err.message || '加载失败' }));
      return;
    }

    const logs = d.logs || [];
    clear(host);

    if (!logs.length) {
      host.appendChild(h('p', { class: 'muted', text: '还没有管理操作记录。' }));
      return;
    }

    host.appendChild(h('div', { class: 'rows' },
      logs.map(x => {
        const p = x.payload || {};
        const action = p.action || '—';
        const detail = p.detail ? JSON.stringify(p.detail) : '';
        return h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title' },
              h('span', { text: ACTION_LABEL[action] || action }),
              h('span', { class: 'badge', text: `#${x.seq}` })
            ),
            h('div', { class: 'row-sub', text:
              `管理员 ${x.admin_name || x.user_id} · 目标 ${x.entity_id} · ${fmt(x.changed_at)}`
            }),
            detail ? h('div', { class: 'row-sub row-sub-dim', text: detail }) : null
          )
        );
      })
    ));
  }

  return { title: '审计', mount };
}

function fmt(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
