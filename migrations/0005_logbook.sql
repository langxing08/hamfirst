-- hamfirst D1 migration 0005 — R8.7 日志工作台（qsos/sync_state 预留表启用前补索引）
-- 表结构沿 0003（列定义 PRD §4.1 定稿），本迁移只补按用户查询/统计的索引

CREATE INDEX idx_sync_state_user ON sync_state(user_id, service);
CREATE INDEX idx_qsos_user_mode ON qsos(user_id, mode);
