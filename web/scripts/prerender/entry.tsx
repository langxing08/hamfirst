import { renderToString } from 'react-dom/server'
import { matchRoutes, useRoutes } from 'react-router-dom'
import { StaticRouter } from 'react-router-dom/server'
import { routes } from '../../src/routes'
import { SEO_ROUTES, resolveSeo, type ResolvedSeo, type SeoOverrides } from '../../src/seo'
import { examSeoOverrides } from '../../src/lib/examSeo'
import { EXAM_LEVELS, type ExamLevel } from '../../src/data/exams'
import { PLAN_CARDS, ANNUAL_MONTHLY_DISPLAY, type Tier } from '../../data/pricing'

/**
 * R17.3 构建期预渲染入口（仅构建时在 Node 执行，不进客户端 bundle，不引入运行时 SSR）。
 * - 路由表 routes 与 SPA 共用同一份（src/routes.tsx）
 * - head 数据走 resolveSeo（与 useSEO 同源）；动态考试页的覆盖项走 lib/examSeo 单源
 * - StaticRouter + useRoutes：v6 data router（createBrowserRouter）依赖 DOM history，无法在 Node 出 HTML
 */
export { renderHeadTags } from '../../src/seo'

/** RouteObject[] 经 useRoutes 挂载（与 createBrowserRouter 同一张表） */
function Matched() {
  return useRoutes(routes)
}

/**
 * strat-2026-12-27-712914b0：technician 练习页「ham radio license practice test」词簇内链区块。
 * 仅 /practice-exam/technician/ 注入（general/extra 不动）；三个目标页均为已上线内容页
 * （src/routes.tsx：/study/ham-radio-license-test/、/study/how-to-get-a-ham-radio-license/、
 * /study/technician-vs-general-license/）。样式沿用页内既有 exam-guide-line，
 * 插入点=章节网格 #chapters 之前，不遮蔽既有正文与 CTA。
 */
const TECHNICIAN_CLUSTER_LINKS =
  '<p class="exam-guide-line">New to licensing? Read <a href="/study/ham-radio-license-test/">how the ham radio license practice test works</a> and <a href="/study/how-to-get-a-ham-radio-license/">how to get a ham radio license</a> from scratch.</p>' +
  '<p class="exam-guide-line">Comparing levels? The <a href="/study/technician-vs-general-license/">technician vs. General practice test comparison</a> covers both exams.</p>'

export function renderRoute(path: string): { html: string; seo: ResolvedSeo } {
  const matched = matchRoutes(routes, path)
  const last = matched?.[matched.length - 1]
  if (!last || last.route.path === '*') {
    throw new Error(`[prerender] ${path} did not resolve to a concrete route (would render 404)`)
  }

  let routeKey = path
  let overrides: SeoOverrides | undefined
  const exam = path.match(/^\/practice-exam\/([a-z]+)\/$/)
  if (exam) {
    const level = exam[1] as ExamLevel
    if (!EXAM_LEVELS.includes(level)) throw new Error(`[prerender] unknown exam level ${level}`)
    routeKey = '/practice-exam/:level/'
    overrides = examSeoOverrides(level)
  }
  if (!SEO_ROUTES[routeKey]) throw new Error(`[prerender] no SEO meta for ${path} (routeKey ${routeKey})`)

  const seo = resolveSeo(routeKey, overrides)
  let html = renderToString(
    <StaticRouter location={path}>
      <Matched />
    </StaticRouter>,
  )
  if (html.length < 500) throw new Error(`[prerender] ${path} rendered suspiciously little markup (${html.length})`)

  // strat-2026-12-27-712914b0：technician 页注入 practice-test 词簇内链（插在章节网格前）；
  // 找不到插入点直接报错，绝不静默产出缺内链的 HTML。
  if (path === '/practice-exam/technician/') {
    const injectionPoint = '<div id="chapters"'
    if (!html.includes(injectionPoint)) {
      throw new Error('[prerender] technician cluster-link injection point (<div id="chapters">) missing')
    }
    html = html.replace(injectionPoint, TECHNICIAN_CLUSTER_LINKS + injectionPoint)
  }

  // 收款接线 live_pricing_unconfirmed 卡点：/pricing 预渲染 HTML 必须携带 Offer JSON-LD，
  // 且 BASIC/PRO 的结构化 price 与页面三价（折算月价/月付/年实收）分文不差
  // （数字与 data/pricing.ts 常量同源切片，不在此手抄），FREE 档不得出 Offer。
  // 缺任一值直接报错，绝不静默产出平台核不出定价的 HTML。
  if (path === '/pricing/') {
    const ld = html.match(/<script type="application\/ld\+json" data-seo="pricing-offers">([\s\S]*?)<\/script>/)
    if (!ld) throw new Error('[prerender] /pricing Offer JSON-LD (data-seo="pricing-offers") missing')
    const offers =
      (JSON.parse(ld[1]) as {
        itemListElement?: { name?: string; price?: string; priceSpecification?: { price?: string }[] }[]
      }).itemListElement ?? []
    if (offers.length !== 2) {
      throw new Error('[prerender] /pricing Offer JSON-LD must carry exactly the BASIC and PRO offers (no FREE)')
    }
    for (const tier of ['basic', 'pro'] as const) {
      const card = PLAN_CARDS.find((p) => p.key === tier)!
      const annual = ANNUAL_MONTHLY_DISPLAY[tier]
      const wanted = [annual.value, card.prices.monthly.value, card.prices.yearly.value].map((v) => v.slice(1))
      const offer = offers.find((o) => o.name === card.name)
      const got = [...(offer?.priceSpecification ?? []).map((s) => s.price ?? ''), offer?.price ?? '']
      for (const price of wanted) {
        if (!got.includes(price)) {
          throw new Error(`[prerender] /pricing ${card.name} Offer JSON-LD missing structured price ${price} USD`)
        }
      }
    }
  }

  return { html, seo }
}
