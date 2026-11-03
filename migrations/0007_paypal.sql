-- R11.1 支付通道切换：Waffo → PayPal Subscriptions（老板 10-30 令）
-- 订阅表对齐键改名（数据保留）；webhook 幂等表 webhook_events 结构不变（event id=PayPal WH-xxx）。
-- 纪律：staging/production 部署时必须先 apply 本迁移再切流量（否则新代码 SQL 找不到列）。
ALTER TABLE subscriptions RENAME COLUMN waffo_sub_id TO provider_sub_id;  -- PayPal subscription id（checkout 创建/事件回传对齐键）
