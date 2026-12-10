# 日记本 · Web 版

> 原生 ES 模块，**零构建、零依赖、零 npm 包**。改完代码刷新即可看到效果。

对应需求：[`../001.产品PRD（产品经理）/个人日记本-PRD-V1.0.1.md`](../001.产品PRD（产品经理）/个人日记本-PRD-V1.0.1.md)
视觉依据：[`../003.UI设计稿/daily-diary/index.html`](../003.UI设计稿/daily-diary/index.html)

---

## 跑起来

```bash
python tools/serve.py          # 默认 8777 端口
# → http://127.0.0.1:8777/
```

> **必须用仓库自带的 `tools/serve.py`**。`python -m http.server` 不发送 `Cache-Control`，浏览器会按启发式规则缓存 ES 模块，改完代码刷新仍拿旧文件——本项目已因此踩坑两次（界面不更新、`does not provide an export named ...`）。

想先看有数据的样子：打开 `http://127.0.0.1:8777/tools/e2e/seed.html` 会灌入 8 周演示数据。

---

## 目录结构

```
002.前端开发（Web版）/
├── index.html                  应用外壳（全局错误边界、锁屏、导航骨架）
├── manifest.webmanifest        PWA 清单（可「添加到主屏幕」）
├── sw.js                       Service Worker：离线缓存 + 通知点击
├── assets/                     静态资源
│   ├── icon.svg
│   └── favicon.ico
│
├── css/                        样式（四层，按加载顺序）
│   ├── tokens.css              设计令牌：颜色 / 间距 / 字号 / 圆角（亮暗双模）
│   ├── base.css                骨架：侧栏 / 顶栏 / 底部标签栏 / 响应式断点
│   ├── components.css          通用组件：按钮 / 表单 / 卡片 / 行 / 芯片 / 抽屉 / 图表外壳
│   └── views.css               页面样式：今日 / 日历 / 回顾 / 看板 / 成就 / 登录…
│
├── js/
│   ├── main.js                 应用入口：路由表 / 启动流程 / 会话守卫 / 导航
│   │
│   ├── core/                   基础设施（不含业务语义）
│   │   ├── dom.js              DOM 构造、浮层（抽屉 / 确认 / 轻提示）、防抖
│   │   ├── util.js             日期工具、唯一 id
│   │   ├── icons.js            图标库（线框 + 实心勋章）
│   │   ├── store.js            数据层：IndexedDB 读写、作用域、导入导出
│   │   ├── crypto.js           密码学：SHA-256 / HMAC / PBKDF2（自带 JS 实现）
│   │ ���── charts.js            图表：折线 / 分段条 / 排行条 / 表格孪生
│   │   ├── banner.js           应用内横幅（提醒的可靠通道）
│   │   └── version.js          版本号
│   │
│   ├── domain/                 领域逻辑（纯函数，便于单测）
│   │   ├── analytics.js        连续天数 / 心情统计 / 周报 / 改进 / 成就 / 内容判定
│   │   ├── tags.js             标签领域：表情化、解析、表情选择器
│   │   ├── reminders.js        提醒排期与送达
│   │   └── account.js          本地账号：注册 / 登录 / 会话 / 恢复码
│   │
│   └── views/                  页面（一个文件一个页面）
│       ├── _shared.js          视图层共用常量与助手
│       ├── today.js            今日：写日记
│       ├── calendar.js         日历：色块打卡
│       ├── timeline.js         时间轴：按月分组
│       ├── insights.js         回顾：趋势 / 概览 / 入口
│       ├── improvements.js     改进看板：三列状态机
│       ├── achievements.js     成就：勋章
│       ├── entry.js            日记详情
│       ├── report.js           周报
│       ├── tags.js             标签管理
│       ├── search.js           搜索
│       ├── trash.js            回收站
│       ├── onboarding.js       首次引导
│       ├── settings.js         设置（索引 + 6 个子页）
│       ├── account.js          账号设置
│       ├── login.js            登录
│       └── register.js         注册
│
└── tools/                      开发工具（不参与线上运行）
    ├── serve.py                开发服务器（禁用缓存 + 正确 MIME + 请求日志）
    ├── cdp.mjs                 浏览器自动化：截图 / 交互 / 收集控制台错误
    ├── check-tokens.mjs        CSS 变量审计（引用了但未定义 = 静默失效）
    ├── fix-imports.py          import 路径重写器（按实际 export 自动建表）
    ├── make-favicon.mjs        生成 favicon.ico
    └── e2e/
        ├── seed.html           演示数据注入
        └── scenarios/          回归场景（JSON）
```

---

## 分层约定

| 层 | 位置 | 规则 |
| --- | --- | --- |
| **core** | `js/core/` | 通用能力，**不含业务语义**，可被任何层直接依赖 |
| **domain** | `js/domain/` | 业务规则，**纯函数**（不碰 DOM 与存储），便于单测 |
| **views** | `js/views/` | 只做「取数据 → 渲染 → 抛事件」，不写业务规则 |

依赖方向单向：`views → domain → core`，`views → core`。**core 不依赖任何上层**。

---

## 几条必须遵守的约定

这些是踩过坑之后定下的规则，不是风格偏好：

1. **视图事件处理必须取实时数据**
   保存成功后编辑对象会被重新指向数据库里的新副本。若事件处理里捕获了渲染那一刻的旧引用，用户的输入会写进废弃对象 —— 表现为「内容保存后变空」。
   正例：`entry.improvements[i].content = e.target.value`
   反例：`imp.content = e.target.value`（`imp` 是旧引用）

2. **改动落库后必须 `ctx.refresh()`**
   否则别的页面读到的还是旧数据（表现为「要刷新页面才看到更新」）。

3. **条件渲染用 `addTo()`，不要直接 `appendChild()`**
   `appendChild(null)` 会抛 `parameter 1 is not of type 'Node'`。

4. **CSS 变量必须先定义再引用**
   未定义的变量不会报错，只会让那条声明静默失效（边框变黑、背景变透明）。改完样式跑 `node tools/check-tokens.mjs`。

5. **图表里的颜色是数据色，界面里的颜色是身份色**
   两套系统不可混用。情绪色阶（PRD 8.2）经 CVD 校验，不可为了「好看」替换。

---

## 开发工具

```bash
# 开发服务器（禁用缓存）
python tools/serve.py [端口]

# CSS 变量审计：引用了但未定义的变量 → 退出码 1
node tools/check-tokens.mjs

# 浏览器自动化：截图 + 交互 + 收集控制台错误
node tools/cdp.mjs shot <url> <out.png> [宽] [高] [等待选择器] [场景.json]

# 回归：跑某个场景
node tools/cdp.mjs shot http://127.0.0.1:8780/index.html out.png 1100 620 "" tools/e2e/scenarios/smoke.json
```

`tools/cdp.mjs` 用 Node 内置的 `fetch` + `WebSocket` 直连 Chrome DevTools Protocol 驱动本机 Edge，**不需要安装 Playwright 或任何 npm 包**。

场景文件是 JSON 数组，支持的动作：

| 动作 | 说明 |
| --- | --- |
| `goto` / `reload` | 导航 / 刷新 |
| `hash` | 切换路由 |
| `click` | 点击元素（按选择器） |
| `type` | 先全选再输入（`[选择器, 文本]`） |
| `eval` | 在页面里执行表达式，返回值即结果 |
| `shot` | 截图 |
| `scroll` | 滚动 |
| `designPage` | 切换设计稿的页面（仅用于设计稿核对） |
| `media` | 模拟 `prefers-color-scheme` |
| `wait` | 等待 |

---

## 数据与隐私

| 数据 | 位置 |
| --- | --- |
| 日记正文 | IndexedDB `diary-db-<userId>`（一号一库，物理隔离） |
| 图片附件 | 同库，独立 object store |
| 账号表 | IndexedDB `diary-accounts`（只存密码哈希） |
| 设置项 | localStorage `diary.settings.v1.<userId>` |
| 会话 | localStorage / sessionStorage |

- **零网络请求**：注册、登录、导出全部在本机完成
- **密码只存哈希**：PBKDF2-HMAC-SHA256，10 万次迭代，16 字节随机盐
- **密码学自带 JS 实现**：`crypto.subtle` 只在安全上下文（https / localhost）可用，局域网 http 访问时会整个失效 —— 所以 `core/crypto.js` 自带实现，并与 Web Crypto 交叉验证过
- **导出即备份**：Markdown / JSON / TXT，JSON 可完整回灌

---

## 已知限制

1. **应用关闭时收不到提醒** —— 纯前端没有推送服务器。真后台推送需要 V1.2 的推送服务。应用开着时会弹应用内横幅（一定可靠）。
2. **换设备看不到数据** —— 本地账号不含同步能力，同步排在 V1.2。
3. **清除浏览器数据会丢日记** —— 请定期用「导出与导入」备份。
4. **应用锁依赖 Web Crypto** —— 局域网 http 下不可用；账号密码则不受影响（自带 JS 实现）。
