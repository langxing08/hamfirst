-- hamfirst D1 migration 0001 — waitlist（v1 契约 §2.4 原样承接，R8-v1b 移植）
-- source 枚举按 PRD v0.4 §2.4 增补 journey（v1.5 W2 接管时写入，v1 提前放开枚举不放宽收集点）
CREATE TABLE waitlist (
  email      TEXT NOT NULL,
  source     TEXT NOT NULL CHECK (source IN ('exam_result','log_placeholder','journey')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(email)
);
