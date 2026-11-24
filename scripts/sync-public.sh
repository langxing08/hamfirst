#!/usr/bin/env bash
# sync-public.sh — R17.3：把 web/dist（vite build + 预渲染产物）同步到 public/（Workers 静态资产目录）。
#
# 用法：cd web && npm run build && npm run sync:public     （或仓库根：bash scripts/sync-public.sh）
#
# 规则（R17.3 任务卡约束）：
#   - rsync dist → public，排除 404.html / _headers / robots.txt / indexnow-*（这些是 public/ 自有的运维文件，dist 里没有，
#     --exclude 同时保护它们不被 --delete 删掉）
#   - --delete：旧 hash 资产（assets/index-<oldhash>.js|css）与已下线路由目录一并清掉，避免 public/ 堆陈旧产物
#   - 同步后自检：public/ 里每条公开路由都有 index.html，且引用的 JS/CSS 都存在
set -euo pipefail
cd "$(dirname "$0")/.."

rsync -a --delete \
  --exclude '404.html' --exclude '_headers' --exclude 'robots.txt' --exclude 'indexnow-*' \
  web/dist/ public/

# ---- 自检：清单里每条非重定向公开路由在 public/ 都有预渲染页，且页内引用的资产存在 ----
node - <<'EOF'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
const manifest = readFileSync('src/seo/public-routes.generated.ts', 'utf8')
const block = manifest.split('export const PUBLIC_ROUTES')[1]?.split('];')[0] ?? ''
const routes = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1])
const routesSrc = readFileSync('web/src/routes.tsx', 'utf8')
const redirects = new Set([...routesSrc.matchAll(/\{\s*path:\s*'([^']*)'\s*,\s*element:\s*<Navigate\b/g)].map((m) => m[1]))
const assets = new Set(readdirSync('public/assets'))
let missing = [], broken = []
for (const r of routes) {
  if (redirects.has(r)) continue
  const file = r === '/' ? 'public/index.html' : `public/${r.slice(1)}index.html`
  if (!existsSync(file)) { missing.push(r); continue }
  const html = readFileSync(file, 'utf8')
  for (const m of html.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g)) if (!assets.has(m[1])) broken.push(`${r} → ${m[1]}`)
}
if (missing.length || broken.length) {
  if (missing.length) console.error(`FAIL public/ missing prerendered pages (${missing.length}): ${missing.slice(0, 8).join(' ')}${missing.length > 8 ? ' …' : ''}`)
  if (broken.length) console.error(`FAIL public/ pages reference missing assets: ${broken.slice(0, 8).join(' | ')}`)
  process.exit(1)
}
console.log(`sync-public OK — ${routes.length - [...routes].filter((r) => redirects.has(r)).length} prerendered pages in public/, assets resolve`)
EOF
