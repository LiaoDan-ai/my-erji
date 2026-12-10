# 004 · 数据库脚本（数据库管理员 DBA）

> 服务端数据库设计 —— 为 **V1.2 云同步版**铺路的表结构基线。
> 目标数据库：**MySQL 8.0+**
> 完整设计说明见 [`00-数据库设计说明.md`](00-数据库设计说明.md)

---

## 先读这一段

当前交付的 **V1.0.1 是纯本地版**：账号在浏览器 IndexedDB，日记也在 IndexedDB，零网络请求。

**这套脚本现在不接生产流量。** 它解决的是「V1.2 要上服务端时，数据长什么样」——把表结构定死，避免开工时再推翻重来。

如果只是跑现在的 V1.0.1，不需要这套脚本。

---

## 文件清单

| 文件 | 内容 | 执行时机 |
| --- | --- | --- |
| `00-数据库设计说明.md` | 完整设计说明：决策理由、表设计、字段映射、踩坑记录 | 文档 |
| `01-schema-core.sql` | 账号元库 `diary_meta`：账号表、会话、推送订阅、提醒任务、同步游标、变更流水 + 注册/注销过程 | 首次部署 |
| `02-schema-user.sql` | 用户数据 schema 模板：11 张表 | 首次部署 |
| `03-views-routines.sql` | 4 个统计视图 + `sp_apply_entry` 过程 + `fn_streak` 函数 | 模板库 + 每个用户库 |
| `05-verify.sql` | 验证第一段（账号域）：建号 → 校验表/外键/视图/内置标签 | 验证 |
| `05b-verify-user.sql` | 验证第二段（用户域）：9 项功能校验 | 验证 |
| `tools/deploy-user-schema.sh` | 把用户级对象部署到指定 schema | 新增账号后 |

---

## 部署步骤

```bash
CNF=/path/to/your.cnf        # 含 user / password / host / port

# ① 账号元库
mysql --defaults-extra-file=$CNF < 01-schema-core.sql

# ② 模板 schema
mysql --defaults-extra-file=$CNF < 02-schema-user.sql

# ③ 模板库里的视图与例程
mysql --defaults-extra-file=$CNF diary_u_template < 03-views-routines.sql
```

新增账号：

```sql
CALL sp_create_user('用户名', '归一化用户名',
                    '密码哈希', '密码盐', 100000,
                    '恢复码哈希', '恢复码盐', 'uuid',
                    @user_id, @schema);
```

**然后必须再跑一次部署脚本**（MySQL 的 `PREPARE` 不支持 `CREATE PROCEDURE`，用户级过程与函数无法在过程内部创建）：

```bash
./tools/deploy-user-schema.sh $SCHEMA $CNF
```

注销账号：

```sql
CALL sp_drop_user(@user_id);   -- DROP 整个 schema，物理级彻底删除
```

---

## 验证

```bash
mysql --defaults-extra-file=$CNF < 05-verify.sql
./tools/deploy-user-schema.sh diary_u_11111111 $CNF
mysql --defaults-extra-file=$CNF < 05b-verify-user.sql
```

已实测通过的 9 项：

1. entry 还原（主表 + 子表 → 前端 entry 形状）
2. 连续天数（含「断签护盾」口径，与前端 `computeStreak` 一致）
3. 改进看板三列与逾期判定
4. 关闭率
5. 心情分布与均值
6. 标签词频（含 emoji）
7. **中文全文检索**（ngram 解析器）
8. 级联删除
9. 变更流水（增量同步）

---

## 三条硬约束（改脚本前必读）

1. **一个账号一个独立 schema** —— 复刻前端 AC-G5-1 的「一号一库」。查询不需要带 `user_id` 条件，注销就是 DROP。
2. **正文拆子表，不留 JSON** —— 前端的 `happy[]`/`unhappy[]`/`gains[]` 在 IndexedDB 里没问题，但服务端要做统计就必须拆表。
3. **统计口径必须与前端一致** —— 服务端每个视图/函数都对齐 `js/domain/analytics.js` 的同名函数，否则会出现「本地看 5 天、同步后变 4 天」。

其余 MySQL 的坑（13 条，含 `PREPARE` 限制、`CREATE TABLE LIKE` 不带外键、视图定义固化库名、中文分词等）都记在
[`00-数据库设计说明.md` §6](00-数据库设计说明.md)。
