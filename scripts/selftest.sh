#!/usr/bin/env bash
# selftest.sh — R8.1 全链路自测（typecheck → migrate+seed → wrangler dev → curl 级断言）
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== typecheck =="
./node_modules/.bin/tsc --noEmit && echo "typecheck ok"
echo "== selftest (R8.1 core) =="
python3 scripts/selftest.py 2>&1 | tee selftest-last.log
echo "== selftest (R8.4 tools) =="
python3 scripts/selftest-tools.py 2>&1 | tee selftest-tools-last.log
echo "== selftest (R8.5 auth+billing) =="
python3 scripts/selftest-billing.py 2>&1 | tee selftest-billing-last.log
echo "== selftest (R8.7 logbook) =="
python3 scripts/selftest-logbook.py 2>&1 | tee selftest-logbook-last.log
echo "== selftest (R9.2 seo: sitemap+robots) =="
python3 scripts/selftest-seo.py 2>&1 | tee selftest-seo-last.log
echo "== selftest (R17.3 prerender: 逐路由原始 HTML) =="
python3 scripts/selftest-prerender.py 2>&1 | tee selftest-prerender-last.log
