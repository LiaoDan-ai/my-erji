/* ============================================================
   views/ops.js —— 运维工具（M6 推送提醒 / M7 同步 / M8 运维）

   所有写操作都只改现有表的数据，不动结构。
   ============================================================ */

import { clear, h, confirmSheet, toast } from '../core/dom.js';
import { ops } from '../api.js';

export function OpsView(ctx) {
  let container;

  async function mount(root) {
    container = root;
    clear(root);
    root.appendChild(h('p', { class: 'muted', text: '加载中…' }));

    let push, reminders, sync, consistency, proc;
    try {
      [push, reminders, sync, consistency, proc] = await Promise.all([
        ops.push(), ops.reminders(), ops.sync(), ops.consistency(), ops.processlist(),
      ]);
    } catch (err) {
      clear(root);
      root.appendChild(h('p', { class: 'err', text: err.message || '加载失败' }));
      return;
    }

    clear(root);

    /* —— 一致性体检 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '一致性体检' }),
          h('div', { class: 'chart-sub', text: consistency.issues.length ? `发现 ${consistency.issues.length} 个问题` : '一切正常' })
        )
      ),
      consistency.issues.length
        ? h('div', { class: 'rows' }, consistency.issues.map(i => h('div', { class: 'row' },
            h('div', { class: 'row-main' },
              h('div', { class: 'row-title' },
                h('span', { class: `badge is-${i.level === 'error' ? 'bad' : 'warn'}`, text: i.level === 'error' ? '错误' : '警告' }),
                h('span', { text: i.kind })
              ),
              h('div', { class: 'row-sub', text: i.message })
            )
          )))
        : h('p', { class: 'muted', text: '没有发现孤儿库或悬空引用。' })
    ));

    /* —— 维护任务 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '维护任务' }),
          h('div', { class: 'chart-sub', text: '手工触发，跨所有用户库执行' })
        )
      ),
      h('div', { class: 'toolbar' },
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '清理回收站（30 天以上）', onclick: () => purge('trash') }),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '清理空草稿', onclick: () => purge('empty') }),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: '清理失效推送订阅', onclick: () => purge('push') }),
      )
    ));

    /* —— 推送订阅 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '推送订阅' }),
          h('div', { class: 'chart-sub', text: `共 ${push.summary.total} 个 · 失效 ${push.summary.disabled} 个 · 累计失败 ${push.summary.failures} 次` })
        )
      ),
      h('div', { class: 'rows' },
        push.subscriptions.length ? push.subscriptions.slice(0, 20).map(p => h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title' },
              h('span', { text: p.username || '（已删除）' }),
              p.disabled_at ? h('span', { class: 'badge is-bad', text: '已失效' }) : null
            ),
            h('div', { class: 'row-sub', text: `${p.device_label || '未知设备'} · 失败 ${p.failure_count} 次 · 最近成功 ${fmt(p.last_used_at)}` })
          ),
          p.disabled_at ? h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button', text: '清理',
            onclick: async () => {
              try { await ops.removePush(p.id); toast('已清理'); mount(container); }
              catch (err) { toast(err.message, 'warn'); }
            },
          }) : null
        )) : [h('p', { class: 'muted', text: '还没有推送订阅' })]
      )
    ));

    /* —— 提醒任务 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '提醒任务' }),
          h('div', { class: 'chart-sub', text: '用户自己配置的每日/周回顾提醒' })
        )
      ),
      h('div', { class: 'rows' },
        reminders.reminders.length ? reminders.reminders.map(r => h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title' },
              h('span', { text: r.username || '（已删除）' }),
              r.enabled ? h('span', { class: 'badge is-ok', text: '已启用' }) : h('span', { class: 'badge', text: '已停用' })
            ),
            h('div', { class: 'row-sub', text:
              `${r.job_type === 'daily' ? '每日' : '每周'} ${r.remind_time}${r.remind_day ? ` · 周${r.remind_day}` : ''} · 上次 ${fmt(r.last_fired_at)} · 下次 ${fmt(r.next_fire_at)}`
            })
          ),
          h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button', text: r.enabled ? '停用' : '启用',
            onclick: async () => {
              const ok = await confirmSheet({
                title: r.enabled ? '停用该提醒？' : '启用该提醒？',
                message: r.enabled ? '该用户将收不到提醒。' : '该用户会重新收到提醒。',
                confirmLabel: r.enabled ? '停用' : '启用',
              });
              if (!ok) return;
              try {
                await ops.toggleReminder(r.id, !r.enabled);
                toast(r.enabled ? '已停用' : '已启用');
                mount(container);
              } catch (err) { toast(err.message, 'warn'); }
            },
          })
        )) : [h('p', { class: 'muted', text: '还没有提醒任务' })]
      )
    ));

    /* —— 同步游标 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '同步游标' }),
          h('div', { class: 'chart-sub', text: `全局最新变更序号 ${sync.max_seq}` })
        )
      ),
      h('div', { class: 'rows' },
        sync.cursors.length ? sync.cursors.map(c => h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title' },
              h('span', { text: c.username || '（已删除）' }),
              c.lag > 100 ? h('span', { class: 'badge is-warn', text: `落后 ${c.lag}` }) : null
            ),
            h('div', { class: 'row-sub', text: `${c.device_id.slice(0, 12)} · 游标 ${c.cursor} · 最后同步 ${fmt(c.last_sync_at)}` })
          ),
          h('button', {
            class: 'btn btn-ghost btn-sm', type: 'button', text: '重置游标',
            onclick: async () => {
              const ok = await confirmSheet({
                title: '重置同步游标？',
                message: '该设备下次同步会全量重拉数据。',
                confirmLabel: '重置', danger: true,
              });
              if (!ok) return;
              try { await ops.resetCursor(c.id); toast('游标已重置'); mount(container); }
              catch (err) { toast(err.message, 'warn'); }
            },
          })
        )) : [h('p', { class: 'muted', text: '还没有同步游标' })]
      )
    ));

    /* —— 连接列表 —— */
    root.appendChild(h('section', { class: 'chart-card' },
      h('div', { class: 'chart-head' },
        h('div', {},
          h('div', { class: 'chart-title', text: '数据库连接' }),
          h('div', { class: 'chart-sub', text: '当前活跃连接' })
        )
      ),
      h('div', { class: 'rows' },
        proc.processlist.length ? proc.processlist.map(p => h('div', { class: 'row' },
          h('div', { class: 'row-main' },
            h('div', { class: 'row-title', text: `#${p.id} ${p.user}@${p.host} · ${p.db || '—'}` }),
            h('div', { class: 'row-sub', text: `${p.command} · ${p.time}s · ${p.state || ''}` })
          )
        )) : [h('p', { class: 'muted', text: '没有其他连接' })]
      )
    ));
  }

  async function purge(kind) {
    const label = { trash: '清理回收站', empty: '清理空草稿', push: '清理失效推送订阅' }[kind];
    const ok = await confirmSheet({
      title: `${label}？`,
      message: '该操作会跨所有用户库执行，不可撤销。',
      confirmLabel: '执行', danger: true,
    });
    if (!ok) return;
    try {
      let n = 0;
      if (kind === 'trash') n = (await ops.purgeTrash(30)).purged;
      else if (kind === 'empty') n = (await ops.purgeEmpty()).purged;
      else n = (await ops.cleanupPush()).removed;
      toast(`${label}完成，处理 ${n} 条`);
      mount(container);
    } catch (err) {
      toast(err.message, 'warn');
    }
  }

  return { title: '运维', mount };
}

function fmt(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
