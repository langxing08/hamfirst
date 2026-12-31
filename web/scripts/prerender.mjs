#!/usr/bin/env node
/**
 * R17.3 全站预渲染：构建期把 PUBLIC_ROUTES 逐路由落成 dist/<route>/index.html。
 *
 * 流程（npm run build 的第三步，前两步 tsc + vite build 已产出 dist/index.html SPA 壳）：
 *   1. vite SSR build（scripts/prerender/entry.tsx → .prerender-ssr/，构建后即弃，已 gitignore）
 *   2. 每路由 renderToString(<StaticRouter><Matched/></StaticRouter>) 出首屏 HTML
 *   3. head = SPA 壳模板去掉 title/description/canonical + renderHeadTags(resolveSeo(route))
 *      （与运行时 useSEO 同一份数据与拼装规则 → curl 取回的 head = 渲染态 head）
 *   4. <div id="root"></div> → <div id="root">…</div>；JS/CSS 引用原样不动，
 *      浏览器加载后 createRoot 重新渲染同一棵树（非 hydrateRoot，行为与现在完全一致）
 *
 * 范围 = src/seo/public-routes.generated.ts（与 sitemap 同一份清单；/account、/checkout 等私有页
 * 不预渲染，继续走 SPA 壳）。未匹配路径没有落任何 index.html，交给 Workers not_found 兜底（R17.1 真 404）。
 * 生产构建另把 GA4/Clarity 标签（真源 web/src/lib/site-config.json 的 analyticsTags）预注入每页
 * 与空壳 <head>（本 Change「统计装到正式站」）：仅生产注入、失败不阻断，详见下方「生产测量标签预注入」段。
 *
 * 用法：node scripts/prerender.mjs   （可重复执行；dist/index.html 已是预渲染产物时会自动重建 SPA 壳）
 * 环境变量：PRERENDER_SSR_ONLY=1 只跑第 1 步（调试用）
 */
import { build } from 'vite'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(web, 'dist')
const ssrOut = join(web, '.prerender-ssr')
const t0 = Date.now()

if (!(await stat(join(dist, 'index.html')).catch(() => null))) {
  console.error('[prerender] dist/index.html 不存在——先跑 vite build（npm run build 会按序执行）')
  process.exit(1)
}

const ROOT_RE = /<div id="root"><\/div>/

// ---- 0. SPA 壳模板：必须是 vite build 的原始壳（#root 为空）----
// 重复执行时 dist/index.html 已是首页预渲染产物 → 重跑一次客户端构建还原壳（vite 会清空 dist，旧预渲染页一并清掉）。
let template = await readFile(join(dist, 'index.html'), 'utf8')
if (!ROOT_RE.test(template)) {
  console.log('[prerender] dist/index.html 已是预渲染产物 → 重建 SPA 壳')
  await build({ root: web, logLevel: 'warn' })
  template = await readFile(join(dist, 'index.html'), 'utf8')
  if (!ROOT_RE.test(template)) throw new Error('[prerender] vite build 后仍拿不到 SPA 壳模板')
}

// ---- 1. SSR bundle ----
await rm(ssrOut, { recursive: true, force: true })
await build({
  root: web,
  logLevel: 'warn',
  build: {
    ssr: 'scripts/prerender/entry.tsx',
    outDir: '.prerender-ssr',
    emptyOutDir: true,
    minify: false,
    sourcemap: false,
  },
})
const tSsr = Date.now()
if (process.env.PRERENDER_SSR_ONLY) {
  console.log(`[prerender] SSR bundle ready in ${tSsr - t0}ms → ${ssrOut}`)
  process.exit(0)
}
// 构建期 localStorage 桩：让「首访空态」与浏览器一致，也避免 Node ≥22 内置 localStorage 的实验性告警。
// 页面里的读取都包了 try/catch，桩只是把行为钉死为空存储。
const store = new Map()
const localStorageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  get length() {
    return store.size
  },
}
// Node ≥22 起 webstorage 内置：globalThis.localStorage 可能是只有 getter 的访问器，
// .mjs（严格模式）下直接赋值会抛 TypeError，让本步骤 exit 1、npm run build 整体失败
// （tsc/vite 均已过、prerender 退出 1 的 change_build_failed 即此类崩溃）。
// 于是先试普通赋值；抛错改用 defineProperty 覆盖；仍不行就保留环境自带实现——
// 页面对存储的读取都包了 try/catch，「首访=空存储」口径不受影响，只是装桩不再炸构建。
try {
  globalThis.localStorage = localStorageStub
} catch {
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      value: localStorageStub,
      configurable: true,
      writable: true,
    })
  } catch {
    /* 保留环境自带 localStorage：SSR 语义不变 */
  }
}

const { renderRoute, renderHeadTags } = await import(pathToFileURL(join(ssrOut, 'entry.js')).href)

// ---- 公开路由清单（与 sitemap 同源）----
// 只取 PUBLIC_ROUTES 数组块：生成文件（R17.1 起）还含 PUBLIC_ROUTE_LASTMOD / SPA_ROUTES，不能全文件匹配。
const manifestSrc = await readFile(join(web, '../src/seo/public-routes.generated.ts'), 'utf8')
const block = manifestSrc.split('export const PUBLIC_ROUTES')[1]?.split('];')[0]
if (!block) throw new Error('[prerender] PUBLIC_ROUTES block not found in public-routes.generated.ts')
const ROUTES = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1])
if (ROUTES.length < 50) {
  console.error(`[prerender] route list suspiciously short: ${ROUTES.length}`)
  process.exit(1)
}
// 客户端重定向路由（element=<Navigate>）SSR 出不了正文（重定向在 effect 里，构建期不执行）——
// 不落产物、交回 SPA 壳（浏览器加载 JS 后照常跳转）。清单默认不含此类路由；若被显式纳入（如 hub 强制项）则在此跳过并提示。
const REDIRECT_RE = /\{\s*path:\s*'([^']*)'\s*,\s*element:\s*<Navigate\b/g
const routesSrc = await readFile(join(web, 'src/routes.tsx'), 'utf8')
const REDIRECTS = new Set([...routesSrc.matchAll(REDIRECT_RE)].map((m) => m[1]))
const skipped = ROUTES.filter((r) => REDIRECTS.has(r))
for (const r of skipped) console.log(`[prerender] skip ${r} (client redirect route → SPA shell)`)
const PRERENDER = ROUTES.filter((r) => !REDIRECTS.has(r))

// ---- 生产测量标签预注入（本 Change「统计装到正式站」）----
// 平台核对只看返回的初始 HTML（不执行 JS），而 GA4/Clarity 此前仅由浏览器端 AnalyticsTags
// 的 useEffect 注入 → 初始 HTML 里永远没有这两个标签，平台核对因此一直判「未装上」。
// 这里在预渲染阶段把 analyticsTags（真源 web/src/lib/site-config.json，与运行时同一份设置）
// 的 GA4 与 Clarity 直接写进模板 <head>：预渲染页（dist/<route>/index.html）与空壳
// dist/spa-shell.html（→ public/spa-shell.html，服务私有页/未匹配路径）一并带上。
// GTM/Plausible/Cloudflare 维持现状不动；public/_headers 的 CSP 本就放行 gtag/clarity 域。
// 仅生产注入：显式构建环境变量优先（NEXT_PUBLIC_BUILD_ENV / VITE_BUILD_ENV，与 AnalyticsTags
// 的 resolveProductionBuild 同口径），缺位回退 NODE_ENV —— 上方 vite build() 的 resolveConfig
// 会在 NODE_ENV 未设时把它置为本次构建的 mode（build 默认 'production'）。
// 容错纪律：读取/注入全程 try/catch，失败只告警、模板保持原样，绝不阻断任何页面的产出。
function resolvePrerenderProductionBuild() {
  const declared = process.env.NEXT_PUBLIC_BUILD_ENV ?? process.env.VITE_BUILD_ENV
  if (typeof declared === 'string' && declared !== '') return declared === 'production'
  const nodeEnv = process.env.NODE_ENV
  if (nodeEnv === 'production') return true
  if (nodeEnv !== undefined && nodeEnv !== '') return false
  // NODE_ENV 仍缺位的极端流水线兜底按生产处理：本脚本只会被构建流水线（npm run build 第三步）
  // 调起，dev（vite dev）与 preview 从不经过这里；显式声明非生产时走不到本分支。
  return true
}

/** id 只放行字母数字与 -_（GA4/Clarity 现值均如此）：配置出现意外字符时宁可跳过该标签，不写入 HTML */
function safeTagId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value) ? value : ''
}

/** GA4 + Clarity 的 <head> 注入块；引导语义与 AnalyticsTags 一致，GTM/Plausible/Cloudflare 不在此注入 */
function buildAnalyticsHeadTags(tags) {
  const lines = []
  if (tags.ga4) {
    lines.push(
      '    <!-- GA4 gtag.js · ' + tags.ga4 + '（真源 src/lib/site-config.json） -->',
      "    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','" + tags.ga4 + "');</script>",
      '    <script async src="https://www.googletagmanager.com/gtag/js?id=' + tags.ga4 + '"></script>',
    )
  }
  if (tags.clarity) {
    lines.push(
      '    <!-- Microsoft Clarity · ' + tags.clarity + '（真源 src/lib/site-config.json） -->',
      "    <script>window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments)};</script>",
      '    <script async src="https://www.clarity.ms/tag/' + tags.clarity + '"></script>',
    )
  }
  if (lines.length === 0) return ''
  return (
    '    <!-- Analytics · 构建期预注入（仅生产）：GA4/Clarity 初始 HTML 直出；运行时 AnalyticsTags 的防重复守卫会跳过已有标签 -->\n' +
    lines.join('\n') +
    '\n'
  )
}

if (resolvePrerenderProductionBuild()) {
  try {
    let rawTags = {}
    try {
      const siteConfig = JSON.parse(await readFile(join(web, 'src/lib/site-config.json'), 'utf8'))
      rawTags = siteConfig?.analyticsTags ?? {}
    } catch {
      // 与 AnalyticsTags 同口径：设置不可用（缺键/解析失败）时仅 GA4/Clarity 走生产回退 id
      console.warn('[prerender] analyticsTags 设置不可用 → GA4/Clarity 使用生产回退 id')
    }
    const tags = {
      ga4: safeTagId(rawTags.ga4 ?? 'G-231ETDLFQK'),
      clarity: safeTagId(rawTags.clarity ?? 'zm55qsc1et'),
    }
    const analyticsHead = buildAnalyticsHeadTags(tags)
    if (analyticsHead && template.includes('<title>')) {
      template = template.replace('<title>', () => analyticsHead + '<title>')
      console.log(
        '[prerender] analytics head tags injected (production): GA4 ' + (tags.ga4 || '-') + ' · Clarity ' + (tags.clarity || '-'),
      )
    }
  } catch (err) {
    console.warn('[prerender] analytics head tags 注入失败，页面照常产出（不阻断）:', String(err?.message ?? err))
  }
} else {
  console.log('[prerender] 非生产构建 → 跳过 GA4/Clarity 初始 HTML 标签注入（维持现状）')
}

// ---- 空 SPA 壳单独落盘（dist/spa-shell.html） ----
// R17.1 的 Worker（src/seo/pages.ts）对私有页 / 未匹配路径回 SPA 壳：取的是这个文件，
// 不是 index.html（预渲染后 index.html 已是首页正文——若继续取它，/account/ 与 404 页会先闪出首页内容）。
await writeFile(join(dist, 'spa-shell.html'), template)

// ---- SPA 壳模板 ----
const TITLE_RE = /<title>[\s\S]*?<\/title>/
const DESC_RE = /<meta\s+name="description"\s+content="[^"]*"\s*\/>/
const CANON_RE = /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/
for (const [name, re] of [['<title>', TITLE_RE], ['description meta', DESC_RE], ['canonical link', CANON_RE], ['#root', ROOT_RE]]) {
  const n = (template.match(new RegExp(re.source, 'g')) ?? []).length
  if (n !== 1) {
    console.error(`[prerender] index.html 模板里 ${name} 出现 ${n} 次（应为 1）——模板变更后请同步本脚本`)
    process.exit(1)
  }
}

/** 去 HTML 标签后的可见文本长度（粗略，仅用于阈值自检） */
function textLength(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim().length
}

const rows = []
let fail = 0
for (const route of PRERENDER) {
  const tRoute = Date.now()
  let page
  try {
    page = renderRoute(route)
  } catch (err) {
    fail++
    rows.push({ route, ok: false, note: String(err.message ?? err) })
    continue
  }
  const main = page.html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? ''
  const text = textLength(main)
  const kind = route.startsWith('/study/') ? 'study' : route.startsWith('/legal/') ? 'legal' : 'tool'
  const min = kind === 'study' ? 800 : 200
  const h1 = (main.match(/<h1\b/g) ?? []).length
  const ok = h1 === 1 && text >= min
  if (!ok) fail++
  rows.push({ route, ok, kind, h1, text, ms: Date.now() - tRoute })

  const headTags = renderHeadTags(page.seo)
  // 顺序要紧：先摘掉壳模板自带的 description/canonical，再替换 <title> 为整组 head；
  // 反过来会把刚注入的那条当「模板残留」删掉（R17.3 自测踩过：每页 canonical 都成了首页）。
  const out = template
    .replace(DESC_RE, () => '')
    .replace(CANON_RE, () => '')
    .replace(TITLE_RE, () => headTags)
    .replace(ROOT_RE, () => `<div id="root">${page.html}</div>`)
  const descOut = out.match(DESC_RE)?.[0]
  const canonOut = out.match(CANON_RE)?.[0]
  // 与 seo.ts escapeHtmlAttr 同序（& 先转，再转 < > " '）
  const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  if (descOut !== `<meta name="description" content="${esc(page.seo.description)}" />`) throw new Error(`description mismatch after inject: ${route}`)
  if (canonOut !== `<link rel="canonical" href="${esc(page.seo.canonical)}" />`) throw new Error(`canonical mismatch after inject: ${route}`)
  if ((out.match(/<title>/g) ?? []).length !== 1) throw new Error(`title count != 1: ${route}`)
  const file = route === '/' ? 'index.html' : route.replace(/^\//, '') + 'index.html'
  await mkdir(dirname(join(dist, file)), { recursive: true })
  await writeFile(join(dist, file), out)
}

// ---- 结果表 ----
const pad = (s, n) => String(s).padEnd(n)
console.log(
  `\n[prerender] ${PRERENDER.length}/${ROUTES.length} routes (${skipped.length} redirect skipped) · SSR bundle ${tSsr - t0}ms · render+write ${Date.now() - tSsr}ms · total ${Date.now() - t0}ms`,
)
console.log(`${pad('route', 52)} ${'res'.padEnd(4)} ${pad('kind', 6)} ${'h1'.padStart(2)} ${'chars'.padStart(6)} ${'min'.padStart(5)}  ms`)
for (const r of rows) {
  if (!r.ok && r.note) {
    console.log(`${pad(r.route, 52)} FAIL ${r.note}`)
    continue
  }
  console.log(`${pad(r.route, 52)} ${r.ok ? 'ok  ' : 'FAIL'} ${pad(r.kind, 6)} ${String(r.h1).padStart(2)} ${String(r.text).padStart(6)} ${String(r.kind === 'study' ? 800 : 200).padStart(5)}  ${r.ms}`)
}
if (fail > 0) {
  console.error(`[prerender] FAILED: ${fail}/${PRERENDER.length} routes`)
  process.exit(1)
}
console.log(`[prerender] all ${PRERENDER.length} routes ok → dist/<route>/index.html (+ dist/index.html for /)`)
