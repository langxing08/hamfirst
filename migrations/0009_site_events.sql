-- hamfirst D1 migration 0009 — shipsite_events（站点事件记录；Events 契约：read_plan("owner-accounts.md")「Events」章节）
-- 浏览器事件行 id 形如 evt_ + 16 位小写 hex；结算四名（purchase/refund/checkout_started/checkout_completed）
-- 由 Worker 结算代码以 evs_ 前缀直写本表，POST /api/_site/events 对这四个名字一律 400 不落行。
-- sid 仅 "session" 模式且访客同意后的访问 id，其余为空；props 存少量短标量的 JSON 对象文本。
-- 纪律：staging/production 部署时必须先 apply 本迁移再切流量（同 0008 教训）。
CREATE TABLE shipsite_events (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  path        TEXT,
  props       TEXT,
  occurred_at TEXT NOT NULL,
  sid         TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
