/* ============================================================
   utils/toast.js —— 全局轻提示

   对应 002 的 core/dom.js 的 toast()。
   用模块级响应式数组，任意页面调用 toast('…') 都会弹。
   ============================================================ */

import { reactive } from 'vue';

export const toasts = reactive([]);

/**
 * 弹一条轻提示。
 * @param {string} text
 * @param {string} kind  '' | 'warn' | 'good'
 */
export function toast(text, kind = '') {
	const item = { text: String(text || ''), kind, id: Date.now() + Math.random() };
	toasts.push(item);
	setTimeout(() => {
		const i = toasts.indexOf(item);
		if (i >= 0) toasts.splice(i, 1);
	}, kind === 'warn' ? 3600 : 2200);
}

/** 确认框（对应 002 的 confirmSheet） */
export function confirm({ title, message, confirmLabel = '确定', danger = false }) {
	return new Promise((resolve) => {
		uni.showModal({
			title: title || '确认',
			content: message || '',
			confirmText: confirmLabel,
			cancelText: '取消',
			confirmColor: danger ? '#B2506B' : '#B65C3C',
			success: (res) => resolve(!!res.confirm),
			fail: () => resolve(false),
		});
	});
}

/** 输入框（对应 002 的 promptText） */
export function prompt({ title, placeholder = '', editable = true, placeholderText = '' }) {
	return new Promise((resolve) => {
		uni.showModal({
			title: title || '输入',
			editable,
			placeholderText: placeholderText || placeholder,
			confirmText: '确定',
			cancelText: '取消',
			success: (res) => resolve(res.confirm ? (res.content || '') : null),
			fail: () => resolve(null),
		});
	});
}
