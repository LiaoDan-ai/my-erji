// uniapp CLI 构建配置
//   npm run dev:mp-weixin  → 微信小程序（用微信开发者工具打开 dist/dev/mp-weixin）
//   npm run dev:app        → App（HBuilderX 真机运行 / 打包）
//   npm run build:h5       → H5（浏览器）
//
// 源码目录：src/（HBuilderX 5.38 与 uni CLI 的默认布局，两边一致）
// 产物目录：由 tools/uni.js 包装器在 CLI 启动前设好，
// 与 HBuilderX 的默认输出目录一致（unpackage/dist/<mode>/<平台>）。
// 注意：这两个变量都必须在 CLI 进程启动**之前**设置 ——
// CLI 会在加载本文件之前就写好 UNI_INPUT_DIR，在这里改无效。

import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'

export default defineConfig({
  plugins: [uni()],
  // 产物目录与 HBuilderX 保持一致（unpackage/dist/dev|mp-weixin），
  // 这样微信开发者工具导入哪个都一样，也不用改 HBuilderX 的默认设置
  server: {
    port: 5173,
    // 开发期把 /api 转发到后端 —— 前端同源请求，不触发 CORS
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
