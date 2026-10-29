-- hamfirst D1 migration 0004 — R8.5 账号+订阅后端
-- subscriptions 预留表启用：补扣款留痕两列（退款窗口/净收核算依赖）+ 退款时间戳
-- 依据：PRD v0.4 §2.5（Waffo MoR）/§9（费率 3.9%+$0.50）/老板 10-25 退款终裁（7 天窗口扣手续费）

ALTER TABLE subscriptions ADD COLUMN last_charged_at TEXT;  -- 最近一次扣款时间（renewed/created 刷新）
ALTER TABLE subscriptions ADD COLUMN price_paid REAL;      -- 最近一次扣款金额（pricing.ts 真源写入）
ALTER TABLE subscriptions ADD COLUMN refunded_at TEXT;     -- refunded 事件时间戳（取消子集语义）
