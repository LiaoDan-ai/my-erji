-- =====================================================================
-- 日记本 · 服务端数据库 DDL（核心表）
-- 版本：v1.0 · 目标库：MySQL 8.0+
-- 配套文档：00-数据库设计说明.md
--
-- 设计要点
--   1. 一个账号一个独立 schema（库），复刻前端 AC-G5-1「一号一库」的隔离语义；
--      服务端不再依赖应用层过滤 user_id，物理隔离更彻底。
--   2. 账号元信息集中在 diary_meta 库（每个用户一个 schema）；
--      日记正文存放在各自用户的 schema 中。
--   3. 前端把 happy/unhappy/gains 存成 JSON 数组，服务端要按条目做统计，
--      因此拆成三张明细表；entry_tags / entry_mood_tags 同理。
--   4. 改进项（improvements）需要跨全部日记聚合看板状态与逾期，单独成表。
--
-- 执行顺序：先 01（本文件）→ 02（用户库模板）→ 03（视图与存储过程）
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. 元数据库：存放所有账号的注册信息
--    用户数据不放这里，只放"谁有这个库"的指针
-- ---------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS `diary_meta`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;  -- 日记本 · 账号元数据库

USE `diary_meta`;

-- ---------------------------------------------------------------------
-- 表：users —— 账号主表
--    对应前端 js/domain/account.js 的 user 对象
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '内部主键，不对外暴露',
  `uuid`           CHAR(36)        NOT NULL                COMMENT '对外用户标识（前端 uid() 同形 UUID）',
  `username`       VARCHAR(64)     NOT NULL                COMMENT '用户名，原样保存（可含中文）',
  `username_key`   VARCHAR(64)     NOT NULL                COMMENT '用户名归一化键，用于唯一性判定（大小写/空白无关）',
  `password_hash`  VARCHAR(128)    NOT NULL                COMMENT 'PBKDF2-HMAC-SHA256 派生值，Base64',
  `password_salt`  VARCHAR(64)     NOT NULL                COMMENT '密码盐，Base64',
  `password_iterations` INT UNSIGNED NOT NULL DEFAULT 100000 COMMENT 'PBKDF2 迭代次数，与前端 crypto.js 保持一致',
  `recovery_hash`  VARCHAR(128)    NULL                    COMMENT '恢复码派生值，Base64',
  `recovery_salt`  VARCHAR(64)     NULL                    COMMENT '恢复码盐，Base64',
  `recovery_used`  TINYINT(1)      NOT NULL DEFAULT 0      COMMENT '恢复码是否已使用（用后作废，强制重设密码）',
  `schema_name`    VARCHAR(64)     NOT NULL                COMMENT '该用户的独立数据 schema 名，形如 diary_u_<uuid8>',
  `status`         ENUM('active','locked','disabled') NOT NULL DEFAULT 'active' COMMENT '账号状态',
  `failed_attempts` SMALLINT UNSIGNED NOT NULL DEFAULT 0   COMMENT '连续登录失败次数，达阈值锁账号',
  `locked_until`   DATETIME        NULL                    COMMENT '锁定到期时间，NULL 表示未锁定',
  `last_login_at`  DATETIME        NULL                    COMMENT '最近登录时间',
  `password_changed_at` DATETIME   NULL                    COMMENT '最近改密码时间',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  `updated_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后变更时间',
  `deleted_at`     DATETIME        NULL                    COMMENT '软删除时间，保留期后物理清理',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_uuid` (`uuid`),
  UNIQUE KEY `uk_users_username_key` (`username_key`),
  UNIQUE KEY `uk_users_schema` (`schema_name`),
  KEY `ix_users_status` (`status`),
  KEY `ix_users_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='账号主表：账号密码与独立数据 schema 的映射';

-- ---------------------------------------------------------------------
-- 增量迁移：给已建好的库补上后加的列
--
-- CREATE TABLE IF NOT EXISTS 对已存在的表不做任何事，
-- 所以新列必须用 ALTER TABLE 补。
-- 但 MySQL 不支持 ADD COLUMN IF NOT EXISTS（那是 MariaDB 语法），
-- 只能先查 information_schema 再决定要不要 ALTER。
-- ---------------------------------------------------------------------
SET @ddl_sql = (
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'password_changed_at') > 0,
    'DO 0',
    'ALTER TABLE `users` ADD COLUMN `password_changed_at` DATETIME NULL COMMENT ''最近改密码时间'' AFTER `last_login_at`'
  )
);
PREPARE stmt FROM @ddl_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- 表：sessions —— 登录会话（服务端账号体系，V1.2）
--    V1.0.1 是纯本地账号，这张表为云同步版本预留
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sessions` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        BIGINT UNSIGNED NOT NULL,
  `token_hash`     CHAR(64)        NOT NULL                COMMENT '会话令牌 SHA-256 十六进制，不存明文',
  `device_label`   VARCHAR(128)    NULL                    COMMENT '设备描述，如「Windows · Edge」',
  `client_ip`      VARCHAR(45)     NULL                    COMMENT 'IPv4/IPv6，兼容 45 字符',
  `user_agent`     VARCHAR(512)    NULL,
  `expires_at`     DATETIME        NOT NULL                COMMENT '过期时间',
  `last_active_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `revoked_at`     DATETIME        NULL                    COMMENT '手动登出/强制下线时间',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_sessions_token` (`token_hash`),
  KEY `ix_sessions_user` (`user_id`, `expires_at`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='登录会话表';

-- ---------------------------------------------------------------------
-- 表：push_subscriptions —— Web Push 订阅（V1.2 真后台推送）
--    服务端到点后按此表推送；订阅失效时由推送结果回写失效状态
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        BIGINT UNSIGNED NOT NULL,
  `endpoint`       VARCHAR(512)    NOT NULL                COMMENT '推送服务端点 URL，唯一',
  `p256dh`         VARCHAR(255)    NOT NULL                COMMENT '客户端公钥（base64url）',
  `auth`           VARCHAR(255)    NOT NULL                COMMENT '认证密钥（base64url）',
  `user_agent`     VARCHAR(512)    NULL,
  `device_label`   VARCHAR(128)    NULL,
  `failure_count`  SMALLINT UNSIGNED NOT NULL DEFAULT 0    COMMENT '连续推送失败次数',
  `disabled_at`    DATETIME        NULL                    COMMENT '失效时间（推送服务返回 404/410 时置位）',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_used_at`   DATETIME        NULL                    COMMENT '最近成功推送时间',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_push_endpoint` (`endpoint`(191)),
  KEY `ix_push_user_active` (`user_id`, `disabled_at`),
  CONSTRAINT `fk_push_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Web Push 订阅表（V1.2）';

-- ---------------------------------------------------------------------
-- 表：reminder_jobs —— 定时提醒任务（V1.2 服务端调度）
--    前端提醒是应用内定时器；这版由服务端到点触发推送
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `reminder_jobs` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        BIGINT UNSIGNED NOT NULL,
  `job_type`       ENUM('daily','weekly') NOT NULL DEFAULT 'daily' COMMENT '每日写日记提醒 / 周回顾提醒',
  `remind_time`    TIME            NOT NULL                COMMENT '触发时刻',
  `remind_day`     TINYINT UNSIGNED NULL                   COMMENT '周几（1=周一 … 7=周日），仅 weekly 使用',
  `text_template`  VARCHAR(255)    NOT NULL                COMMENT '提醒文案',
  `week_start`     ENUM('monday','sunday') NOT NULL DEFAULT 'monday' COMMENT '周起始日，影响周报统计口径',
  `enabled`        TINYINT(1)      NOT NULL DEFAULT 1,
  `last_fired_at`  DATETIME        NULL                    COMMENT '最近一次触发时间，防重复',
  `next_fire_at`   DATETIME        NULL                    COMMENT '下次触发时间，调度器扫描此列',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_reminder_user_type` (`user_id`, `job_type`),
  KEY `ix_reminder_due` (`enabled`, `next_fire_at`),
  CONSTRAINT `fk_reminder_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='定时提醒任务表（V1.2 服务端调度）';

-- ---------------------------------------------------------------------
-- 表：sync_cursor —— 每个设备一条增量同步游标
--    前端 entry.syncVersion 对应这里；比全量拉取省流量
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sync_cursors` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`        BIGINT UNSIGNED NOT NULL,
  `device_id`      VARCHAR(64)     NOT NULL                COMMENT '设备标识（前端生成的 uuid）',
  `cursor`         BIGINT UNSIGNED NOT NULL DEFAULT 0      COMMENT '已消费到的全局变更序号',
  `last_sync_at`   DATETIME        NULL                    COMMENT '最近同步时间',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_sync_user_device` (`user_id`, `device_id`),
  CONSTRAINT `fk_sync_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='增量同步游标表';

-- ---------------------------------------------------------------------
-- 表：change_log —— 变更流水（增量同步的真相来源）
--    任何写操作都在同一事务里追加一条；客户端按 seq 拉取
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `change_log` (
  `seq`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '全局递增序号，同步游标指向它',
  `user_id`        BIGINT UNSIGNED NOT NULL,
  `entity`         VARCHAR(32)     NOT NULL                COMMENT 'entries / entry_items / improvements / tags',
  `entity_id`      CHAR(36)        NOT NULL                COMMENT '被变更实体的 uuid',
  `op`             ENUM('upsert','delete') NOT NULL,
  `payload`        JSON            NULL                   COMMENT '变更后的实体快照，供客户端增量应用',
  `changed_at`     DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`seq`),
  KEY `ix_changelog_user_seq` (`user_id`, `seq`),
  CONSTRAINT `fk_changelog_user` FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='变更流水表：增量同步的依据';

-- ---------------------------------------------------------------------
-- 存储过程：sp_create_user —— 注册一个账号并建好独立 schema
--    对应前端 register()：校验 → 派生密码 → 写 users → 建 schema → 初始化标签
--    属于「账号域」，所以放在 diary_meta 而不是用户 schema
-- ---------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `sp_create_user`;
DELIMITER $$
CREATE PROCEDURE `sp_create_user`(
  IN  p_username      VARCHAR(64),
  IN  p_username_key  VARCHAR(64),
  IN  p_password_hash VARCHAR(128),
  IN  p_password_salt VARCHAR(64),
  IN  p_iterations    INT UNSIGNED,
  IN  p_recovery_hash VARCHAR(128),
  IN  p_recovery_salt VARCHAR(64),
  IN  p_uuid          CHAR(36),
  OUT o_user_id       BIGINT UNSIGNED,
  OUT o_schema_name   VARCHAR(64)
)
BEGIN
  DECLARE v_schema  VARCHAR(64);
  DECLARE v_exists  INT DEFAULT 0;

  SET v_schema = CONCAT('diary_u_', LEFT(p_uuid, 8));

  -- 用户名唯一性判定（归一化后比对，防大小写/空格绕过）
  SELECT COUNT(*) INTO v_exists
    FROM `diary_meta`.`users`
   WHERE `username_key` = p_username_key;
  IF v_exists > 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '用户名已被占用';
  END IF;

  INSERT INTO `diary_meta`.`users`
    (`uuid`, `username`, `username_key`, `password_hash`, `password_salt`,
     `password_iterations`, `recovery_hash`, `recovery_salt`, `schema_name`)
  VALUES
    (p_uuid, p_username, p_username_key, p_password_hash, p_password_salt,
     p_iterations, p_recovery_hash, p_recovery_salt, v_schema);

  SET o_user_id    = LAST_INSERT_ID();
  SET o_schema_name = v_schema;

  -- 建用户数据 schema
  SET @ddl_sql = CONCAT(
    'CREATE DATABASE IF NOT EXISTS `', v_schema, '` ',
    'DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_0900_ai_ci'
  );
  PREPARE stmt FROM @ddl_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

  -- 注意：建表与灌内置标签由后端 Python 做（见 app/db.py 的
  -- _copy_tables_with_foreign_keys 与 _seed_builtin_tags）。
  -- 原因：CREATE TABLE ... LIKE 不复制外键，单独 ALTER TABLE 加外键
  -- 实测要 1.2 秒；改成读模板库的 SHOW CREATE TABLE 一次建好（含外键），
  -- 注册耗时从 2.1 秒降到 0.4 秒。
END$$
DELIMITER ;

-- ---------------------------------------------------------------------
-- 存储过程：sp_drop_user —— 注销账号并清理全部数据
-- ---------------------------------------------------------------------
DROP PROCEDURE IF EXISTS `sp_drop_user`;
DELIMITER $$
CREATE PROCEDURE `sp_drop_user`(IN p_user_id BIGINT UNSIGNED)
BEGIN
  DECLARE v_schema VARCHAR(64);

  SELECT `schema_name` INTO v_schema
    FROM `diary_meta`.`users` WHERE `id` = p_user_id;

  IF v_schema IS NOT NULL THEN
    SET @ddl_sql = CONCAT('DROP DATABASE IF EXISTS `', v_schema, '`');
    PREPARE stmt FROM @ddl_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
  END IF;

  DELETE FROM `diary_meta`.`users` WHERE `id` = p_user_id;
END$$
DELIMITER ;
