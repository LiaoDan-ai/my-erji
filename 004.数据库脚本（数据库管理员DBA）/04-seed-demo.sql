-- =====================================================================
-- 日记本 · 演示数据（便于在 Workbench 里直接看到内容）
--
-- 用法：
--   mysql --defaults-extra-file=<cnf> diary_u_11111111 < 04-seed-demo.sql
--   （或先 USE 到目标用户 schema 再执行）
--
-- 数据形状与前端 entry 完全一致，走真实的 sp_apply_entry 过程，
-- 因此表里的内容与前端写入的完全同构。
-- =====================================================================

USE `diary_u_11111111`;

SET @uid = (SELECT `id` FROM `diary_meta`.`users` WHERE `schema_name` = 'diary_u_11111111');

-- ---------- 日记 1：内容完整，五分区都有 ----------
CALL sp_apply_entry(@uid, '{
  "id":"demo-0001","date":"2026-12-01","title":"12月1日",
  "mood":{"score":4,"tags":["平静"]},
  "happy":["把拖了两周的季度复盘写完了","同事请我喝了咖啡","早睡了一次，起床没那么痛苦"],
  "unhappy":["会上方案被否了","地铁晚点，迟到了 20 分钟"],
  "reflection":"方案被否可能是我只讲了结论没讲过程。下次先讲思路再讲方案。",
  "improvements":[
    {"id":"demo-i-1","content":"每天 23 点前放下手机","status":"todo","dueDate":"2026-12-20",
     "createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z"},
    {"id":"demo-i-2","content":"先讲逻辑再讲方案","status":"doing",
     "createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z"}
  ],
  "gains":["学会了先讲逻辑再讲细节"],
  "tags":["💼工作","🌱成长"],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-01T22:00:00.000Z",
  "starred":false,"wordCount":48,
  "createdAt":"2026-12-01T10:00:00.000Z","updatedAt":"2026-12-01T22:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- ---------- 日记 2：含逾期改进项（dueDate 已过且未完成） ----------
CALL sp_apply_entry(@uid, '{
  "id":"demo-0002","date":"2026-12-02","title":"12月2日",
  "mood":{"score":3,"tags":[]},
  "happy":["和家里通了很久电话","做了顿好吃的饭"],
  "unhappy":["又熬夜了","有点焦虑"],
  "reflection":"焦虑多半来自事情没写下来。写下来之后好像就没那么吓人了。",
  "improvements":[
    {"id":"demo-i-3","content":"每周日晚上记账","status":"doing","dueDate":"2026-12-04",
     "createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-02T10:00:00.000Z"},
    {"id":"demo-i-4","content":"每天只定三件要紧的事","status":"done","doneDate":"2026-12-03T09:00:00.000Z",
     "createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-03T09:00:00.000Z"}
  ],
  "gains":["发现把焦虑写下来会减轻"],
  "tags":["🏠家庭","💪健康"],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-02T22:00:00.000Z",
  "starred":true,"wordCount":52,
  "createdAt":"2026-12-02T10:00:00.000Z","updatedAt":"2026-12-03T09:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- ---------- 日记 3：连续记录的一天 ----------
CALL sp_apply_entry(@uid, '{
  "id":"demo-0003","date":"2026-12-03","title":"12月3日",
  "mood":{"score":5,"tags":["兴奋"]},
  "happy":["被朋友拉去爬山，山顶很安静","完成了读书笔记","天气特别好"],
  "unhappy":["下山时崴了脚"],
  "reflection":"心情好的时候人会更愿意出门。出门这件事本身就有用。",
  "gains":["知道走路能把情绪拉回来"],
  "tags":["🏃健康","📚学习","💬社交"],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-03T22:00:00.000Z",
  "starred":false,"wordCount":61,
  "createdAt":"2026-12-03T10:00:00.000Z","updatedAt":"2026-12-03T22:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- ---------- 日记 4：低心情 ----------
CALL sp_apply_entry(@uid, '{
  "id":"demo-0004","date":"2026-12-04","title":"12月4日",
  "mood":{"score":2,"tags":["疲惫","烦躁"]},
  "happy":["把存款的账算清楚了"],
  "unhappy":["还是存不下钱","事情有点多，脑子一直是满的"],
  "reflection":"不是收入不够，是没记账就不知道自己花了多少。一天塞了太多事，需要排优先级。",
  "improvements":[
    {"id":"demo-i-5","content":"把杂事集中到下午处理","status":"todo","dueDate":"2026-12-25",
     "createdAt":"2026-12-04T10:00:00.000Z","updatedAt":"2026-12-04T10:00:00.000Z"}
  ],
  "gains":["弄清了钱的去向"],
  "tags":["💰财务","🌱成长"],
  "templateId":"standard5","completed":true,"completedAt":"2026-12-04T22:00:00.000Z",
  "starred":false,"wordCount":44,
  "createdAt":"2026-12-04T10:00:00.000Z","updatedAt":"2026-12-04T22:00:00.000Z",
  "syncVersion":1,"schemaVersion":1
}');

-- ---------- 日记 5：空草稿（未完成，不参与统计） ----------
CALL sp_apply_entry(@uid, '{
  "id":"demo-0005","date":"2026-12-05","title":"12月5日",
  "mood":{"score":null,"tags":[]},
  "happy":[],"unhappy":[],"reflection":"",
  "improvements":[],"gains":[],"tags":[],"attachments":[],
  "templateId":"standard5","completed":false,"completedAt":null,
  "starred":false,"wordCount":0,
  "createdAt":"2026-12-05T10:00:00.000Z","updatedAt":"2026-12-05T10:00:00.000Z",
  "syncVersion":0,"schemaVersion":1
}');

-- ---------- 回看：各表都有内容 ----------
SELECT '日记主表' AS 表, COUNT(*) AS 行数 FROM `entries`
UNION ALL SELECT '开心的事', COUNT(*) FROM `entry_happy`
UNION ALL SELECT '不开心的事', COUNT(*) FROM `entry_unhappy`
UNION ALL SELECT '收获', COUNT(*) FROM `entry_gains`
UNION ALL SELECT '改进项', COUNT(*) FROM `improvements`
UNION ALL SELECT '心情标签', COUNT(*) FROM `entry_mood_tags`
UNION ALL SELECT '日记标签', COUNT(*) FROM `entry_tags`
UNION ALL SELECT '标签字典', COUNT(*) FROM `tags`
UNION ALL SELECT '全文索引', COUNT(*) FROM `entry_search`
UNION ALL SELECT '变更流水', COUNT(*) FROM `diary_meta`.`change_log`;
