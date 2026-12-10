# 006 · 后台管理系统

> 日记本的运营 / 客服管理后台。
> **只读数据 + 改数据，绝不修改数据库及表结构。**

---

## 目录

| 路径 | 内容 |
| --- | --- |
| [`01-功能清单.md`](01-功能清单.md) | 设计文档：硬约束、10 大模块功能点、权限矩阵、技术方案 |
| `admin-api/` | 后端（FastAPI），管理接口 |
| `admin-web/` | 前端（零构建 ES 模块），管理页面 |

---

## 与现有系统的关系

```
002.前端开发（Web版）  用户端
      ↓ /api/*
005.后端开发           FastAPI 用户服务 ──→ MySQL 8.0
      ↓
006.后台管理系统/admin-api    管理服务（复用 005 的连接池与密码学）
      ↓
006.后台管理系统/admin-web    管理页面（零构建 ES 模块）
```

**006 不新增任何数据库对象。**

---

## 硬约束：只读写数据，不碰结构

| 允许 | 禁止 |
| --- | --- |
| 查任何表、视图 | 建/改/删表 |
| 改现有表的数据（`UPDATE`/`DELETE`/`INSERT`） | 建视图、加索引、改列 |
| 调用已有的存储过程与函数 | 建过程、建函数、触发器 |
| | 任何 DDL |

两个由此产生的设计：

| 问题 | 方案 |
| --- | --- |
| 管理员身份存哪 | 复用 `users` 表 + 环境变量白名单（`DIARY_ADMIN_USERS`） |
| 管理日志存哪 | 复用 `change_log` 表，`entity='admin_action'`、`payload` 存 JSON |

跨库聚合在**应用层**做 —— MySQL 不能跨 schema JOIN（每个用户的数据在独立库里）。

---

## 快速开始

### ① 准备管理员账号

管理员就是 `users` 表里的一个普通账号，用环境变量白名单标记。

```bash
# 在用户端注册一个账号，或用已有的账号
curl -X POST http://127.0.0.1:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"你的密码"}'
```

### ② 配置

```bash
cd admin-api
cp .env.example .env
```

编辑 `.env`：

```ini
# 管理员白名单（逗号分隔的用户名）
DIARY_ADMIN_USERS=admin

# 高危操作开关（默认全关）
DIARY_ADMIN_ALLOW_RESET_PASSWORD=0
DIARY_ADMIN_ALLOW_DELETE_ACCOUNT=0
DIARY_ADMIN_ALLOW_CONTENT=0
```

> **数据库连接沿用 005 的配置**（`../005.后端开发/.env`），本目录不重复配置。

### ③ 启动

```bash
# 后端
cd admin-api
pip install -r requirements.txt
python run.py                    # http://127.0.0.1:8001

# 前端（另开一个终端）
cd admin-web
python serve.py 8781             # http://127.0.0.1:8781
```

打开 `http://127.0.0.1:8781`，用管理员账号登录。

接口文档：<http://127.0.0.1:8001/docs>

---

## 已实现的功能

| 模块 | 页面 | 接口前缀 |
| --- | --- | --- |
| **M1 概览** | 指标卡、写入趋势、注册趋势、库容量、系统健康 | `/api/admin/overview` 等 |
| **M2 用户** | 列表（搜索/筛选/分页/排序）、详情抽屉、锁定/解锁/禁用/启用/重置密码/强制下线/注销 | `/api/admin/users` |
| **M4 统计** | 标签词频、心情分布、改进项健康度、活跃分层、连续天数分布 | `/api/admin/analytics` |
| **M5 会话** | 会话总览与明细、单会话强制下线 | `/api/admin/sessions` |
| **M6 推送提醒** | 订阅总览与明细、失效清理、提醒任务一览与开关 | `/api/admin/push` `/api/admin/reminders` |
| **M7 同步** | 游标一览、落后检测、游标重置 | `/api/admin/sync` |
| **M8 运维** | 一致性体检、回收站/空草稿/失效订阅清理、连接列表 | `/api/admin/ops/*` |
| **M9 审计** | 管理操作日志查询 | `/api/admin/audit` |
| **M10 设置** | 白名单与三个高危开关（只读展示于健康检查接口） | `/api/admin/health` |

**M3 内容巡检（跨用户看日记）按产品决策不做** —— 见 `01-功能清单.md` §Q1。

---

## 安全设计

| 措施 | 说明 |
| --- | --- |
| 每个 `/api/admin/*` 接口独立校验白名单 | 不靠前端隐藏菜单 |
| 管理端令牌可区分 | 复用 `sessions` 表，`device_label` 前缀 `admin:` |
| 管理令牌有效期更短 | 默认 240 分钟（普通会话 30 天） |
| 三个高危能力默认关闭 | 重置密码 / 注销账号 / 看内容 |
| 所有管理写操作留痕 | 写进 `change_log`，可在审计页查 |
| 后端不返回口令哈希 | 用户详情只给「是否设置恢复码」 |

---

## 性能

跨库统计是最大的瓶颈（N 个用户库 = N 次往返），已做：

| 手段 | 说明 |
| --- | --- |
| 并发查询 | 复用 005 的连接池，默认 8 并发 |
| 结果缓存 | 全局统计按 TTL 缓存，默认 60 秒 |
| 分页下推 | 用户列表只对当前页做跨库统计 |
| 单库失败不影响整体 | 失败的库记在 `failed_schemas` 里返回 |

---

## 与 002 的关系

管理端**复制**了 002 的这几个文件（保持自包含，不做跨目录运行时依赖）：

| 文件 | 用途 |
| --- | --- |
| `js/core/dom.js` | `h` / `clear` / `toast` / `sheet` / `confirmSheet` |
| `js/core/icons.js` | 图标 |
| `js/core/charts.js` | 折线图、排行条、分布条、表格、图表卡 |
| `js/core/util.js` | 日期工具 |
| `css/tokens.css` `base.css` `components.css` | 设计令牌与基础样式 |

002 那边改动这些文件时，管理端需要同步复制一次。
