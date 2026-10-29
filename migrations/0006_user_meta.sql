-- hamfirst D1 migration 0006 — R8.5b 用户 meta 列（契约 §4.1 预留）
-- 用途：has_migrated 派生源（meta IS NOT NULL = 已迁移）。local-migration 端点本体属待定项#2，本迁移只先落列，
-- 让 GET /api/auth/session 与 /api/me 的 User.has_migrated 字段有真实事实源（不再恒 false）。
ALTER TABLE users ADD COLUMN meta TEXT;
