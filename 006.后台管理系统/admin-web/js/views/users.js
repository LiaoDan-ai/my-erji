/* ============================================================
   views/users.js —— 用户管理（M2）

   列表：搜索 / 筛选 / 分页 / 排序
   详情：基本信息 + 统计 + 会话 + 提醒 + 推送 + 同步 + 变更流水
   处置：锁定 / 解锁 / 禁用 / 启用 / 重置密码 / 强制下线 / 注销

   关键点：抽屉要能「原地重绘」——
   执行强制下线这类操作后，立刻拉新数据重建内容与按钮，
   否则用户点了没反应，得手动刷新页面才看到变化。
   ============================================================ */

import { clear, h, confirmSheet, sheet, toast } from '../core/dom.js';
import { users as usersApi } from '../api.js';

export function UsersView(ctx) {
  const q = { search: '', status: '', page: 1, size: 20, sort: 'id' };
  let container;
  let listHost;      // 列表容器 —— load() 在模块作用域可见

  /* ============================================================
     列表
     ============================================================ */
  async function mount(root) {
    container = root;
    clear(root);

    const search = h('input', {
      class: 'input input-sm', type: 'search', placeholder: '搜索用户名…',
      value: q.search,
      oninput: e => { q.search = e.target.value; debouncedLoad(); },
    });
    const statusSel = h('select', {
      class: 'select select-sm',
      onchange: e => { q.status = e.target.value; q.page = 1; load(); },
    },
      h('option', { value: '', text: '全部状态' }),
      h('option', { value: 'active', text: '正常' }),
      h('option', { value: 'locked', text: '已锁定' }),
      h('option', { value: 'disabled', text: '已禁用' }),
    );
    statusSel.value = q.status;

    const sortSel = h('select', {
      class: 'select select-sm',
      onchange: e => { q.sort = e.target.value; load(); },
    },
      h('option', { value: 'id', text: '按注册顺序' }),
      h('option', { value: 'created_at', text: '按注册时间' }),
      h('option', { value: 'last_login_at', text: '按最近登录' }),
      h('option', { value: 'username', text: '按用户名' }),
    );
    sortSel.value = q.sort;

    root.appendChild(h('div', { class: 'toolbar' },
      search,
      statusSel,
      sortSel,
      h('div', { class: 'toolbar-spacer' }),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '刷新', onclick: () => load() }),
    ));

    listHost = h('div');
    root.appendChild(listHost);
    await load();
  }

  let debounceTimer = null;
  function debouncedLoad() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => { q.page = 1; load(); }, 300);
  }

  async function load() {
    if (!listHost) return;
    clear(listHost);
    listHost.appendChild(h('p', { class: 'muted', text: '加载中…' }));

    let data;
    try {
      data = await usersApi.list({
        q: q.search, status: q.status, page: q.page, size: q.size, sort: q.sort,
      });
    } catch (err) {
      clear(listHost);
      listHost.appendChild(h('p', { class: 'err', text: err.message || '加载失败' }));
      return;
    }

    clear(listHost);
    const rows = data.users || [];

    listHost.appendChild(h('div', { class: 'rows' },
      rows.length ? rows.map(u => userRow(u)) : [h('p', { class: 'muted', text: '没有匹配的用户' })]
    ));

    const totalPages = Math.max(1, Math.ceil((data.total || 0) / q.size));
    listHost.appendChild(h('div', { class: 'pager' },
      h('button', {
        class: 'btn btn-ghost btn-sm', type: 'button', text: '上一页',
        disabled: q.page <= 1, onclick: () => { q.page--; load(); },
      }),
      h('span', { class: 'pager-text', text: `第 ${q.page} / ${totalPages} 页 · 共 ${data.total} 个用户` }),
      h('button', {
        class: 'btn btn-ghost btn-sm', type: 'button', text: '下一页',
        disabled: q.page >= totalPages, onclick: () => { q.page++; load(); },
      })
    ));
  }

  function userRow(u) {
    return h('button', {
      class: 'row row-clickable', type: 'button',
      onclick: () => { openDetail(u.id); },
    },
      h('div', { class: 'row-main' },
        h('div', { class: 'row-title' },
          h('span', { text: u.username }),
          statusBadge(u.status)
        ),
        h('div', { class: 'row-sub', text:
          `${u.entries} 篇日记 · ${u.improvements} 个改进项 · 连续 ${u.streak ?? 0} 天 · 注册于 ${fmtDate(u.created_at)}`
          + (u.last_login_at ? ` · 最近登录 ${fmtDate(u.last_login_at)}` : ' · 从未登录')
        })
      ),
      h('div', { class: 'row-value', text: u.username })
    );
  }

  /* ============================================================
     详情抽屉
     ============================================================ */
  async function openDetail(userId) {
    let detail;
    try {
      detail = await usersApi.detail(userId);
    } catch (err) {
      toast(err.message || '读取失败', 'warn');
      return;
    }

    const bodyHost = h('div', {});       // 内容容器（重绘时替换里面的东西）
    const actionsHost = h('div', { class: 'sheet-actions' });  // 按钮容器

    /** 按当前状态生成按钮 —— 做成函数才能随状态重绘 */
    function buildActions(status) {
      const list = [];
      if (status === 'locked') {
        list.push({ label: '解锁', kind: 'btn', onClick: () => act('unlock', '已解锁') });
      } else {
        list.push({ label: '锁定 24 小时', kind: 'btn-ghost', onClick: () => act('lock', '已锁定') });
      }
      if (status === 'disabled') {
        list.push({ label: '启用账号', kind: 'btn', onClick: () => act('enable', '已启用') });
      } else {
        list.push({ label: '禁用账号', kind: 'btn-ghost', onClick: () => act('disable', '已禁用') });
      }
      list.push({ label: '强制下线', kind: 'btn-ghost', onClick: () => act('revoke', '已强制下线') });
      if (ctx.permissions?.allow_reset_password) {
        list.push({ label: '重置密码', kind: 'btn-ghost', onClick: () => act('reset', '密码已重置') });
      }
      if (ctx.permissions?.allow_delete_account) {
        list.push({ label: '注销账号', kind: 'btn-danger', onClick: () => act('delete', '账号已注销') });
      }
      return list;
    }

    /** 画按钮到容器 */
    function paintActions(status) {
      clear(actionsHost);
      buildActions(status).forEach(a => {
        actionsHost.appendChild(h('button', {
          class: `btn ${a.kind || 'btn-ghost'}`, type: 'button',
          onclick: () => a.onClick?.(),
        }, a.label));
      });
    }

    /** 构建抽屉内容 */
    function buildBody(d) {
      const u = d.user;
      const s = d.stats || {};
      const body = h('div', { class: 'detail' });

      body.appendChild(h('div', { class: 'detail-head' },
        h('div', { class: 'detail-avatar', text: u.username.slice(0, 1) }),
        h('div', {},
          h('div', { class: 'detail-name' },
            h('span', { text: u.username }),
            statusBadge(u.status)
          ),
          h('div', { class: 'detail-sub', text: `ID ${u.id} · ${u.schema_name}` })
        )
      ));

      body.appendChild(section('基本信息', h('div', { class: 'kv' },
        kv('用户名', u.username),
        kv('UUID', u.uuid),
        kv('数据库', u.schema_name),
        kv('注册时间', fmtDate(u.created_at)),
        kv('最近登录', fmtDate(u.last_login_at)),
        kv('最近改密', fmtDate(u.password_changed_at)),
        kv('锁定到期', fmtDate(u.locked_until)),
        kv('登录失败次数', String(u.failed_attempts)),
        kv('恢复码', u.recovery_set ? (u.recovery_used ? '已使用' : '已设置，未使用') : '未设置'),
        kv('PBKDF2 迭代', String(u.password_iterations)),
      )));

      body.appendChild(section('数据统计', h('div', { class: 'kv' },
        kv('日记', `${s.entries ?? 0} 篇`),
        kv('总字数', String(s.words ?? 0)),
        kv('平均心情', s.avg_mood ?? '—'),
        kv('连续天数', String(s.streak ?? 0)),
        kv('改进项', `${s.improvements ?? 0} 个（待 ${s.todo ?? 0} / 进行 ${s.doing ?? 0} / 完成 ${s.done ?? 0}）`),
        kv('逾期改进项', String(s.overdue ?? 0)),
        kv('标签', String(s.tags ?? 0)),
        kv('附件', String(s.attachments ?? 0)),
        kv('首篇日记', fmtDate(s.first_entry)),
        kv('最近一篇', fmtDate(s.last_entry)),
      )));

      body.appendChild(section(`会话（${d.sessions.length}）`, h('div', { class: 'rows' },
        d.sessions.length ? d.sessions.map(x => h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title', text: (x.device_label || '未知设备') + (x.active ? '' : '（已失效）') }),
            h('div', { class: 'row-sub', text: `${x.client_ip || '—'} · 创建 ${fmtDate(x.created_at)} · 活跃 ${fmtDate(x.last_active_at)}` })
          )
        )) : [h('p', { class: 'muted', text: '没有会话' })]
      )));

      if (d.reminders.length) {
        body.appendChild(section('提醒任务', h('div', { class: 'rows' },
          d.reminders.map(x => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title', text: (x.job_type === 'daily' ? '每日提醒' : '周回顾') }),
              h('div', { class: 'row-sub', text: `${x.remind_time}${x.remind_day ? ` · 周${x.remind_day}` : ''} · ${x.enabled ? '已启用' : '已停用'} · 下次 ${fmtDate(x.next_fire_at)}` })
            )
          ))
        )));
      }

      if (d.sync_cursors.length) {
        body.appendChild(section('同步游标', h('div', { class: 'rows' },
          d.sync_cursors.map(x => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title', text: x.device_id.slice(0, 12) }),
              h('div', { class: 'row-sub', text: `游标 ${x.cursor} · 最后同步 ${fmtDate(x.last_sync_at)}` })
            )
          ))
        )));
      }

      if (d.push_subscriptions.length) {
        body.appendChild(section('推送订阅', h('div', { class: 'rows' },
          d.push_subscriptions.map(x => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title', text: (x.device_label || '未知设备') + (x.disabled_at ? '（已失效）' : '') }),
              h('div', { class: 'row-sub', text: `失败 ${x.failure_count} 次 · 最近成功 ${fmtDate(x.last_used_at)}` })
            )
          ))
        )));
      }

      if (d.changes.length) {
        body.appendChild(section(`最近变更（${d.changes.length} / 共 ${d.max_seq}）`, h('div', { class: 'rows' },
          d.changes.slice(0, 10).map(x => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title', text: `${x.entity} · ${x.op}` }),
              h('div', { class: 'row-sub', text: `#${x.seq} · ${fmtDate(x.changed_at)}` })
            )
          ))
        )));
      }

      return body;
    }

    const sheetHost = h('div', {}, bodyHost, actionsHost);

    const sh = sheet({
      title: `用户详情 · ${detail.user.username}`,
      body: sheetHost,
      onClose: () => load(),
    });

    bodyHost.appendChild(buildBody(detail));
    paintActions(detail.user.status);

    /** 原地重绘（内容 + 按钮）—— 操作后调用，让状态立刻可见 */
    async function repaint() {
      try {
        const fresh = await usersApi.detail(userId);
        clear(bodyHost);
        bodyHost.appendChild(buildBody(fresh));
        paintActions(fresh.user.status);
        const titleEl = document.querySelector('#sheet-host .sheet-title');
        if (titleEl) titleEl.textContent = `用户详情 · ${fresh.user.username}`;
      } catch (err) {
        console.error('重绘用户详情失败', err);
      }
    }

    /** 执行处置操作 */
    async function act(kind, okMsg) {
      if (kind === 'reset') return doReset();
      if (kind === 'delete') return doDelete();

      if (kind === 'revoke') {
        const ok = await confirmSheet({
          title: '强制下线？',
          message: '该用户的所有设备都会被登出，需要重新输入密码。',
          // 确认按钮与抽屉里的主按钮同名容易被误点，这里区分开
          confirmLabel: '确认下线', danger: true,
        });
        if (!ok) return;
        try {
          const r = await usersApi.revokeSessions(detail.user.id);
          toast(`${okMsg}（${r.revoked} 个会话）`);
          await repaint();     // 抽屉不关，原地重绘 —— 立刻能看到会话变成失效
          load();
        } catch (err) { toast(err.message, 'warn'); }
        return;
      }

      try {
        await usersApi[kind](detail.user.id);
        toast(okMsg);
        await repaint();         // 状态徽标与按钮立刻跟着变
        load();
      } catch (err) { toast(err.message, 'warn'); }
    }

    async function doReset() {
      const inp = h('input', { class: 'input', type: 'text', placeholder: '留空则自动生成随机密码' });
      const dlg = sheet({
        title: '重置密码',
        body: h('div', {},
          h('p', { class: 'row-sub', style: { marginBottom: '10px' }, text: '重置后该用户的所有会话仍然有效，但旧密码立即失效。' }),
          inp
        ),
        actions: [
          { label: '取消', kind: 'btn-ghost' },
          {
            label: '确定', kind: 'btn',
            onClick: async () => {
              try {
                const r = await usersApi.resetPassword(detail.user.id, inp.value.trim());
                dlg.close();
                if (r.password) {
                  sheet({
                    title: '新密码（只显示这一次）',
                    body: h('div', { class: 'recovery-code', text: r.password }),
                    actions: [{ label: '我已保存', kind: 'btn' }],
                  });
                } else {
                  toast('密码已重置');
                }
                await repaint();
              } catch (err) { toast(err.message, 'warn'); return false; }
              return true;
            },
          },
        ],
      });
    }

    async function doDelete() {
      const ok = await confirmSheet({
        title: '注销账号并删除全部数据？',
        message: '该账号与其独立数据库会被物理删除，无法恢复。建议先导出备份。',
        confirmLabel: '全部删除', danger: true,
      });
      if (!ok) return;
      const reason = h('input', { class: 'input', type: 'text', placeholder: '注销理由（会记入审计）' });
      const dlg = sheet({
        title: '填写注销理由',
        body: h('div', {}, reason),
        actions: [
          { label: '取消', kind: 'btn-ghost' },
          {
            label: '确认注销', kind: 'btn-danger',
            onClick: async () => {
              try {
                await usersApi.remove(detail.user.id, reason.value.trim());
                dlg.close(); sh.close();
                toast('账号与数据已删除');
                load();
              } catch (err) { toast(err.message, 'warn'); return false; }
              return true;
            },
          },
        ],
      });
    }
  }

  return { title: '用户', mount };
}

/* —— 小工具 —— */
function statusBadge(status) {
  const map = { active: ['正常', 'ok'], locked: ['已锁定', 'warn'], disabled: ['已禁用', 'bad'] };
  const [label, tone] = map[status] || [status, ''];
  return h('span', { class: `badge${tone ? ' is-' + tone : ''}`, text: label });
}

function section(title, body) {
  return h('section', { class: 'detail-sec' },
    h('h3', { class: 'detail-sec-title', text: title }),
    body
  );
}

function kv(k, v) {
  return h('div', { class: 'kv-row' },
    h('span', { class: 'kv-k', text: k }),
    h('span', { class: 'kv-v', text: v ?? '—' })
  );
}

function fmtDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}
