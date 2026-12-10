-- =====================================================================
-- 日记本 · 数据库验证脚本（第二段：用户域）
-- 目标库：MySQL 8.0+
--
-- 前置条件
--   ① 已执行 05-verify.sql（账号已建好，schema 名在 diary_meta.verify_ctx）
--   ② 03-views-routines.sql 已应用到该用户 schema
--      （MySQL 的 PREPARE 不支持 CREATE PROCEDURE / CREATE FUNCTION，
--        所以用户级过程 sp_apply_entry、函数 fn_streak 必须由部署脚本
--        在目标 schema 上直接执行该文件来创建）
--
-- 验证什么
--   1. sp_apply_entry 能把前端 entry JSON 完整落库
--   2. v_entry_full 能还原成前端 entry 形状
--   3. fn_streak 的连续天数与前端 computeStreak 口径一致（含断签护盾）
--   4. v_improvement_board 的三列与逾期判定正确
--   5. 全文检索可用
--   6. 变更流水已记入账号域
--   7. 清理测试数据
-- =====================================================================

USE `diary_u_11111111`;

-- 取账号 id（由第一段 sp_create_user 分配，不能写死）
SET @uid = (SELECT `id` FROM `diary_meta`.`users` WHERE `uuid` = '11111111-2222-3333-4444-555555555555');

-- ---------- 1. 灌入测试日记（JSON 形状与前端 entry 完全一致） ----------
-- 日记 1：普通日记，3 条开心 / 2 条不开心 / 1 条反思 / 2 个改进 / 2 个标签
CALL sp_apply_entry(@uid, '{
  "id":"aaaaaaaa-0000-0000-0000-000000000001",
  "date":"2026-12-01",
  "title":"12月1日",
  "mood":{"score":4,"tags":["平静"]},
  "happy":["把季度复盘写完了","同事请我喝了咖啡","早睡了一次"],
  "unhappy":["会上方案被否了","地铁晚点"],
  "reflection":"方案被否可能是我只讲了结论没讲过程。",
  "improvements":[
    {"id":"i-0001","content":"每天 23 点前放下手机","status":"todo","dueDate":"2026-12-05","createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z"},
    {"id":"i-0002","content":"先讲逻辑再讲方案","status":"doing","dueDate":null,"createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z"}
  ],
  "gains":["学会了先讲逻辑再讲细节"],
  "tags":["💼工作","🌱成长"],
  "attachments":[],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-01T22:00:00.000Z",
  "starred":false,"wordCount":42,
  "createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T22:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- 日记 2：含逾期改进项（dueDate 已过且未完成）
CALL sp_apply_entry(@uid, '{
  "id":"aaaaaaaa-0000-0000-0000-000000000002",
  "date":"2026-12-02",
  "title":"12月2日",
  "mood":{"score":3,"tags":[]},
  "happy":["和家里通了很久电话"],
  "unhappy":["又熬夜了"],
  "reflection":"焦虑多半来自事情没写下来。",
  "improvements":[
    {"id":"i-0003","content":"每周日晚上记账","status":"doing","dueDate":"2020-01-01","createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-02T10:00:00.000Z"},
    {"id":"i-0004","content":"每天只定三件要紧的事","status":"done","dueDate":null,"doneDate":"2026-12-03T09:00:00.000Z","createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-03T09:00:00.000Z"}
  ],
  "gains":["发现把焦虑写下来会减轻"],
  "tags":["🏠家庭","💪健康"],
  "attachments":[],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-02T22:00:00.000Z",
  "starred":true,"wordCount":35,
  "createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-03T09:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- 日记 3：空草稿（未完成）—— 前端规则：空内容不参与计数
CALL sp_apply_entry(@uid, '{
  "id":"aaaaaaaa-0000-0000-0000-000000000003",
  "date":"2026-12-03",
  "title":"12月3日",
  "mood":{"score":null,"tags":[]},
  "happy":[],"unhappy":[],"reflection":"",
  "improvements":[],"gains":[],"tags":[],"attachments":[],
  "templateId":"standard5","completed":false,"completedAt":null,
  "starred":false,"wordCount":0,
  "createdAt":"2026-12-03T10:00:00.000Z","updatedAt":"2026-12-03T10:00:00.000Z",
  "syncVersion":0,"schemaVersion":1
}');

-- ---------- 2. 校验：能否还原成前端 entry 形状 ----------
SELECT '【校验1】entry 还原' AS check_item;
SELECT
  `id`, `entry_date`, `title`, `mood_score`, `completed`, `starred`, `word_count`,
  `happy`, `unhappy`, `gains`, `mood_tags`, `tags`
FROM v_entry_full
ORDER BY `entry_date`;

-- ---------- 3. 校验：连续天数（口径须与前端 computeStreak 一致） ----------
SELECT '【校验2】连续天数' AS check_item;
SELECT fn_streak() AS streak_result;

-- ---------- 4. 校验：改进看板三列与逾期 ----------
SELECT '【校验3】改进看板' AS check_item;
SELECT
  `content`, `status`, `due_date`, `is_overdue`, `is_done`, `source_date`
FROM v_improvement_board
ORDER BY `status`, `due_date`;

-- ---------- 5. 校验：关闭率（看板右上角那个百分比） ----------
SELECT '【校验4】改进关闭率' AS check_item;
SELECT
  COUNT(*) AS total,
  SUM(`is_done`) AS done_cnt,
  ROUND(SUM(`is_done`) / COUNT(*) * 100, 1) AS closure_rate_pct,
  SUM(`is_overdue`) AS overdue_cnt
FROM v_improvement_board;

-- ---------- 6. 校验：心情分布与均值 ----------
SELECT '【校验5】心情分布' AS check_item;
SELECT `mood_score`, COUNT(*) AS days, MAX(`avg_mood`) OVER () AS avg_mood
FROM v_mood_stats
GROUP BY `mood_score`
ORDER BY `mood_score` DESC;

-- ---------- 7. 校验：标签词频 ----------
SELECT '【校验6】标签词频' AS check_item;
SELECT `emoji`, `name`, `value` FROM v_tag_freq ORDER BY `value` DESC, `name`;

-- ---------- 8. 校验：全文搜索 ----------
SELECT '【校验7】全文搜索' AS check_item;
SELECT `entry_id`, `title`
FROM `entry_search`
WHERE MATCH(`title`, `body`) AGAINST ('焦虑' IN NATURAL LANGUAGE MODE);

-- ---------- 9. 校验：级联删除（删日记 → 改进项/明细/索引全清） ----------
SELECT '【校验8】级联删除' AS check_item;
SELECT '删除前改进项数' AS k, COUNT(*) AS v FROM `improvements`;
DELETE FROM `entries` WHERE `id` = 'aaaaaaaa-0000-0000-0000-000000000001';
SELECT '删除后改进项数（应减 2）' AS k, COUNT(*) AS v FROM `improvements`;
SELECT '删除后明细行数（应剩 1，日记2 的一条）' AS k, COUNT(*) AS v FROM `entry_happy`;

-- ---------- 10. 校验：变更流水（增量同步） ----------
SELECT '【校验9】变更流水' AS check_item;
SELECT `seq`, `entity`, `entity_id`, `op`
FROM `diary_meta`.`change_log`
WHERE `user_id` = @uid
ORDER BY `seq`;

-- ---------- 11. 清理测试数据 ----------
USE `diary_meta`;
CALL sp_drop_user(@uid);
DROP TABLE IF EXISTS `verify_ctx`;

SELECT '验证脚本执行完毕' AS result;
