/**
 * 跨端图片工具 —— 对应 002 的 js/views/today.js 的 compressImage() + <input type=file>
 *
 * 规格与 002 一致：
 *   · 最多 9 张
 *   · 长边 ≤ 1600
 *   · JPEG 质量 0.82
 *
 * 平台差异都收在这里，页面层不用关心：
 *   H5    —— canvas 压缩（和 002 同一套算法，输出 dataURL）
 *   小程序 —— uni.compressImage
 *   App   —— uni.compressImage（失败退回原图）
 */

import { readFileAsDataUrl, dataUrlSize } from './file.js';

export const MAX_ATTACHMENTS = 9;
export const MAX_EDGE = 1600;
export const JPEG_QUALITY = 82;

/** 选图：返回 [{ path, size }]；用户取消返回 []（不报错） */
export function chooseImages(count = MAX_ATTACHMENTS) {
	return new Promise((resolve) => {
		uni.chooseImage({
			count,
			sizeType: ['compressed'],
			sourceType: ['album', 'camera'],
			success: (res) => {
				const files = res.tempFiles || [];
				const paths = res.tempFilePaths || [];
				resolve(paths.map((p, i) => ({
					path: p,
					size: (files[i] && files[i].size) || 0,
				})));
			},
			fail: () => resolve([]),
		});
	});
}

/** 读图片尺寸 */
export function getImageInfo(src) {
	return new Promise((resolve, reject) => {
		uni.getImageInfo({
			src,
			success: (r) => resolve({ width: r.width, height: r.height }),
			fail: (e) => reject(new Error((e && e.errMsg) || '图片读取失败')),
		});
	});
}

/**
 * 压缩成 dataURL。
 * 返回 { dataUrl, mime, width, height, size }
 */
export async function compressImage(src) {
	let info;
	try {
		info = await getImageInfo(src);
	} catch (e) {
		info = { width: 0, height: 0 };
	}
	const w0 = info.width || MAX_EDGE;
	const h0 = info.height || MAX_EDGE;
	const scale = Math.min(1, MAX_EDGE / Math.max(w0, h0));
	const w = Math.max(1, Math.round(w0 * scale));
	const h = Math.max(1, Math.round(h0 * scale));

	// 只声明一次，两个分支里赋值 —— 见 App.vue 里的同名注释
	let dataUrl = '';
	// #ifdef H5
	dataUrl = await compressOnCanvas(src, w, h);
	// #endif
	// #ifndef H5
	dataUrl = await compressNative(src, w, h);
	// #endif

	if (!dataUrl) throw new Error('压缩失败');
	return { dataUrl, mime: 'image/jpeg', width: w, height: h, size: dataUrlSize(dataUrl) };
}

/* —— H5：canvas 压缩（与 002 同一套算法） —— */
// #ifdef H5
function compressOnCanvas(src, w, h) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => {
			try {
				const canvas = document.createElement('canvas');
				canvas.width = w;
				canvas.height = h;
				const ctx = canvas.getContext('2d');
				ctx.fillStyle = '#fff';
				ctx.fillRect(0, 0, w, h);
				ctx.drawImage(img, 0, 0, w, h);
				resolve(canvas.toDataURL('image/jpeg', 0.82));
			} catch (e) {
				reject(new Error('压缩失败'));
			}
		};
		img.onerror = () => reject(new Error('图片读取失败'));
		img.src = src;
	});
}
// #endif

/* —— 小程序 / App：原生压缩 —— */
// #ifndef H5
async function compressNative(src, w, h) {
	if (typeof uni.compressImage === 'function') {
		try {
			const out = await new Promise((resolve, reject) => {
				uni.compressImage({
					src,
					quality: JPEG_QUALITY,
					compressedWidth: w,
					compressedHeight: h,
					success: (r) => resolve(r.tempFilePath),
					fail: (e) => reject(new Error((e && e.errMsg) || '压缩失败')),
				});
			});
			return await readFileAsDataUrl(out);
		} catch (e) {
			// 原生压缩不可用时退回原图 —— 传得上去比压得小更重要
		}
	}
	return await readFileAsDataUrl(src);
}
// #endif
