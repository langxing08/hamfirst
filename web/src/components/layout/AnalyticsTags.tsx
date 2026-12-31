import { useEffect } from 'react'
// 设置文件装入方式：web/tsconfig.json（锁定配置，不在本卡范围）未开 resolveJsonModule，
// 而 *.json 的环境声明只能放 .d.ts —— .tsx 模块文件里 declare module 通配符会被当作
// 非法模块增补（上一版在此报 TS2664，tsc --noEmit 即挂）。故改按 Vite 的 ?raw 后缀导入：
// 构建期内联为字符串（类型由 vite/client 的 *?raw 声明提供），运行时 JSON.parse——
// id 首选真源仍是 web/src/lib/site-config.json，不为 id 读环境变量；GA4/Clarity 另带
// 生产回退 id（本 Change「统计装到正式站：ga4、clarity」）：仅当 analyticsTags 设置
// 不可用（缺键/解析失败）时兜底装载，设置可用时绝不使用。
import siteConfigRaw from '../../lib/site-config.json?raw'

/** 设置文件形状（本地类型，随 JSON 真源同步维护） */
interface SiteConfigTags {
  ga4?: string
  clarity?: string
  cloudflare?: string
  gtm?: string
  plausible?: { src?: string; domain?: string }
}

/**
 * AnalyticsTags · 站点测量标签装载器（2026-12 增长线，契约 step 1）
 * ------------------------------------------------------------
 * 职责唯一：把站点自己的设置文件（web/src/lib/site-config.json 的 analyticsTags）
 * 在生产构建时按 vendor 逐个装载进 document.head；组件恒渲染 null，UI 零变化。
 * 纪律：
 *   1. 仅生产构建装载（等效 NEXT_PUBLIC_BUILD_ENV=production），预览/开发绝不注入；
 *   2. 所有测量 id 与 Plausible src 首选读自设置文件，不为 id 读环境变量
 *      （Shipsite 保持 analyticsTags 最新，后续换 id 无需改代码）；例外仅 GA4/Clarity
 *      的生产回退 id：analyticsTags 设置不可用（缺键/解析失败）时兜底装载；
 *   3. vendor 引导（gtag / clarity 队列 / gtm.start）用普通代码写，绝不拼 script 文本；
 *   4. 每个 key 仅在其存在时装载；本文件出现的地址仅为各 vendor 官方端点；
 *   5. 防重复注入（本 Change「统计装到正式站」）：生产构建的初始 HTML 已由
 *      web/scripts/prerender.mjs 预写入 GA4/Clarity 标签，装载前先查 head——
 *      已有对应标签/ID 则整段跳过该 vendor，客户端绝不二次装载（双载会双计）。
 * Layout 随路由切换重挂载，用 window 标记保证一次页面加载只装载一次；
 * 装载全程静默容错，任何异常不得影响 UI。
 */

type GtagFn = (...args: unknown[]) => void
type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] }
type AnalyticsWindow = {
  dataLayer?: unknown[]
  gtag?: GtagFn
  clarity?: ClarityFn
  __hfAnalyticsTagsLoaded?: boolean
}

type EnvBag = Record<string, string | boolean | undefined>

/** 生产构建判定：显式构建环境变量优先（等效 NEXT_PUBLIC_BUILD_ENV=production），缺位回退 Vite 生产构建标志 */
function resolveProductionBuild(env: EnvBag | undefined): boolean {
  const declared = env?.NEXT_PUBLIC_BUILD_ENV ?? env?.VITE_BUILD_ENV
  if (typeof declared === 'string' && declared !== '') {
    return declared === 'production'
  }
  return env?.PROD === true && env?.MODE !== 'preview'
}

const PRODUCTION_BUILD = resolveProductionBuild((import.meta.env ?? {}) as EnvBag)

export function AnalyticsTags() {
  useEffect(() => {
    if (!PRODUCTION_BUILD) return // 预览/开发构建：绝不注入任何 analytics script
    try {
      const w = window as unknown as AnalyticsWindow
      if (w.__hfAnalyticsTagsLoaded) return // SPA 路由重挂 Layout：一次页面加载只装载一次
      w.__hfAnalyticsTagsLoaded = true

      // 设置解析容错：解析失败视同 analyticsTags 不可用，不致中断整段装载；
      // 此时 GA4/Clarity 走生产回退 id（本段仅生产构建可达），GTM/Cloudflare/Plausible
      // 不做兜底、维持既有纪律。
      let config: { analyticsTags?: SiteConfigTags }
      try {
        config = JSON.parse(siteConfigRaw) as { analyticsTags?: SiteConfigTags }
      } catch {
        config = {}
      }
      // GA4/Clarity 生产回退 id：设置对应键缺失时兜底（?? 保留显式空串=刻意停用），
      // 设置可用时以设置为准，其余 id 一律仍读设置。
      const tags: SiteConfigTags = {
        ...config.analyticsTags,
        ga4: config.analyticsTags?.ga4 ?? 'G-231ETDLFQK',
        clarity: config.analyticsTags?.clarity ?? 'zm55qsc1et',
      }
      const head = document.head

      const appendScript = (src: string, attrs: Record<string, string> = {}): void => {
        const el = document.createElement('script')
        el.src = src
        el.async = true
        for (const key of Object.keys(attrs)) el.setAttribute(key, attrs[key])
        head.appendChild(el)
      }

      // 防重复注入守卫（本 Change「统计装到正式站」）：生产构建的初始 HTML 已由
      // web/scripts/prerender.mjs 把 GA4/Clarity 直接写进 <head>（真源同一份
      // site-config.json）。head 里已查得到对应标签地址或 id 就整段跳过该 vendor，
      // 客户端绝不二次装载（双载会双计会话/事件）。选择器异常按「不存在」处理，
      // 走原装载路径，不致漏装。跳过时 window.gtag / window.clarity 队列已由
      // 初始 HTML 的内联引导备好，trackToolEvent 双通道不受影响。
      const headHasTag = (needle: string): boolean => {
        try {
          return head.querySelector(`script[src*="${needle}"]`) !== null
        } catch {
          return false
        }
      }
      const ga4AlreadyInHead =
        tags.ga4 !== '' &&
        (headHasTag(`googletagmanager.com/gtag/js?id=${tags.ga4}`) || headHasTag('googletagmanager.com/gtag/js'))
      const clarityAlreadyInHead =
        tags.clarity !== '' &&
        (headHasTag(`clarity.ms/tag/${tags.clarity}`) || headHasTag('clarity.ms/tag/'))

      // GA4 —— gtag.js：引导用普通代码，id 取自配置；head 已有（预渲染已写入）则跳过
      if (tags.ga4 && !ga4AlreadyInHead) {
        w.dataLayer = w.dataLayer || []
        w.gtag = function () {
          ;(w.dataLayer as unknown[]).push(arguments)
        }
        w.gtag('js', new Date())
        w.gtag('config', tags.ga4)
        appendScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`)
      }

      // Clarity —— 队列引导 + 标签脚本，id 取自配置；head 已有（预渲染已写入）则跳过
      if (tags.clarity && !clarityAlreadyInHead) {
        w.clarity =
          w.clarity ||
          function () {
            const fn = w.clarity as ClarityFn
            fn.q = fn.q || []
            fn.q.push(arguments)
          }
        appendScript(`https://www.clarity.ms/tag/${tags.clarity}`)
      }

      // Google Tag Manager —— gtm.start 事件 + 容器脚本，id 取自配置
      if (tags.gtm) {
        w.dataLayer = w.dataLayer || []
        w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
        appendScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`)
      }

      // Cloudflare Web Analytics —— beacon + token 属性，token 取自配置
      if (tags.cloudflare) {
        appendScript('https://static.cloudflareinsights.com/beacon.min.js', {
          'data-cf-beacon': JSON.stringify({ token: tags.cloudflare }),
        })
      }

      // Plausible —— src 与 data-domain 全部读自配置
      if (tags.plausible?.src) {
        const el = document.createElement('script')
        el.src = tags.plausible.src
        el.defer = true
        if (tags.plausible.domain) el.setAttribute('data-domain', tags.plausible.domain)
        head.appendChild(el)
      }
    } catch {
      /* 容错纪律：装载失败绝不影响 UI */
    }
  }, [])

  return null
}
