-- =====================================================================
-- 日记本 · 用户数据 schema 模板
-- 版本：v1.0 · 目标库：MySQL 8.0+
--
-- 用法
--   把下面所有 `diary_u_template` 替换为目标用户的 schema 名
--   （约定：diary_u_ + 用户 uuid 前 8 位，与 diary_meta.users.schema_name 一致）
--   账号注册时由服务端用同一份模板执行一遍；注销时整体 DROP。
--
-- 表与前端字段的对应关系（前端：js/core/store.js 的 entry 对象）
--   entries          ← entry 主字段
--   entry_happy      ← entry.happy[]      开心的事
--   entry_unhappy    ← entry.unhappy[]    不开心的事
--   entry_gains      ← entry.gains[]      收获
--   entry_mood_tags  ← entry.mood.tags[]  心情标签
--   entry_tags       ← entry.tags[]       日记标签（含 emoji）
--   improvements     ← entry.improvements[] 改进项（跨日记独立聚合）
--   attachments      ← entry.attachments[]   图片附件
--   tags             ← 标签字典（含 emoji，与 DEFAULT_TAG_EMOJI 对应）
--   user_settings    ← localStorage 的 diary.settings.v1
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `diary_u_template`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;  -- 用户数据 schema 模板（每个账号一份）

USE `diary_u_template`;

-- ---------------------------------------------------------------------
-- 表：entries —— 日记主表
--    前端 date 是 YYYY-MM-DD 字符串且全局唯一，这里用 DATE + 唯一索引等价实现
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entries` (
  `id`             CHAR(36)        NOT NULL                COMMENT '主键，前端 uid() 生成的 UUID',
  `entry_date`     DATE            NOT NULL                COMMENT '日记日期，对应前端 entry.date',
  `title`          VARCHAR(200)    NOT NULL DEFAULT ''     COMMENT '标题，默认「12月3日」形式',
  `mood_score`     TINYINT UNSIGNED NULL                   COMMENT '心情 1-5，对应 entry.mood.score',
  `reflection`     TEXT            NULL                    COMMENT '反思正文，对应 entry.reflection',
  `template_id`    VARCHAR(32)     NOT NULL DEFAULT 'standard5' COMMENT '分区模板 id',
  `completed`      TINYINT(1)      NOT NULL DEFAULT 0      COMMENT '是否完成书写（空草稿不计入统计）',
  `completed_at`   DATETIME(3)     NULL                    COMMENT '完成时间',
  `starred`        TINYINT(1)      NOT NULL DEFAULT 0      COMMENT '是否收藏',
  `word_count`     INT UNSIGNED    NOT NULL DEFAULT 0      COMMENT '字数，对应 entry.wordCount',
  `weather`        VARCHAR(32)     NULL                    COMMENT '天气（FR-A9 预留字段）',
  `location`       VARCHAR(128)    NULL                    COMMENT '位置（FR-A9 预留字段）',
  `created_at`     DATETIME(3)     NOT NULL                COMMENT '创建时间',
  `updated_at`     DATETIME(3)     NOT NULL                COMMENT '最后修改时间，同步与冲突判定依据',
  `deleted_at`     DATETIME(3)     NULL                    COMMENT '软删除时间，对应 entry.deletedAt；回收站',
  `sync_version`   INT UNSIGNED    NOT NULL DEFAULT 0      COMMENT '同步版本号，对应 entry.syncVersion',
  `schema_version` SMALLINT UNSIGNED NOT NULL DEFAULT 1    COMMENT '本地结构版本，对应 entry.schemaVersion',

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_entries_date` (`entry_date`),
  KEY `ix_entries_updated` (`updated_at`),
  KEY `ix_entries_completed` (`completed`, `entry_date`),
  KEY `ix_entries_mood` (`mood_score`),
  KEY `ix_entries_deleted` (`deleted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='日记主表';

-- ---------------------------------------------------------------------
-- 表：entry_happy —— 开心的事明细
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_happy` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `entry_id`   CHAR(36)        NOT NULL,
  `position`   SMALLINT UNSIGNED NOT NULL DEFAULT 0        COMMENT '原始数组下标，保持显示顺序',
  `content`    VARCHAR(2000)   NOT NULL                    COMMENT '一条开心的事',

  PRIMARY KEY (`id`),
  KEY `ix_happy_entry` (`entry_id`, `position`),
  CONSTRAINT `fk_happy_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='开心的事明细表';

-- ---------------------------------------------------------------------
-- 表：entry_unhappy —— 不开心的事明细
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_unhappy` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `entry_id`   CHAR(36)        NOT NULL,
  `position`   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `content`    VARCHAR(2000)   NOT NULL,

  PRIMARY KEY (`id`),
  KEY `ix_unhappy_entry` (`entry_id`, `position`),
  CONSTRAINT `fk_unhappy_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='不开心的事明细表';

-- ---------------------------------------------------------------------
-- 表：entry_gains —— 收获明细
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_gains` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `entry_id`   CHAR(36)        NOT NULL,
  `position`   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `content`    VARCHAR(2000)   NOT NULL,

  PRIMARY KEY (`id`),
  KEY `ix_gains_entry` (`entry_id`, `position`),
  CONSTRAINT `fk_gains_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='收获明细表';

-- ---------------------------------------------------------------------
-- 表：tags —— 标签字典
--    前端标签形如「💼工作」，emoji 与名称分开存便于按名称检索与换图
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tags` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(64)     NOT NULL                COMMENT '标签名（不含 emoji），如「工作」',
  `emoji`      VARCHAR(16)     NOT NULL DEFAULT ''     COMMENT '标签表情，如「💼」',
  `is_builtin` TINYINT(1)      NOT NULL DEFAULT 0      COMMENT '是否内置标签（DEFAULT_TAG_EMOJI 那 8 个）',
  `use_count`  INT UNSIGNED    NOT NULL DEFAULT 0      COMMENT '使用次数，标签管理页排序用',
  `created_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_tags_name` (`name`),
  KEY `ix_tags_builtin` (`is_builtin`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='标签字典表';

-- ---------------------------------------------------------------------
-- 表：entry_tags —— 日记 ↔ 标签 关联
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_tags` (
  `entry_id`    CHAR(36)        NOT NULL,
  `tag_id`      BIGINT UNSIGNED NOT NULL,
  `created_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`entry_id`, `tag_id`),
  KEY `ix_entry_tags_tag` (`tag_id`),
  CONSTRAINT `fk_et_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_et_tag` FOREIGN KEY (`tag_id`)
    REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='日记标签关联表';

-- ---------------------------------------------------------------------
-- 表：entry_mood_tags —— 心情标签关联
--    与日记标签分开：统计维度不同（心情 vs 主题）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_mood_tags` (
  `entry_id`    CHAR(36)        NOT NULL,
  `tag_name`    VARCHAR(64)     NOT NULL                COMMENT '心情标签名，如「平静」；固定词表不建字典表',
  `created_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (`entry_id`, `tag_name`),
  KEY `ix_mood_tags_name` (`tag_name`),
  CONSTRAINT `fk_emt_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='心情标签关联表';

-- ---------------------------------------------------------------------
-- 表：improvements —— 改进项
--    独立成表的原因：改进看板要跨全部日记聚合三列状态、
--    算逾期、算关闭率，内嵌 JSON 查不动。
--    对应前端 entry.improvements[]，其中 content→content，
--    status→status（todo/doing/done），dueDate→due_date。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `improvements` (
  `id`          CHAR(36)        NOT NULL                COMMENT '主键，前端 uid()',
  `entry_id`    CHAR(36)        NOT NULL                COMMENT '来源日记，删除日记时级联删除',
  `content`     VARCHAR(1000)   NOT NULL                COMMENT '改进内容',
  `status`      ENUM('todo','doing','done') NOT NULL DEFAULT 'todo' COMMENT '状态：待改进/进行中/已改进',
  `due_date`    DATE            NULL                    COMMENT '截止日期，FR-C5 看板逾期判定依据',
  `done_date`   DATETIME(3)     NULL                    COMMENT '完成时间',
  `position`    SMALLINT UNSIGNED NOT NULL DEFAULT 0     COMMENT '在原日记内的序号',
  `created_at`  DATETIME(3)     NOT NULL,
  `updated_at`  DATETIME(3)     NOT NULL,
  `deleted_at`  DATETIME(3)     NULL                    COMMENT '软删除',

  PRIMARY KEY (`id`),
  KEY `ix_impr_entry` (`entry_id`),
  KEY `ix_impr_status_due` (`status`, `due_date`),
  KEY `ix_impr_updated` (`updated_at`),
  CONSTRAINT `fk_impr_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='改进项表：跨日记聚合的待办闭环';

-- ---------------------------------------------------------------------
-- 表：attachments —— 图片附件
--    前端存 Blob，服务端存对象存储的 key 与元信息
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attachments` (
  `id`          CHAR(36)        NOT NULL                COMMENT '主键',
  `entry_id`    CHAR(36)        NOT NULL,
  `mime`        VARCHAR(64)     NOT NULL DEFAULT 'image/jpeg',
  `size`        INT UNSIGNED    NOT NULL DEFAULT 0      COMMENT '字节数',
  `width`       INT UNSIGNED    NULL                    COMMENT '像素宽',
  `height`      INT UNSIGNED    NULL                    COMMENT '像素高',
  `storage_key` VARCHAR(512)    NOT NULL                COMMENT '对象存储路径或云端 URL',
  `created_at`  DATETIME(3)     NOT NULL,
  `deleted_at`  DATETIME(3)     NULL,

  PRIMARY KEY (`id`),
  KEY `ix_att_entry` (`entry_id`),
  CONSTRAINT `fk_att_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='图片附件表';

-- ---------------------------------------------------------------------
-- 表：attachment_blobs —— 附件二进制本体
--    attachments 表只存元信息（mime/尺寸）与 storage_key，
--    二进制本体放这张表。生产环境建议换成对象存储（S3/OSS），
--    这里为了零外部依赖先存在库里。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attachment_blobs` (
  `attachment_id` CHAR(36)     NOT NULL                COMMENT '对应 attachments.id',
  `data`         LONGBLOB       NOT NULL                COMMENT '二进制本体',
  `created_at`   DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`attachment_id`),
  CONSTRAINT `fk_blob_attachment` FOREIGN KEY (`attachment_id`)
    REFERENCES `attachments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='附件二进制表';

-- ---------------------------------------------------------------------
-- 表：user_settings —— 用户设置
--    对应前端 localStorage['diary.settings.v1'] 的全部字段，
--    键值化存放，新增设置项无需改表结构
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_settings` (
  `setting_key`  VARCHAR(64)     NOT NULL                COMMENT '设置项键名',
  `setting_value` TEXT            NULL                    COMMENT '设置项值（JSON 序列化）',
  `updated_at`    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='用户设置表（键值型，与前端 settings 对象一一对应）';

-- ---------------------------------------------------------------------
-- 表：entry_search —— 全文检索索引
--    前端 FR-B3 全文搜索是内存匹配；服务端用 MySQL FULLTEXT
--    承担「日记多了也能搜」的能力
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `entry_search` (
  `entry_id`    CHAR(36)        NOT NULL,
  `title`       VARCHAR(200)    NOT NULL DEFAULT '',
  `body`        TEXT            NOT NULL                COMMENT '五分区正文拼接后的检索文本',
  `updated_at`  DATETIME(3)     NOT NULL,

  PRIMARY KEY (`entry_id`),
  -- 中文全文检索必须用 ngram 解析器：
  -- MySQL 默认分词器按空格切词，中文整句会被当成一个 token，
  -- innodb_ft_min_token_size 默认按字节算（3），一个汉字刚好 3 字节，
  -- 导致中文几乎搜不到。ngram 把文本切成 2 字节的 gram，中文才能检索。
  FULLTEXT KEY `ft_entry_search` (`title`, `body`) WITH PARSER ngram,
  CONSTRAINT `fk_search_entry` FOREIGN KEY (`entry_id`)
    REFERENCES `entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='日记全文检索索引表';
