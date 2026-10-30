import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { PRIMARY_NAV, type NavEntry, type NavItem } from './nav'
import { SignInModal } from './SignInModal'
import { fetchSessionState, type SessionState } from '../../lib/session'

/**
 * 顶部导航 · 全站唯一实现（R8.2 起；R8.13 依 R8.12 墨影 IA 表重构）
 * 桌面（≥900px）= logo + 一级 5 项（Tools/Learn hover+click 下拉）+
 *   右 Sign in + Start free test CTA；
 * 手机 = logo + Sign in + 汉堡（v8i：登录不收进抽屉）；
 *   抽屉 78% 右滑 + 手风琴分组 + 底部 Start free test 全宽 CTA。
 * 当前页高亮（全站约定）：wash 底+主色字+1px 主色描边。
 */

function isCurrent(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  /* href 均带尾斜杠（/practice-exam/）；先归一再比，避免 '/practice-exam//' 拼接漏配 */
  const p = pathname.replace(/\/+$/, '')
  const h = href.replace(/\/+$/, '')
  return p === h || p.startsWith(`${h}/`)
}

function entryCurrent(pathname: string, e: NavEntry): boolean {
  return 'href' in e ? isCurrent(pathname, e.href) : e.children.some((c) => isCurrent(pathname, c.href))
}

/** 下拉 chevron（与站内 hamburger 同族：stroke 线性图标） */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className="chev"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

export function SiteHeader() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null) // 展开中的下拉 label
  const navRef = useRef<HTMLDivElement>(null)
  const pathname = useLocation().pathname

  // 路由变化：收起下拉与抽屉
  useEffect(() => {
    setOpenMenu(null)
    setDrawerOpen(false)
  }, [pathname])

  // Esc 关下拉 + 点击下拉外收起
  useEffect(() => {
    if (!openMenu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Esc 关闭并把焦点还给触发钮（键盘可达约定）
      const trigger = navRef.current?.querySelector<HTMLButtonElement>(
        `[data-nav-trigger="${CSS.escape(openMenu)}"]`,
      )
      setOpenMenu(null)
      trigger?.focus()
    }
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [openMenu])

  // 抽屉 Esc 关闭
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <header className="site-header">
      <div className="wrap site-header__inner">
        <a className="brand" href="/" aria-label="HamFirst home">
          {/* R8.9b 终版字标：天线图标 + HamFirst 双色（转曲线，无字体依赖） */}
          <img className="brand__logo" src="/brand/wordmark-inline-light.svg" alt="" width="109" height="30" />
        </a>

        {/* 桌面一级导航（Tools/Learn 下拉：hover 展开 + click/键盘可达） */}
        <nav className="site-nav" aria-label="Primary" ref={navRef}>
          {PRIMARY_NAV.map((e) =>
            'href' in e ? (
              <a
                key={e.href}
                href={e.href}
                className={'nav-link' + (isCurrent(pathname, e.href) ? ' is-current' : '')}
              >
                {e.label}
              </a>
            ) : (
              <span className={'nav-item' + (openMenu === e.label ? ' is-open' : '')} key={e.label}>
                <button
                  type="button"
                  data-nav-trigger={e.label}
                  className={
                    'nav-link nav-link--trigger' + (entryCurrent(pathname, e) ? ' is-current' : '')
                  }
                  aria-expanded={openMenu === e.label}
                  aria-haspopup="true"
                  onClick={() => setOpenMenu(openMenu === e.label ? null : e.label)}
                  onMouseEnter={() => setOpenMenu(e.label)}
                >
                  {e.label} <Chevron open={openMenu === e.label} />
                </button>
                {openMenu === e.label && (
                  <span className="nav-drop" role="menu">
                    {e.children.map((c: NavItem) => (
                      <a key={c.href} href={c.href} role="menuitem">
                        {c.label}
                      </a>
                    ))}
                  </span>
                )}
              </span>
            ),
          )}
        </nav>

        <div className="site-header__acct">
          <SignInButton />
          <a className="btn btn--primary btn--cta" href="/practice-exam/">
            Start free test
          </a>
          <button
            type="button"
            className="hamburger"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <line x1="4" x2="20" y1="6" y2="6" />
              <line x1="4" x2="20" y1="12" y2="12" />
              <line x1="4" x2="20" y1="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {drawerOpen && <NavDrawer onClose={() => setDrawerOpen(false)} pathname={pathname} />}
    </header>
  )
}

/** 手机抽屉（R8.13：手风琴分组 + 底部 Start free test 全宽 CTA） */
function NavDrawer({ onClose, pathname }: { onClose: () => void; pathname: string }) {
  const [expanded, setExpanded] = useState<string | null>('Tools') // 首组默认展开（图示态）

  return (
    <>
      <button type="button" className="drawer-backdrop" aria-label="Close menu" onClick={onClose} />
      <aside className="drawer" aria-label="Navigation menu">
        <div className="drawer__head">
          <a className="brand" href="/" aria-label="HamFirst home">
            <img className="brand__logo" src="/brand/wordmark-inline-light.svg" alt="" width="80" height="22" />
          </a>
          <button type="button" className="hamburger" aria-label="Close navigation menu" onClick={onClose}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <line x1="18" x2="6" y1="6" y2="18" />
              <line x1="6" x2="18" y1="6" y2="18" />
            </svg>
          </button>
        </div>
        <div className="drawer__body">
          {PRIMARY_NAV.map((e) =>
            'href' in e ? (
              <a
                key={e.href}
                href={e.href}
                className={'acc-row' + (isCurrent(pathname, e.href) ? ' is-current' : '')}
              >
                {e.label}
              </a>
            ) : (
              <div key={e.label}>
                <button
                  type="button"
                  className="acc-row acc-row--head"
                  aria-expanded={expanded === e.label}
                  onClick={() => setExpanded(expanded === e.label ? null : e.label)}
                >
                  {e.label}
                  <svg
                    className="chev"
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ transform: expanded === e.label ? 'rotate(180deg)' : 'rotate(-90deg)' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {expanded === e.label && (
                  <div className="acc-subs">
                    {e.children.map((c) => (
                      <a key={c.href} href={c.href}>
                        {c.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
          <div className="acc-divider" />
          <a className="btn btn--primary acc-cta" href="/practice-exam/">
            Start free test
          </a>
        </div>
      </aside>
    </>
  )
}

/**
 * Sign in · 全站唯一登录入口（登录/注册合一，站内不出现独立注册流程字样）。
 * R8.13c：点击弹登录引导卡（SignInModal），非直跳 API；卡内 Google 品牌按钮才发
 *   /api/auth/google/start（契约 §3：302 授权页；无凭据时前端友好降级，不渲染原始 JSON）。
 * R8.13b：入口文案仅 “Sign in”（老板 10-30 裁定）；Google 品牌留在点开后的登录卡/授权页。
 * 已登录（hf_sess 有效，/api/auth/session 返回 user）：入口显 Account → /account/。
 */
export function SignInButton() {
  const [session, setSession] = useState<SessionState>({ kind: 'guest' })
  const [open, setOpen] = useState(false)

  // 静态预览/后端未接入时 fetchSessionState 降级游客态，不抛错打断渲染
  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => {
      if (alive) setSession(s)
    })
    return () => {
      alive = false
    }
  }, [])

  if (session.kind === 'user') {
    return (
      <a className="btn btn--signin" data-account="" href="/account/">
        Account
      </a>
    )
  }

  return (
    <>
      <button type="button" className="btn btn--signin" data-signin="" onClick={() => setOpen(true)}>
        Sign in
      </button>
      {open && <SignInModal onClose={() => setOpen(false)} />}
    </>
  )
}
