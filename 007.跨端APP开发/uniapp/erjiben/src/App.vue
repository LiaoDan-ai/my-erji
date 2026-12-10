<script>
import { setApiBase } from './utils/api.js';
import { pullSettingsFromServer } from './utils/store.js';

/**
 * 后端地址。
 *   H5（开发/预览）：留空 → 同源请求，由 vite 代理转发到后端，无 CORS 问题
 *   App 与小程序：必须直连（小程序发布时要用已备案的 HTTPS 域名）
 *   生产 App：改成你的服务器地址
 *
 * 注意：不能用两个 #ifdef 分支各写一个 const —— 同名声明会在条件编译
 * 裁剪之前就被 JS 解析器判为重复声明而报错。要在同一个声明里赋值。
 */
let API_BASE = 'http://127.0.0.1:8000/api';
// #ifdef H5
API_BASE = '';
// #endif

export default {
  onLaunch() {
    setApiBase(API_BASE);
    // 拉一次服务端设置（令牌失效时会静默失败，用本地缓存兜底）
    pullSettingsFromServer().catch(() => {});
  },
  onShow() {},
  onHide() {},
};
</script>

<style lang="scss">
@import './styles/app.scss';
</style>
