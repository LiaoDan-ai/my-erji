-- =====================================================================
-- 日记本 · 数据库验证脚本（第一段：账号域）
-- 目标库：MySQL 8.0+
--
-- 做什么
--   1. 建一个测试账号（走 sp_create_user），验证：
--      · 用户 schema 自动创建
--      · 全部表按模板建出，且外键完整（LIKE 不带外键，必须靠 ALTER 补上）
--      · 8 个内置标签初始化完成
--      · 4 个统计视图按目标 schema 重建（不能直接复制模板视图）
--   2. 把 schema 名写到临时表，供第二段使用
--
-- 执行：mysql --defaults-extra-file=<你的cnf> < 05-verify.sql
-- 续接：mysql --defaults-extra-file=<你的cnf> < 05b-verify-user.sql
-- =====================================================================

USE `diary_meta`;

-- ---------- 1. 建测试账号 ----------
SET @uid  = '11111111-2222-3333-4444-555555555555';
SET @schema = '';

CALL sp_create_user(
  '验证用户', '验证用户',
  'ZGF0YV9oYXNo', 'c2FsdA==', 100000,
  'cmVjb3Zlcnlf', 'cmVjb3Zlcnlfc2FsdA==',
  @uid, @user_id, @schema
);
SELECT @user_id AS user_id, @schema AS schema_name;

-- ---------- 2. 校验：用户 schema 里的表是否齐全 ----------
SELECT '【校验1】用户库表清单' AS check_item;
SELECT `TABLE_NAME` AS table_name
FROM information_schema.TABLES
WHERE `TABLE_SCHEMA` = @schema
ORDER BY `TABLE_NAME`;

-- ---------- 3. 校验：外键是否补齐（LIKE 不带外键，这里必须不为空） ----------
SELECT '【校验2】用户库外键' AS check_item;
SELECT k.`CONSTRAINT_NAME` AS fk_name, k.`TABLE_NAME` AS tbl, k.`REFERENCED_TABLE_NAME` AS ref_tbl
FROM information_schema.KEY_COLUMN_USAGE k
WHERE k.`CONSTRAINT_SCHEMA` = @schema
  AND k.`REFERENCED_TABLE_NAME` IS NOT NULL
ORDER BY k.`TABLE_NAME`;

-- ---------- 4. 校验：视图是否建出，且基表指向用户库而不是模板库 ----------
SELECT '【校验3】视图基表归属' AS check_item;
SELECT `TABLE_NAME` AS view_name, `VIEW_DEFINITION` AS definition
FROM information_schema.VIEWS
WHERE `TABLE_SCHEMA` = @schema
ORDER BY `TABLE_NAME`;

-- ---------- 5. 校验：内置标签 ----------
SELECT '【校验4】内置标签' AS check_item;
SELECT `name`, `emoji`, `is_builtin`
FROM `diary_u_11111111`.`tags`
ORDER BY `name`;

-- ---------- 6. 把 schema 名传给第二段 ----------
CREATE TABLE IF NOT EXISTS `verify_ctx` (
  `k` VARCHAR(64) NOT NULL PRIMARY KEY,
  `v` VARCHAR(128) NOT NULL
) ENGINE=InnoDB;

INSERT INTO `verify_ctx` (`k`, `v`) VALUES ('schema_name', @schema)
  ON DUPLICATE KEY UPDATE `v` = VALUES(`v`);

-- =====================================================================
-- 第一段结束。接下来：
--   ① 部署脚本把 03-views-routines.sql 应用到 @schema（用户级过程与函数）
--   ② 执行 05b-verify-user.sql
-- =====================================================================
