# 日记本 · 跨端 App（uniapp）

> 把 `002.前端开发（Web版）` 的功能与视觉移植到 **iOS / Android / 微信小程序** 三端。
> **002 本身未被修改**（只作为实现依据与对照）。

---

## ⚠️ 微信小程序：导入哪个目录？

**导入编译产物，不是项目根目录。**

| 你要做什么 | 导入 / 打开这个目录 |
| --- | --- |
| 微信开发者工具（手动导入） | `unpackage/dist/dev/mp-weixin`（开发）或 `unpackage/dist/build/mp-weixin`（发布） |
| HBuilderX「运行 → 运行到微信开发者工具」 | 不用管，HBuilderX 会自动打开对的目录 |
| 浏览器看 H5 | `npm run dev:h5` → http://localhost:5173 |
| App（iOS / Android） | HBuilderX「运行 → 运行到手机或模拟器」 |

**报错对照**：

| 报错 | 原因 | 怎么办 |
| --- | --- | --- |
| `app.json is not found in the project root directory` | 微信开发者工具打开了**项目根目录**（uni-app 源码，本来就没有 app.json） | 改成导入 `unpackage/dist/dev/mp-weixin` |
| `manifest.json: ENOENT ... src/manifest.json` | 项目结构被改成了根目录布局 | 源码必须放在 `src/`（HBuilderX 5.38 与 uni CLI 都认这个布局） |

一键搞定：

```bash
./tools/open-mp.sh          # 编译 dev 并用微信开发者工具打开正确目录
```

---

## 快速开始

```bash
cd 007.跨端APP开发/uniapp/erjiben
npm install

# 微信小程序
npm run dev:mp-weixin      # 产物：unpackage/dist/dev/mp-weixin
# App（iOS / Android）
npm run dev:app            # 产物：unpackage/dist/dev/app
# H5（浏览器，最快看到效果）
npm run dev:h5              # http://localhost:5173
```

> **开发时后端要开着**：`005.后端开发` 里 `python run.py`（默认 8000 端口）。
> H5 走 vite 代理（同源请求，不会被 CORS 拦）；App 与小程序是直连，
> 首次调试请确认后端的 `DIARY_CORS_ORIGINS` 里有对应来源。

### 产物目录

统一放在 `unpackage/dist/` 下，**与 HBuilderX 的默认输出目录一致**，
这样两个工具编出来的东西在同一处，微信开发者工具导入哪个都一样。

| 端 | 开发产物 | 发布产物 | 怎么跑 |
| --- | --- | --- | --- |
| 微信小程序 | `unpackage/dist/dev/mp-weixin` | `unpackage/dist/build/mp-weixin` | 微信开发者工具「导入项目」选**这个目录**（不是项目根目录） |
| App | `unpackage/dist/dev/app` | `unpackage/dist/build/app` | HBuilderX「运行 → 运行到手机或模拟器」 |
| H5 | `unpackage/dist/dev/h5` | `unpackage/dist/build/h5` | 浏览器打开 `index.html` |

> ⚠️ **微信开发者工具要导入编译产物目录**（`unpackage/dist/dev/mp-weixin`），
> 不是项目根目录 —— 根目录是 uni-app 源码，没有 `app.json`，
> 直接导入会报「在项目根目录未找到 app.json」。

### 项目结构说明

源码统一放在 **`src/`** —— HBuilderX 5.38 与 uni-app CLI 都认这个布局：

```
erjiben/
├── index.html              H5 入口（Vite 需要根目录有它）
├── package.json / vite.config.js
├── tools/
│   ├── uni.js              CLI 包装器（设 UNI_OUTPUT_DIR）
│   ├── open-mp.sh          编译微信小程序并打开正确目录
│   └── cdp.mjs             浏览器自测脚本
└── src/                    ← 唯一一份源码
    ├── App.vue / main.js
    ├── pages.json / manifest.json
    ├── uni.scss / styles/app.scss
    ├── utils/  components/  pages/
```

`tools/uni.js` 只做一件事：在 CLI 启动**之前**设 `UNI_OUTPUT_DIR`，
让 CLI 的产物也落在 `unpackage/dist/<mode>/<platform>`（与 HBuilderX 一致）。
它**不改** `UNI_INPUT_DIR` —— 改了 CLI 和 HBuilderX 就会读两份不同的源码。

> ⚠️ **不要把源码挪到项目根目录**。
> HBuilderX 会报 `manifest.json: ENOENT ... src/manifest.json`，
> CLI 会报找不到 `src/pages.json`。两份源码迟早会漂移。

---

## 用 HBuilderX 打开

项目根目录就是 HBuilderX 项目，直接「打开目录」选 `erjiben` 即可：

- **运行 → 运行到浏览器**：直接看 H5（后端要开着）
- **运行 → 运行到微信开发者工具**：自动编译到 `unpackage/dist/dev/mp-weixin`
- **运行 → 运行到手机或模拟器**：跑 iOS / Android

> HBuilderX 与 CLI 共用 `src/` 里的同一份源码，两边改的是同一批文件，不会漂移。

---

## 与 Web 版的对应关系

| Web 版（002） | 跨端版 | 差异 |
| --- | --- | --- |
| `js/core/store.js`（IndexedDB） | `src/utils/store.js` | 数据改走服务端 API；本地只留偏好缓存 |
| `js/core/api.js`（fetch） | `src/utils/api.js` | `fetch` → `uni.request`；`localStorage` → `uni.getStorageSync` |
| `js/core/util.js` | `src/utils/util.js` | 直接移植；`uid()` 加了小程序兜底（无 `crypto.randomUUID`） |
| `js/views/today.js` 的 `compressImage()` | `src/utils/image.js` | 选图 + 压缩；H5 走 canvas（同一套算法），小程序/App 走 `uni.compressImage` |
| — | `src/utils/file.js` | 读文件为 dataURL：H5 `FileReader` / App `plus.io` / 小程序 `uni.getFileSystemManager` |
| `js/domain/analytics.js` | `src/utils/analytics.js` | 直接移植（纯函数，零改动） |
| `js/domain/tags.js` | `src/utils/tags.js` | 去掉 DOM 构造，改为纯数据操作 |
| `js/core/charts.js`（SVG） | `src/components/line-chart`、`ranked-bars`、`segmented-bar` | SVG 改 canvas / view 拼接（nvue 与小程序不支持操作 SVG DOM） |
| `css/tokens.css`（CSS 变量） | `src/uni.scss`（SCSS 变量）+ `src/utils/theme.js`（JS 常量） | 小程序对 CSS 变量支持有限 |
| `js/views/*.js`（16 个） | `src/pages/*.vue`（16 个） | DOM 构造 → Vue 模板 |
| — | `src/pages/launch/launch.vue` | 新增：启动守卫页（对应 002 的 `boot()`） |

---

## 页面清单（与 002 一一对应）

| 跨端页面 | 对应 002 的视图 |
| --- | --- |
| `pages/launch/launch` | （新增）`main.js` 的 `boot()` 守卫 |
| `pages/login/login` | `views/login.js` |
| `pages/register/register` | `views/register.js` |
| `pages/onboarding/onboarding` | `views/onboarding.js` |
| `pages/today/today` | `views/today.js` |
| `pages/calendar/calendar` | `views/calendar.js` |
| `pages/timeline/timeline` | `views/timeline.js` |
| `pages/entry/entry` | `views/entry.js` |
| `pages/search/search` | `views/search.js` |
| `pages/insights/insights` | `views/insights.js` |
| `pages/report/report` | `views/report.js` |
| `pages/improvements/improvements` | `views/improvements.js` |
| `pages/achievements/achievements` | `views/achievements.js` |
| `pages/tags/tags` | `views/tags.js` |
| `pages/trash/trash` | `views/trash.js` |
| `pages/settings/settings` | `views/settings.js` |
| `pages/account/account` | `views/account.js` |

---

## 后端地址

在 `src/App.vue` 里配：

```js
let API_BASE = 'http://127.0.0.1:8000/api';
// #ifdef H5
API_BASE = '';        // H5 留空 → 同源请求，交给 vite 代理转发，无 CORS 问题
// #endif
```

> 只能声明一次再按条件赋值 —— 写成两个 `#ifdef` 分支各一个 `const`，
> 同名声明会在条件编译裁剪之前就被 JS 解析器判为重复声明而报错。

**发布微信小程序前必须改** —— 微信要求请求走已备案的 HTTPS 域名，
且需要在微信公众平台「开发 → 开发管理 → 服务器域名」里加上该域名。

同时后端的 CORS 白名单（`005.后端开发/.env` 的 `DIARY_CORS_ORIGINS`）要包含实际来源。

---

## 与 Web 版的功能一致性

数据源相同 —— 两端都读写 `005.后端开发` 的同一套接口、同一个 MySQL，
所以**同一个账号在 Web 与 App 上看到的是同一批日记**。

| 能力 | 状态 |
| --- | --- |
| 注册 / 登录 / 退出 / 恢复码找回 | ✅ |
| 今日页五分区（心情/开心/不开心/反思/改进/收获/标签） | ✅ |
| 改进项（状态、截止日期、逾期标红） | ✅ |
| 完成今日复盘（带前置校验） | ✅ |
| 日历（打卡色块、月度统计） | ✅ |
| 时间轴 | ✅ |
| 日记详情 / 全文搜索 | ✅ |
| 回顾（心情趋势、心情分布、标签词频、本周概览） | ✅ |
| 周报 | ✅ |
| 改进看板（三列、逾期、关闭率） | ✅ |
| 成就与连续记录 | ✅ |
| 标签管理（改名、删除） | ✅ |
| 回收站（恢复、彻底删除、清理过期） | ✅ |
| 设置（提醒、主题、字号、导出） | ✅ |
| 账号（改名、改密码、重置恢复码、注销） | ✅ |
| 附件（图片） | ✅ 选图 → 压缩 → 上传 → 缩略图 / 删除 / 详情页展示 |

---

## 已知差异

| 项 | 说明 |
| --- | --- |
| 图表 | 002 用 SVG，跨端用 canvas（nvue 与小程序不支持操作 SVG DOM）。视觉一致，交互细节（悬浮提示）简化 |
| 桌面布局 | 002 是侧栏 + 内容区（桌面优先），跨端是单列 + 底部标签栏（移动优先）——这是形态差异，不是功能差异 |
| 附件压缩 | 002 用 canvas 压缩长边 ≤1600 / JPEG 0.82；跨端 H5 同样是 canvas，小程序与 App 走 `uni.compressImage`（原生压缩，质量更好）。压缩后的图都存在服务端，换设备带得走 |
| 数据导出 | 跨端先复制到剪贴板，App 端可再接「保存到文件」 |
| 服务端提醒 | 跨端没有 Service Worker，系统级推送需要 App 端原生能力（V1.2 规划） |

---

## 目录结构

```
erjiben/
├── index.html              H5 入口（Vite 需要根目录有它）
├── package.json / vite.config.js
├── src/
│   ├── App.vue             全局样式注入 + 启动逻辑
│   ├── main.js
│   ├── pages.json          16 个页面注册
│   ├── manifest.json
│   ├── uni.scss            设计令牌（SCSS 变量）
│   ├── styles/app.scss     全局样式（对应 002 的 base + components）
│   ├── utils/
│   │   ├── api.js          接口客户端（uni.request）
│   │   ├── store.js        数据层
│   │   ├── analytics.js    统计（直接移植 002）
│   │   ├── util.js         日期工具（直接移植 002）
│   │   ├── image.js        选图 + 压缩（附件）
│   │   ├── file.js         读文件为 dataURL（三端各一套）
│   │   ├── tags.js         标签逻辑
│   │   ├── theme.js        令牌常量（JS 侧）
│   │   └── toast.js        全局轻提示 / 确认框 / 输入框
│   ├── components/
│   │   ├── line-chart/     canvas 折线图
│   │   ├── ranked-bars/    排行条
│   │   ├── segmented-bar/  分布条
│   │   └── toast-host/     轻提示容器
│   └── pages/              16 个页面
```
