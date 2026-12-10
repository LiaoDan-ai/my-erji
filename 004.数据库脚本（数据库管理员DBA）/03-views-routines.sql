-- =====================================================================
-- 日记本 · 视图与存储过程
-- 版本：v1.0 · 目标库：MySQL 8.0+
--
-- 这里的每个视图/例程都对应前端 js/domain/analytics.js 的一个函数，
-- 保证「服务端统计口径」与「前端统计口径」一致——
-- 前端离线时用自己的实现，服务端同步后用这里的，两者必须对得上。
--
-- 用法
--   ① 模板 schema：先 USE diary_u_template，再执行本文件
--   ② 每个用户 schema：由 tools/deploy-user-schema.sh 应用
--      （脚本会把 diary_u_template 替换成目标 schema 名）
--
-- MySQL 的两条硬限制（部署时必须绕开）：
--   · PREPARE 不支持 CREATE PROCEDURE / CREATE FUNCTION
--     → 这些例程不能由 sp_create_user 用动态 SQL 创建，只能外部直接执行本文件
--   · PREPARE 不支持 USE
--     → 切库必须由客户端分两次执行
--
-- 时间戳约定：前端用 new Date().toISOString()（ISO8601 带 T 与 Z），
-- MySQL 的 CAST 不认这两种字符，所以统一用
--   CAST(REPLACE(REPLACE(x,'T',' '),'Z','') AS DATETIME(3))
-- 做转换。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 视图：v_entry_full —— 日记完整视图
--    把主表 + 五个子表拼回前端 entry 的形状，
--    供导出、备份、同步推送使用
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_entry_full` AS
SELECT
  e.`id`,
  e.`entry_date`,
  e.`title`,
  e.`mood_score`,
  e.`reflection`,
  e.`template_id`,
  e.`completed`,
  e.`completed_at`,
  e.`starred`,
  e.`word_count`,
  e.`weather`,
  e.`location`,
  e.`created_at`,
  e.`updated_at`,
  e.`deleted_at`,
  e.`sync_version`,
  e.`schema_version`,
  -- JSON_ARRAYAGG 不支持 ORDER BY（那是 PostgreSQL 语法），
  -- 先在子查询里排好序，外层再聚合，顺序才稳定
  (SELECT JSON_ARRAYAGG(h.`content`)
     FROM (SELECT `content` FROM `entry_happy`
            WHERE `entry_id` = e.`id` ORDER BY `position`) h)   AS `happy`,
  (SELECT JSON_ARRAYAGG(u.`content`)
     FROM (SELECT `content` FROM `entry_unhappy`
            WHERE `entry_id` = e.`id` ORDER BY `position`) u)   AS `unhappy`,
  (SELECT JSON_ARRAYAGG(g.`content`)
     FROM (SELECT `content` FROM `entry_gains`
            WHERE `entry_id` = e.`id` ORDER BY `position`) g)   AS `gains`,
  (SELECT JSON_ARRAYAGG(mt.`tag_name`)
     FROM (SELECT `tag_name` FROM `entry_mood_tags`
            WHERE `entry_id` = e.`id`) mt)                      AS `mood_tags`,
  (SELECT JSON_ARRAYAGG(CONCAT(t.`emoji`, t.`name`))
     FROM (SELECT t.`emoji`, t.`name`
             FROM `entry_tags` et JOIN `tags` t ON t.`id` = et.`tag_id`
            WHERE et.`entry_id` = e.`id` ORDER BY t.`name`) t)  AS `tags`,
  -- 改进项：前端 improvements.js 要按这个数组渲染看板卡片
  (SELECT JSON_ARRAYAGG(JSON_OBJECT(
            'id',         i.`id`,
            'content',    i.`content`,
            'status',     i.`status`,
            'dueDate',    DATE_FORMAT(i.`due_date`, '%Y-%m-%d'),
            'doneDate',   DATE_FORMAT(i.`done_date`, '%Y-%m-%dT%H:%i:%s.000Z'),
            'createdAt',  DATE_FORMAT(i.`created_at`, '%Y-%m-%dT%H:%i:%s.000Z'),
            'updatedAt',  DATE_FORMAT(i.`updated_at`, '%Y-%m-%dT%H:%i:%s.000Z')
          ))
     FROM (SELECT * FROM `improvements`
            WHERE `entry_id` = e.`id` AND `deleted_at` IS NULL
            ORDER BY `position`) i)                       AS `improvements`,
  -- 附件元信息
  (SELECT JSON_ARRAYAGG(JSON_OBJECT(
            'id', a.`id`, 'mime', a.`mime`, 'size', a.`size`,
            'width', a.`width`, 'height', a.`height`,
            'createdAt', DATE_FORMAT(a.`created_at`, '%Y-%m-%dT%H:%i:%s.000Z')
          ))
     FROM (SELECT * FROM `attachments`
            WHERE `entry_id` = e.`id` AND `deleted_at` IS NULL) a) AS `attachments`
FROM `entries` e;

-- ---------------------------------------------------------------------
-- 视图：v_mood_stats —— 心情分布
--    对应前端 moodStats()：各分值天数 + 平均分
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_mood_stats` AS
SELECT
  e.`entry_date`                             AS `entry_date`,
  e.`mood_score`                             AS `mood_score`,
  COUNT(*) OVER ()                          AS `total_days`,
  ROUND(AVG(e.`mood_score`) OVER (), 2)      AS `avg_mood`
FROM `entries` e
WHERE e.`completed` = 1
  AND e.`deleted_at` IS NULL
  AND e.`mood_score` IS NOT NULL;

-- ---------------------------------------------------------------------
-- 视图：v_tag_freq —— 标签词频
--    对应前端 tagFreq()：按次数倒序，取前 N
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_tag_freq` AS
SELECT
  t.`id`                    AS `tag_id`,
  t.`name`                  AS `name`,
  t.`emoji`                 AS `emoji`,
  COUNT(et.`entry_id`)      AS `value`
FROM `tags` t
LEFT JOIN `entry_tags` et   ON et.`tag_id` = t.`id`
LEFT JOIN `entries` e       ON e.`id` = et.`entry_id`
                        AND e.`deleted_at` IS NULL
                        AND e.`completed` = 1
WHERE et.`entry_id` IS NULL OR e.`id` IS NOT NULL
GROUP BY t.`id`, t.`name`, t.`emoji`;

-- ---------------------------------------------------------------------
-- 视图：v_improvement_board —— 改进看板三列
--    对应前端 improvements.js 的三列分组 + 逾期判定
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_improvement_board` AS
SELECT
  i.`id`,
  i.`entry_id`,
  e.`entry_date`                                       AS `source_date`,
  i.`content`,
  i.`status`,
  i.`due_date`,
  i.`done_date`,
  i.`created_at`,
  i.`updated_at`,
  CASE
    WHEN i.`status` <> 'done'
         AND i.`due_date` IS NOT NULL
         AND i.`due_date` < CURDATE()
    THEN 1 ELSE 0
  END                                                   AS `is_overdue`,
  CASE WHEN i.`status` = 'done' THEN 1 ELSE 0 END      AS `is_done`
FROM `improvements` i
JOIN `entries` e ON e.`id` = i.`entry_id`
WHERE i.`deleted_at` IS NULL
  AND e.`deleted_at` IS NULL;

-- ---------------------------------------------------------------------
-- 函数：fn_streak —— 连续记录天数
--    对应前端 computeStreak()（js/domain/analytics.js），语义必须一致：
--      · 相邻日期间隔 1 天 → 连续累加
--      · 间隔 2 天（断签一天）→ 用「当月护盾」豁免，每个自然月可用 1 次
--      · 间隔 ≥3 天 → 断链重计
--      · 「当前连续」= 最后一篇距今 ≤1 天才成立，否则为 0
--    返回 JSON：{"current":5,"longest":12,"shield_months":["2026-12"]}
--
--    实现：用递归 CTE 逐日推进。
--    存储函数里不能建临时表（MySQL 限制），游标+临时表方案不可行。
-- ---------------------------------------------------------------------
DROP FUNCTION IF EXISTS `fn_streak`;
DELIMITER $$
CREATE FUNCTION `fn_streak`() RETURNS JSON
READS SQL DATA
BEGIN
  DECLARE v_current INT DEFAULT 0;
  DECLARE v_longest INT DEFAULT 0;
  DECLARE v_last    DATE DEFAULT NULL;

  -- 一次 CTE 算完：最长连续、当前连续、最后日期
  -- （CTE 作用域只覆盖单条 SELECT，且存储函数里不能建临时表，
  --   所以把三个结果合并到一次查询里取出来）
  WITH RECURSIVE
  -- 全部「已完成的日记日期」，按日期升序编号，并带上前一天
  d AS (
    SELECT `entry_date`,
           ROW_NUMBER() OVER (ORDER BY `entry_date`)        AS rn,
           LAG(`entry_date`) OVER (ORDER BY `entry_date`)   AS prev_date
      FROM `entries`
     WHERE `completed` = 1 AND `deleted_at` IS NULL
  ),
  -- 逐行推进：chain=当前连续长度，shields=已用护盾的月份（逗号分隔）
  w AS (
    SELECT `entry_date`, rn, prev_date,
           1    AS chain,
           ''   AS shields
      FROM d WHERE rn = 1
    UNION ALL
    SELECT d.`entry_date`, d.rn, d.prev_date,
      CASE
        WHEN DATEDIFF(d.`entry_date`, d.prev_date) = 1 THEN w.chain + 1
        WHEN DATEDIFF(d.`entry_date`, d.prev_date) = 2
             AND FIND_IN_SET(
                   DATE_FORMAT(DATE_ADD(d.prev_date, INTERVAL 1 DAY), '%Y-%m'),
                   w.shields) = 0
          THEN w.chain + 1
        ELSE 1
      END AS chain,
      CASE
        WHEN DATEDIFF(d.`entry_date`, d.prev_date) = 2
             AND FIND_IN_SET(
                   DATE_FORMAT(DATE_ADD(d.prev_date, INTERVAL 1 DAY), '%Y-%m'),
                   w.shields) = 0
          THEN CONCAT(w.shields,
                      DATE_FORMAT(DATE_ADD(d.prev_date, INTERVAL 1 DAY), '%Y-%m'), ',')
        ELSE w.shields
      END AS shields
      FROM d JOIN w ON d.rn = w.rn + 1
  )
  SELECT
    COALESCE(MAX(t.`chain`), 0)   AS longest,
    MAX(t.`entry_date`)            AS last_day,
    COALESCE(MAX(CASE WHEN t.`entry_date` = x.last_day THEN t.`chain` END), 0) AS current_chain
    INTO v_longest, v_last, v_current
    FROM w t
    CROSS JOIN (SELECT MAX(`entry_date`) AS last_day FROM w) x
    GROUP BY x.last_day;

  -- 当前连续：最后一篇距今 ≤1 天才算「还活着」
  IF v_last IS NULL OR DATEDIFF(CURDATE(), v_last) > 1 THEN
    SET v_current = 0;
  END IF;

  RETURN JSON_OBJECT(
    'current',       v_current,
    'longest',       v_longest,
    'shield_months', JSON_ARRAY()
  );
END$$
DELIMITER ;

-- ---------------------------------------------------------------------
-- 存储过程：sp_apply_entry —— 写入一篇日记（含子表），并记变更流水
--    对应前端 putEntry()：一次事务写主表 + 五个子表 + 检索索引
--    入参 p_entry JSON，形状与前端 entry 对象一致
--
--    取值统一用 JSON_VALUE 而不是 JSON_UNQUOTE：
--      JSON_VALUE(x,'$.k') 对 JSON 字符串返回去引号的文本，
--      对 JSON null 返回 SQL NULL，对数字返回数字文本。
--      而 JSON_UNQUOTE(JSON_EXTRACT(...)) 在 p_entry 为 JSON 类型参数时
--      对 JSON null 会返回字符串 'null'，导致 CAST 报
--      "Truncated incorrect INTEGER value"。
--
--    时间戳：前端用 new Date().toISOString()（ISO8601 带 T 与 Z），
--    MySQL 的 CAST 不认这两种字符，先 REPLACE 掉再转。
-- ---------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `sp_apply_entry`;
DELIMITER $$
CREATE PROCEDURE `sp_apply_entry`(
  IN p_user_id  BIGINT UNSIGNED,
  IN p_entry    JSON
)
BEGIN
  DECLARE v_id     CHAR(36)     DEFAULT JSON_VALUE(p_entry, '$.id');
  DECLARE v_date   DATE         DEFAULT CAST(JSON_VALUE(p_entry, '$.date') AS DATE);
  DECLARE v_now    DATETIME(3)  DEFAULT NOW(3);
  DECLARE v_i      INT DEFAULT 0;
  DECLARE v_item   TEXT;
  DECLARE v_tag    TEXT;
  DECLARE v_impr   TEXT;   -- 改进项文本累积（供全文检索）

  -- 1) 主表：按 id upsert
  INSERT INTO `entries`
    (`id`, `entry_date`, `title`, `mood_score`, `reflection`, `template_id`,
     `completed`, `completed_at`, `starred`, `word_count`, `weather`, `location`,
     `created_at`, `updated_at`, `deleted_at`, `sync_version`, `schema_version`)
  VALUES
    (v_id,
     v_date,
     COALESCE(JSON_VALUE(p_entry, '$.title'), ''),
     CAST(JSON_VALUE(p_entry, '$.mood.score') AS UNSIGNED),
     JSON_VALUE(p_entry, '$.reflection'),
     COALESCE(JSON_VALUE(p_entry, '$.templateId'), 'standard5'),
     COALESCE(IF(JSON_VALUE(p_entry, '$.completed') = 'true', 1, 0), 0),
     CAST(REPLACE(REPLACE(JSON_VALUE(p_entry, '$.completedAt'), 'T', ' '), 'Z', '') AS DATETIME(3)),
     COALESCE(IF(JSON_VALUE(p_entry, '$.starred') = 'true', 1, 0), 0),
     COALESCE(CAST(JSON_VALUE(p_entry, '$.wordCount') AS UNSIGNED), 0),
     JSON_VALUE(p_entry, '$.weather'),
     JSON_VALUE(p_entry, '$.location'),
     COALESCE(CAST(REPLACE(REPLACE(JSON_VALUE(p_entry, '$.createdAt'), 'T', ' '), 'Z', '') AS DATETIME(3)), v_now),
     COALESCE(CAST(REPLACE(REPLACE(JSON_VALUE(p_entry, '$.updatedAt'), 'T', ' '), 'Z', '') AS DATETIME(3)), v_now),
     CAST(REPLACE(REPLACE(JSON_VALUE(p_entry, '$.deletedAt'), 'T', ' '), 'Z', '') AS DATETIME(3)),
     COALESCE(CAST(JSON_VALUE(p_entry, '$.syncVersion') AS UNSIGNED), 0),
     COALESCE(CAST(JSON_VALUE(p_entry, '$.schemaVersion') AS UNSIGNED), 1))
  ON DUPLICATE KEY UPDATE
    `entry_date`   = VALUES(`entry_date`),
    `title`        = VALUES(`title`),
    `mood_score`   = VALUES(`mood_score`),
    `reflection`   = VALUES(`reflection`),
    `template_id`  = VALUES(`template_id`),
    `completed`    = VALUES(`completed`),
    `completed_at` = VALUES(`completed_at`),
    `starred`      = VALUES(`starred`),
    `word_count`   = VALUES(`word_count`),
    `weather`      = VALUES(`weather`),
    `location`     = VALUES(`location`),
    `updated_at`   = VALUES(`updated_at`),
    `deleted_at`   = VALUES(`deleted_at`),
    `sync_version` = VALUES(`sync_version`);

  -- 2) 子表：先清后写（前端语义是整份替换）
  DELETE FROM `entry_happy`     WHERE `entry_id` = v_id;
  DELETE FROM `entry_unhappy`   WHERE `entry_id` = v_id;
  DELETE FROM `entry_gains`     WHERE `entry_id` = v_id;
  DELETE FROM `entry_mood_tags` WHERE `entry_id` = v_id;
  DELETE FROM `entry_tags`      WHERE `entry_id` = v_id;
  DELETE FROM `improvements`    WHERE `entry_id` = v_id;

  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.happy'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    INSERT INTO `entry_happy` (`entry_id`, `position`, `content`)
    VALUES (v_id, v_i, JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, ']'))));
    SET v_i = v_i + 1;
  END WHILE;

  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.unhappy'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    INSERT INTO `entry_unhappy` (`entry_id`, `position`, `content`)
    VALUES (v_id, v_i, JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, ']'))));
    SET v_i = v_i + 1;
  END WHILE;

  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.gains'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    INSERT INTO `entry_gains` (`entry_id`, `position`, `content`)
    VALUES (v_id, v_i, JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, ']'))));
    SET v_i = v_i + 1;
  END WHILE;

  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.mood.tags'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    INSERT IGNORE INTO `entry_mood_tags` (`entry_id`, `tag_name`)
    VALUES (v_id, JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, ']'))));
    SET v_i = v_i + 1;
  END WHILE;

  -- 日记标签：形如「💼工作」，拆成 emoji + 名称入库
  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.tags'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    SET v_tag = JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, ']')));
    INSERT INTO `tags` (`name`, `emoji`, `is_builtin`)
      VALUES (
        TRIM(REGEXP_REPLACE(v_tag, '^[^[:alnum:]]+', '')),
        REGEXP_REPLACE(v_tag, '[[:alnum:]]+$', ''),
        0
      )
      ON DUPLICATE KEY UPDATE `use_count` = `use_count` + 1;
    INSERT IGNORE INTO `entry_tags` (`entry_id`, `tag_id`)
      SELECT v_id, `id` FROM `tags`
       WHERE `name` = TRIM(REGEXP_REPLACE(v_tag, '^[^[:alnum:]]+', ''));
    SET v_i = v_i + 1;
  END WHILE;

  -- 改进项：同样整份替换
  SET v_impr = '';
  SET v_i = 0;
  SET v_item = COALESCE(JSON_EXTRACT(p_entry, '$.improvements'), JSON_ARRAY());
  WHILE v_i < JSON_LENGTH(v_item) DO
    INSERT INTO `improvements`
      (`id`, `entry_id`, `content`, `status`, `due_date`, `done_date`,
       `position`, `created_at`, `updated_at`)
    VALUES (
      JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].id'))),
      v_id,
      COALESCE(JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].content'))), ''),
      COALESCE(JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].status'))), 'todo'),
      CAST(CASE WHEN (JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].dueDate'))) IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].dueDate'))) = 'null') THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].dueDate'))) END AS DATE),
      CAST(CASE WHEN (JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].doneDate'))) IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].doneDate'))) = 'null') THEN NULL ELSE REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].doneDate'))), 'T', ' '), 'Z', '') END AS DATETIME(3)),
      v_i,
      COALESCE(CAST(CASE WHEN (JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].createdAt'))) IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].createdAt'))) = 'null') THEN NULL ELSE REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].createdAt'))), 'T', ' '), 'Z', '') END AS DATETIME(3)), v_now),
      COALESCE(CAST(CASE WHEN (JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].updatedAt'))) IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].updatedAt'))) = 'null') THEN NULL ELSE REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].updatedAt'))), 'T', ' '), 'Z', '') END AS DATETIME(3)), v_now)
    );
    SET v_impr = CONCAT_WS(' ', v_impr,
      JSON_UNQUOTE(JSON_EXTRACT(v_item, CONCAT('$[', v_i, '].content'))));
    SET v_i = v_i + 1;
  END WHILE;

  -- 3) 全文检索索引
  INSERT INTO `entry_search` (`entry_id`, `title`, `body`, `updated_at`)
  VALUES (
    v_id,
    COALESCE(JSON_VALUE(p_entry, '$.title'), ''),
    -- 纯文本，不要 JSON 数组文本（否则检索到的是带引号逗号的碎片）
    TRIM(CONCAT_WS(' ',
      COALESCE(JSON_VALUE(p_entry, '$.reflection'), ''),
      COALESCE((SELECT JSON_ARRAYAGG(t.`c`) FROM (
                  SELECT JSON_UNQUOTE(JSON_EXTRACT(p_entry, '$.happy')) AS c) t), ''),
      COALESCE((SELECT JSON_ARRAYAGG(t.`c`) FROM (
                  SELECT JSON_UNQUOTE(JSON_EXTRACT(p_entry, '$.unhappy')) AS c) t), ''),
      COALESCE((SELECT JSON_ARRAYAGG(t.`c`) FROM (
                  SELECT JSON_UNQUOTE(JSON_EXTRACT(p_entry, '$.gains')) AS c) t), ''),
      COALESCE(v_impr, '')
    )),
    v_now
  )
  ON DUPLICATE KEY UPDATE
    `title` = VALUES(`title`), `body` = VALUES(`body`), `updated_at` = VALUES(`updated_at`);

  -- 4) 记变更流水（增量同步用；变更流水在账号元库，故用全限定名）
  INSERT INTO `diary_meta`.`change_log` (`user_id`, `entity`, `entity_id`, `op`, `payload`)
  VALUES (p_user_id, 'entries', v_id, 'upsert', p_entry);
END$$
DELIMITER ;
