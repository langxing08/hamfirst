import { renderToString } from 'react-dom/server'
import { matchRoutes, useRoutes } from 'react-router-dom'
import { StaticRouter } from 'react-router-dom/server'
import { routes } from '../../src/routes'
import { SEO_ROUTES, resolveSeo, type ResolvedSeo, type SeoOverrides } from '../../src/seo'
import { examSeoOverrides } from '../../src/lib/examSeo'
import { EXAM_LEVELS, type ExamLevel } from '../../src/data/exams'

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
  const html = renderToString(
    <StaticRouter location={path}>
      <Matched />
    </StaticRouter>,
  )
  if (html.length < 500) throw new Error(`[prerender] ${path} rendered suspiciously little markup (${html.length})`)
  return { html, seo }
}
