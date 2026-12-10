import type { ReactNode } from 'react'
import { SiteHeader } from './SiteHeader'
import { SiteFooter } from './SiteFooter'
import { AnalyticsTags } from './AnalyticsTags'

/**
 * Layout · 全站唯一页头/页脚载体。
 * 任何页面禁止自写页头页脚（R8 派工简报硬性纪律①）。
 */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* 测量标签装载器：渲染 null，仅生产构建注入 analytics（契约 step 1），UI 零变化 */}
      <AnalyticsTags />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="wrap" style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column' }}>
        {children}
      </main>
      <SiteFooter />
    </>
  )
}
