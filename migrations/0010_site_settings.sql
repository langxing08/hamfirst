-- hamfirst D1 migration 0010 — site_settings（站点设置 KV + analyticsTags；Change「统计装到正式站」）
-- 老板计量标签（GA4/Clarity/Cloudflare/GTM/Plausible 五键）作为站点设置落库：key='analyticsTags' 一行，
-- value 为 JSON 文本，与 web/src/lib/site-config.json 的 analyticsTags 完全一致（同一真源，两处存放）。
-- 前端标签注入组件（生产构建）读配置文件；本行供 Worker/后台与 run_qa_checks 核对站点自身设置，不新增绑定。
-- 纪律：dev/staging/production 三库各自 apply（ADR-9 独立库）；binding=DB 沿用 wrangler.toml，不改名。
CREATE TABLE IF NOT EXISTS site_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO site_settings (key, value) VALUES (
  'analyticsTags',
  '{"ga4":"G-231ETDLFQK","clarity":"zm55qsc1et","cloudflare":"7a460f6f251242edab5ff0e32ebd3cbf","gtm":"GTM-TM3J88PQ","plausible":{"src":"https://plausible.shipsolo.io/js/script.js","domain":"hamfirst.com"}}'
)
ON CONFLICT(key) DO UPDATE SET
  value      = excluded.value,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
