/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

import { clear, h } from './dom.js';
import { icon } from './icons.js';
/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

/* ============================================================
   core/banner.js —— 应用内横幅
   提醒的「一定可靠」通道：不依赖通知权限，不依赖浏览器是否弹通知，
   只要应用还开着、横幅就常驻可见。

   可见性约定（决定「这次提醒算不算送达」）：
   · 横幅展示时若页面可见 → 10 秒后自动记为已送达（用户已经看到了）
   · 用户手动关闭 → 立即记为已送达
   · 页面不可见（切到别的标签页）→ 不记，下次回到前台继续提醒
   ============================================================ */

let host = null;
let dismissed = false;
let onDismiss = null;
let autoMarkTimer = null;

/** 挂载横幅容器（应用启动时调用一次） */
export function mountBanner(el) {
  host = el;
  if (host) { host.hidden = true; clear(host); }
}

/**
 * 显示横幅。
 * @param text   文案
 * @param action { label, onClick } 可选操作
 * @param opts   { onDismiss } 关闭/送达回调
 */
export function showBanner(text, action, opts = {}) {
  if (!host) return;
  dismissed = false;
  onDismiss = opts.onDismiss || null;
  clear(host);
  clearTimeout(autoMarkTimer);

  host.appendChild(h('div', { class: 'app-banner', role: 'status' },
    h('span', { class: 'app-banner-icon' }, icon('bell', 17)),
    h('span', { class: 'app-banner-text', text }),
    action ? h('button', {
      class: 'app-banner-action', type: 'button', text: action.label,
      onclick: () => { dismissBanner(); action.onClick?.(); },
    }) : null,
    h('button', {
      class: 'app-banner-x', type: 'button', 'aria-label': '关闭提示',
      onclick: () => dismissBanner(),
    }, icon('close', 14))
  ));
  host.hidden = false;

  // 页面可见时，10 秒后视为已送达（用户已经看到）
  if (document.visibilityState === 'visible') {
    autoMarkTimer = setTimeout(() => { if (!dismissed) markDelivered(); }, 10000);
  }
}

function markDelivered() {
  const cb = onDismiss;
  onDismiss = null;
  clearTimeout(autoMarkTimer);
  cb?.();
}

/** 关闭横幅（用户主动） */
export function dismissBanner() {
  dismissed = true;
  clearTimeout(autoMarkTimer);
  if (host) { clear(host); host.hidden = true; }
  const cb = onDismiss;
  onDismiss = null;
  cb?.();
}

/** 新的一天重新允许横幅出现 */
export function resetBannerForNewDay() {
  dismissed = false;
  onDismiss = null;
  clearTimeout(autoMarkTimer);
}
