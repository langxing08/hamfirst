-- R15.1 Waffo Pancake 双收款通道：订阅行补 provider 列（'paypal' | 'waffo'，缺省 paypal=存量行）
-- 纪律：staging/production 部署时必须先 apply 本迁移再切流量（否则新代码 SQL 找不到列）。
ALTER TABLE subscriptions ADD COLUMN provider TEXT NOT NULL DEFAULT 'paypal';
