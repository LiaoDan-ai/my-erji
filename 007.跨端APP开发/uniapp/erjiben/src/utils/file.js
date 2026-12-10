/**
 * 跨端文件读取 —— 把本地文件读成 dataURL
 *
 * 三端的文件系统 API 完全不同，这里统一收口：
 *   H5    —— FileReader
 *   App   —— plus.io.FileReader（HTML5+，小程序没有）
 *   小程序 —— uni.getFileSystemManager（App 端没有）
 *
 * 之前 api.js 里只有「H5 / 非 H5」两档，非 H5 那档在 App 端会取不到
 * uni.getFileSystemManager —— App 端只有 plus.io。
 */

/** 读本地文件为 dataURL */
export function readFileAsDataUrl(path) {
	return new Promise((resolve, reject) => {
		// #ifdef H5
		if (typeof FileReader !== 'undefined') {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = () => reject(new Error('读取文件失败'));
			reader.readAsDataURL(path);
			return;
		}
		// #endif

		// #ifdef APP-PLUS
		try {
			const reader = new plus.io.FileReader();
			reader.onloadend = (e) => resolve(e.target.result);
			reader.onerror = () => reject(new Error('读取文件失败'));
			reader.readAsDataURL(path);
			return;
		} catch (err) {
			reject(new Error('读取文件失败'));
			return;
		}
		// #endif

		// #ifndef H5
		// #ifndef APP-PLUS
		uni.getFileSystemManager().readFile({
			filePath: path,
			encoding: 'base64',
			success: (res) => resolve(`data:application/octet-stream;base64,${res.data}`),
			fail: () => reject(new Error('读取文件失败')),
		});
		// #endif
		// #endif
	});
}

/** dataURL 的字节数（base64 长度 → 原始字节） */
export function dataUrlSize(dataUrl) {
	const b64 = String(dataUrl || '').split(',')[1] || '';
	const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
	return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}
