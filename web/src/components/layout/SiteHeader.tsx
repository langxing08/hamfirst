import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { NAV_GROUPS } from './nav'

/**
 * 顶部导航 · 全站唯一实现（R8.2）
 * 桌面=单行三分组（mono 组标签 + 菜单项链接）；
 * 手机=字标 + Sign in with Google + 汉堡（v8i 裁决：登录与汉堡并列顶栏，
 * 登录不收进抽屉）；抽屉=右 78% 宽白底 + 55% 遮罩。
 * 当前页高亮（日志工作台设计包 §0 起全站生效）：wash 底+主色字+1px 主色描边。
 */
function useCurrentHref(): string {
  const { pathname } = useLocation()
  return pathname
}

function isCurrent(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const pathname = useCurrentHref()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="site-header">
      <div className="wrap site-header__inner">
        <a className="brand" href="/" aria-label="HamFirst home">
          <span className="brand__mark" aria-hidden="true" />
          <span className="brand__word">HAMFIRST</span>
        </a>

        {/* 桌面三分组导航 */}
        <nav className="site-nav" aria-label="Primary">
          {NAV_GROUPS.map((g) => (
            <div className="nav-group" key={g.cat}>
              <span className="nav-group__cat">{g.cat}</span>
              <span className="nav-group__items">
                {g.items.map((it, i) => (
                  <span key={it.href}>
                    {i > 0 && <span className="sep">, </span>}
                    <a href={it.href} className={isCurrent(pathname, it.href) ? 'is-current' : ''}>
                      {it.label}
                    </a>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </nav>

        <div className="site-header__acct">
          <SignInButton />
          <button
            type="button"
            className="hamburger"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <line x1="4" x2="20" y1="6" y2="6" />
              <line x1="4" x2="20" y1="12" y2="12" />
              <line x1="4" x2="20" y1="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {open && <NavDrawer onClose={() => setOpen(false)} />}
    </header>
  )
}

/** 手机抽屉（v8i：组与桌面导航逐字一致，44px 行高，组间 hairline） */
function NavDrawer({ onClose }: { onClose: () => void }) {
  return (
    <>
      <button type="button" className="drawer-backdrop" aria-label="Close menu" onClick={onClose} />
      <aside className="drawer" aria-label="Navigation menu">
        <div className="drawer__head">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true" />
            <span className="brand__word">HAMFIRST</span>
          </div>
          <button type="button" className="hamburger" aria-label="Close navigation menu" onClick={onClose}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <line x1="18" x2="6" y1="6" y2="18" />
              <line x1="6" x2="18" y1="6" y2="18" />
            </svg>
          </button>
        </div>
        <div className="drawer__body">
          {NAV_GROUPS.map((g) => (
            <div className="drawer__group nav-group" key={g.cat}>
              <span className="nav-group__cat">{g.cat}</span>
              {g.items.map((it) => (
                <a key={it.href} href={it.href}>
                  {it.label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </aside>
    </>
  )
}

/**
 * Sign in with Google · 全站唯一登录入口（登录/注册合一，站内不出现独立注册流程字样）。
 * R8.6 起接契约端点 /api/auth/google/start（302 → Google 授权页；后端 R8 阶段三接入）。
 */
export function SignInButton() {
  return (
    <a className="btn btn--signin" data-signin="" href="/api/auth/google/start">
      Sign in with Google
    </a>
  )
}
