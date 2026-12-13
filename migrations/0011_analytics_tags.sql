-- hamfirst D1 migration 0011 — analyticsTags 落站点自身设置（Change「统计标签补装到正式站」）
-- 一次性迁移：把 web/src/lib/site-config.json 的 analyticsTags（GA4/Clarity/Cloudflare/GTM/
-- Plausible 五键）写入既有 site_settings 表（0010 建表）key='analyticsTags' 一行；value 为
-- JSON 文本，与配置文件逐字一致（同一真源，两处存放）。幂等 upsert：已存在行按新值更新并刷新
-- updated_at，重复 apply 结果不变。
-- 纪律：binding=DB 沿 wrangler.toml 不改绑定名；dev/staging/production 三库各自 apply（ADR-9 独立库）。
INSERT INTO site_settings (key, value) VALUES (
  'analyticsTags',
  '{"ga4":"G-231ETDLFQK","clarity":"zm55qsc1et","cloudflare":"7a460f6f251242edab5ff0e32ebd3cbf","gtm":"GTM-TM3J88PQ","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"hamfirst.com"}}'
)
ON CONFLICT(key) DO UPDATE SET
  value      = excluded.value,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
