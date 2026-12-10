/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
/**
 * 创建元素。
 * props 支持：class / text / html / dataset / style / on* 事件 / 任意属性。
 * children 会自动跳过 null / undefined / false / ''。
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  appendAll(el, children);
  return el;
}

function appendAll(el, children) {
  for (const c of children.flat(4)) {
    if (c === null || c === undefined || c === false || c === '') continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/**
 * 安全追加：自动跳过 null / undefined / false。
 * 条件渲染的视图函数常返回 null（"这个分区没有内容"），
 * 直接 appendChild(null) 会抛 `parameter 1 is not of type 'Node'`。
 */
export function addTo(parent, ...children) {
  for (const c of children.flat(4)) {
    if (c === null || c === undefined || c === false || c === '') continue;
    parent.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return parent;
}

/** 清空子节点 */
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/**
 * 防抖。返回的函数额外带：
 *   flush()  —— 立即执行并取消挂起调用（切后台/卸载前用）
 *   cancel() —— 取消挂起调用（改为立即保存时用）
 */
export function debounce(fn, ms = 800) {
  let t;
  let pending = null;      // 挂起中的调用（flush 时要能 await 它）
  const wrapped = (...args) => {
    clearTimeout(t);
    pending = Promise.resolve(fn(...args));
    t = setTimeout(() => { pending = null; }, ms);
    return pending;
  };
  // flush：立即执行挂起的调用，并返回它的 Promise ——
  // 调用方需要 await 保存完成，否则会在写入落库前就去读数据（拿到旧状态）
  wrapped.flush = (...args) => {
    clearTimeout(t);
    pending = Promise.resolve(fn(...args));
    return pending;
  };
  wrapped.cancel = () => { clearTimeout(t); pending = null; };
  return wrapped;
}

/* ============================================================
   轻提示
   ============================================================ */
let toastHost = null;

export function toast(message, kind = '') {
  toastHost = toastHost || document.getElementById('toast-host');
  if (!toastHost) return;
  const el = h('div', { class: `toast${kind ? ' is-' + kind : ''}`, text: message });
  toastHost.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .2s ease';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 220);
  }, kind === 'warn' ? 3600 : 2200);
}

/* ============================================================
   底部抽屉
   ============================================================ */
export function sheet({ title, body, actions = [], onClose }) {
  const host = document.getElementById('sheet-host');
  const backdrop = h('div', { class: 'sheet-backdrop' });
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '面板' });
  panel.appendChild(h('div', { class: 'sheet-grip' }));
  if (title) panel.appendChild(h('h2', { class: 'sheet-title', text: title }));
  if (body) panel.appendChild(body);
  if (actions.length) {
    panel.appendChild(h('div', { class: 'sheet-actions' },
      actions.map(a => h('button', {
        class: `btn ${a.kind || 'btn-ghost'}`, type: 'button',
        // onClick 可能是异步的（比如要等服务端校验密码）。
        // 必须 await 才能拿到「要不要关闭」的判断结果——
        // 否则拿到的是 Promise，永远不等于 false，弹窗会直接关掉。
        onclick: async () => {
          const r = await a.onClick?.(close);
          if (r !== false) close();
        },
      }, a.label))
    ));
  }
  function close() {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', onKey);
  backdrop.appendChild(panel);
  host.appendChild(backdrop);
  const focusable = panel.querySelector('input, textarea, button:not(.sheet-grip)');
  setTimeout(() => focusable?.focus(), 60);
  return { close };
}

/** 确认对话框，返回 Promise<boolean> */
export function confirmSheet({ title, message, confirmLabel = '确定', danger = false }) {
  return new Promise(resolve => {
    sheet({
      title,
      body: h('p', {
        class: 'row-sub',
        style: { fontSize: 'var(--fs-base)', color: 'var(--ink-2)', lineHeight: '1.6' },
        text: message,
      }),
      actions: [
        { label: '取消', kind: 'btn-ghost', onClick: () => resolve(false) },
        { label: confirmLabel, kind: danger ? 'btn-danger' : 'btn', onClick: () => resolve(true) },
      ],
      onClose: () => resolve(false),
    });
  });
}
