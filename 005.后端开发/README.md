# 005 · 后端开发（Python / FastAPI）

> 日记本的服务端。MySQL 8.0 + FastAPI。
> 数据库表结构见 [`../004.数据库脚本（数据库管理员DBA）`](../004.数据库脚本（数据库管理员DBA）)。

---

## 这个版本做了什么

| 变化 | 说明 |
| --- | --- |
| **取消访客模式** | 没有账号就没有数据可看，打开应用先登录 |
| 数据上服务端 | 日记从 IndexedDB 搬到 MySQL，一号一库物理隔离 |
| 跨设备可用 | 换个浏览器登录，账号和日记都在 |
| 保留码找回 | 服务端只存恢复码的哈希，恢复码丢了找不回 |

> ⚠️ V1.0.1 的「日记只存在本机」承诺到这里变了。PRD 里 V1.2 规划的就是「服务端账号 + 云同步」，
> 现在落地的是「服务端账号 + 服务端存储」这一档，**还没做端到端加密**（PRD FR-E6 要求）。

---

## 快速开始

```bash
cd 005.后端开发

# ① 装依赖
pip install -r requirements.txt

# ② 配置（复制后按需修改）
cp .env.example .env
#   至少要填 DIARY_DB_PASSWORD

# ③ 建库（复用 004 的 DDL）
python -m app.migrate

# ④ 启动
python run.py                 # http://127.0.0.1:8000
python run.py --reload        # 开发模式
```

接口文档：<http://127.0.0.1:8000/docs>

---

## 前端联调

前端的 `002.前端开发（Web版）/index.html` 里有一行：

```html
<meta name="api-base" content="http://127.0.0.1:8000/api">
```

改这行就能切后端地址。生产部署时把它清空（走同源）或改成你的域名。

前端还要允许跨域——`.env` 里的 `DIARY_CORS_ORIGINS` 要覆盖实际用到的来源：

| 来源 | 端口 |
| --- | --- |
| 用户端 Web（002） | 8780 |
| 管理端 Web（006） | 8781 |
| 跨端 H5 dev server（007，已从本地移除） | 5173 |
| 跨端 H5 构建产物预览（007，已从本地移除） | 8790 |

> 跨端 H5 走 vite 代理（同源请求），本身不需要 CORS；
> 加进白名单是双保险 —— 万一有人改成直连也不会被拦。
>
> **CORS 预检失败在前端表现为「连不上服务器」**（浏览器只看到 fetch 失败，
> 看不到 403）。排查时先看后端日志有没有 `OPTIONS /api/... 400`。

---

## 目录结构

```
005.后端开发/
├── run.py                  启动脚本
├── requirements.txt
├── .env.example            环境变量模板（.env 本身不入库）
├── app/
│   ├── main.py             FastAPI 入口、路由注册、CORS
│   ├── config.py           配置（含 .env 加载）
│   ├── db.py               连接池 + 全部数据访问函数
│   ├── deps.py             依赖注入：当前登录用户
│   ├── security.py         PBKDF2 派生、令牌哈希、校验规则
│   ├── sqlrunner.py        带 DELIMITER 的 SQL 切分与执行
│   ├── migrate.py          数据库迁移 CLI
│   └── routers/
│       ├── auth.py         注册 / 登录 / 登出 / 改密码 / 找回 / 改名 / 注销
│       ├── entries.py      日记 CRUD + 回收站
│       ├── attachments.py  附件上传下载
│       └── settings.py     用户设置
└── tests/
    └── smoke.py            34 项接口冒烟测试
```

---

## 接口一览

### 认证 `/api/auth`

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/register` | 注册，返回令牌 + **恢复码（只给这一次）** |
| POST | `/login` | 登录，返回令牌 |
| POST | `/logout` | 吊销当前会话 |
| GET | `/me` | 当前用户（未登录 401） |
| POST | `/change-password` | 改密码（需当前密码） |
| POST | `/reset-with-recovery` | 用恢复码重置密码 |
| POST | `/verify-password` | 校验当前密码（改密码/注销/重置恢复码的前置） |
| PATCH | `/username` | 改用户名 |
| POST | `/regenerate-recovery` | 重新生成恢复码（需密码） |
| DELETE | `/account` | 注销账号，物理删除全部数据 |

### 日记 `/api/entries`

| 方法 | 路径 | 对应前端 |
| --- | --- | --- |
| GET | `` | `allEntries()` |
| GET | `/{id}` | `getEntry(id)` |
| GET | `/by-date/{date}` | `getEntryByDate(date)` |
| PUT | `/{id}` | `putEntry(entry)` |
| DELETE | `/{id}` | `softDelete(id)` |
| POST | `/{id}/restore` | `restore(id)` |
| DELETE | `/{id}/permanent` | `hardDelete(id)` |
| GET | `/trash` | `deletedEntries()` |
| POST | `/trash/purge` | `purgeExpired(days)` |
| POST | `/purge-empty` | `purgeEmptyEntries()` |

### 附件 `/api/attachments`、设置 `/api/settings`

附件走 base64 上传下载（二进制存 MySQL 的 `attachment_blobs`）。
设置是键值型，存在用户库的 `user_settings` 表。

---

## 几个关键设计

### 密码哈希与前端一致

后端 `security.derive_password()` 与前端 `js/core/crypto.js` 的 `derivePassword()`
**输出逐字节一致**（PBKDF2-HMAC-SHA256 / 100000 次 / 16 字节盐 / 32 字节密钥 / Base64）。

所以 V1.0.1 的本地账号可以平滑迁移到服务端，用户不用重设密码。

### 令牌只存哈希

会话令牌是随机生成的，库里只存 `sha256(token)`。万一库被读也无法直接冒用会话。

### 建号会一并建好独立 schema

`sp_create_user`（在 004 的 DDL 里）负责建库建表灌内置标签；
但**存储过程与函数没法在它内部建**——MySQL 的 `PREPARE` 协议不支持
`CREATE PROCEDURE` / `CREATE FUNCTION`。

所以 `db.create_user()` 在过程跑完后，会调 `deploy_user_routines()`
用 Python 直接执行 `03-views-routines.sql`（`app/sqlrunner.py` 负责按
`DELIMITER` 语义切分语句）。

### 写日记走存储过程

`sp_apply_entry` 在一次事务里完成：主表 upsert → 清空重写五个子表 →
刷新全文索引 → 记变更流水。前端的"整份替换"语义由此保证。

---

## 清理测试数据

跑过 e2e 或冒烟测试后会留下一堆临时账号，用这个脚本清掉：

```bash
python tools/clean-test-accounts.py --dry      # 先看会删哪些
python tools/clean-test-accounts.py            # 执行
python tools/clean-test-accounts.py --ids 2,3,5  # 只删指定 ID
```

每个账号的独立 schema、账号记录、会话会一起物理删除。

---

## 已知限制

| 项 | 说明 |
| --- | --- |
| 密码校验在前端做不了 | 密码哈希只存在服务端，前端拿不到 —— 所有「验证当前密码」都由服务端接口校验，前端只收集密码 |
| **没有端到端加密** | 服务端能读到日记明文。PRD FR-E6 要求 E2EE，真做了的话正文要存密文 blob、`entry_search` 的 FULLTEXT 检索方案要重做 |
| 附件存 MySQL | 二进制进 `attachment_blobs` 表。生产环境应换对象存储（S3/OSS） |
| 没有刷新令牌 | 只有会话令牌，过期就重新登录 |
| 服务端提醒未实现 | `reminder_jobs` 表已建，调度器没写 |
| 推送未实现 | `push_subscriptions` 表已建，发送与失效回写没写 |
| 单进程 | 直接用 uvicorn，多实例部署需要处理连接池与调度器去重 |

---

## 测试

```bash
# 先起服务
python run.py

# 再跑冒烟
python tests/smoke.py
```

覆盖：健康检查、未登录拦截、注册、参数校验、登录、写日记、读日记、
回收站、设置、登出、**数据隔离**（新账号看不到别人的日记）——共 34 项。
