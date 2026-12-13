-- hamfirst D1 migration 0011 — analyticsTags 落站点自身设置（Change「统计装到正式站：clarity」）
-- 老板计量标签五键（GA4/Clarity/Cloudflare/GTM/Plausible，id 由 Change 下发的站点设置提供）写入既有
-- site_settings 表（0010 建表）key='analyticsTags' 一行；value 为 JSON 文本，即标签唯一真源
--（本仓无 lib/site-config.json）。Worker 的 GET /api/_site/settings（src/events.ts）读取本行，
-- 白名单五键后对站点暴露 analyticsTags；未配置（无行/坏 JSON）时响应不带该字段。
-- 幂等 upsert：已存在行按新值更新并刷新 updated_at，重复 apply 结果不变。
-- 纪律：binding=DB 沿 wrangler.toml 不改绑定名；dev/staging/production 三库各自 apply（ADR-9 独立库）。
INSERT INTO site_settings (key, value) VALUES (
  'analyticsTags',
  '{"ga4":"G-231ETDLFQK","clarity":"zm55qsc1et","cloudflare":"7a460f6f251242edab5ff0e32ebd3cbf","gtm":"GTM-TM3J88PQ","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"hamfirst.com"}}'
)
ON CONFLICT(key) DO UPDATE SET
  value      = excluded.value,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
