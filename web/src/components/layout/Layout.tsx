import type { ReactNode } from 'react'
import { SiteHeader } from './SiteHeader'
import { SiteFooter } from './SiteFooter'

/**
 * Layout · 全站唯一页头/页脚载体。
 * 任何页面禁止自写页头页脚（R8 派工简报硬性纪律①）。
 */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <>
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
