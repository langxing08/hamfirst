import { Fragment, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { PRIMARY_NAV, type NavEntry, type NavItem } from './nav'
import { SignInModal } from './SignInModal'
import { probeGoogleStart, signOut, SIGNIN_URL } from '../../lib/session'
import { useSession } from '../../lib/useSession'

/**
 * 顶部导航 · 全站唯一实现（R8.2 起；R8.13 依 R8.12 墨影 IA 表重构）
 * 桌面（≥900px）= logo + 一级 5 项（Tools/Learn hover+click 下拉）+
 *   右 Sign in（R13.2 起页头无常驻 CTA：老板 11-15 终裁「砍」，
 *   转化由场景化 CTA 承担——首页 Hero/工具页内文/内容页/配额墙）；
 * 手机 = logo + Sign in + 汉堡（v8i：登录不收进抽屉）；
 *   抽屉 78% 右滑 + 手风琴分组（R13.2 起抽屉底部 CTA 同步移除）。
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
                      <Fragment key={c.href}>
                        {c.group ? (
                          <span className="nav-drop__group" role="presentation">
                            {c.group}
                          </span>
                        ) : null}
                        <a href={c.href} role="menuitem">
                          {c.label}
                        </a>
                      </Fragment>
                    ))}
                  </span>
                )}
              </span>
            ),
          )}
        </nav>

        <div className="site-header__acct">
          <SignInButton />
          {/* R13.2：页头常驻 CTA 移除（与导航第一项同目的地，冗余）；右上角终态仅 Sign in / Account */}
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

/** 手机抽屉（R8.13：手风琴分组；R11.3 登录区加退出；R13.2 底部 CTA 移除） */
function NavDrawer({ onClose, pathname }: { onClose: () => void; pathname: string }) {
  const [expanded, setExpanded] = useState<string | null>('Tools') // 首组默认展开（图示态）
  const session = useSession()
  const [busyOut, setBusyOut] = useState(false)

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
                      <Fragment key={c.href}>
                        {c.group ? (
                          <span className="acc-subs__group" role="presentation">
                            {c.group}
                          </span>
                        ) : null}
                        <a href={c.href}>{c.label}</a>
                      </Fragment>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
          {session.kind === 'user' && (
            <>
              <div className="acc-divider" />
              <a className="acc-row" href="/account/">
                Account settings
              </a>
              <button
                type="button"
                className="acc-row acc-row--danger"
                disabled={busyOut}
                onClick={() => {
                  if (busyOut) return
                  setBusyOut(true)
                  void doSignOut().then((ok) => !ok && setBusyOut(false))
                }}
              >
                {busyOut ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  )
}

/**
 * 会话钩子已提为共享（R13.1）：src/lib/useSession.ts —— SignInButton/
 * 抽屉登录区/Hero 同页多消费者共享同一次 /api/auth/session 请求（模块级 promise 缓存）。
 * R13.2：页头/抽屉 CTA 移除后，钩子仍服务 Sign in/Account 态与 Hero 大 CTA。
 */

/** 退出登录：POST /api/auth/logout 清服务端会话 → 整页回首页（游客态重挂载） */
async function doSignOut(): Promise<boolean> {
  const ok = await signOut()
  if (ok) window.location.href = '/'
  return ok
}

/** 桌面断点（与 CSS 900px 一致）：下拉仅桌面展开，移动端 Account 直达 /account/ */
const isDesktop = () => window.matchMedia('(min-width: 900px)').matches

/**
 * Sign in · 全站唯一登录入口（登录/注册合一，站内不出现独立注册流程字样）。
 * R11.3 登录直连：点击先静探 /api/auth/google/start——302 即顶级导航去 Google 授权页，
 *   正常路径永远不出现中间卡；探测失败/非 302 才弹 SignInModal（降级卡，「登录暂不可用」口径）。
 * R8.13b：入口文案仅 “Sign in”；Google 品牌留在授权页。
 * 已登录（hf_sess 有效）：入口显 Account——桌面 hover/click 展轻量下拉
 *   （Account settings / Sign out），移动端直达 /account/（退出入口在抽屉登录区）。
 */
export function SignInButton() {
  const session = useSession()
  const [going, setGoing] = useState(false)
  const [degraded, setDegraded] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [busyOut, setBusyOut] = useState(false)
  const menuRef = useRef<HTMLSpanElement>(null)

  // Esc 关下拉（焦点还给触发钮）+ 点击下拉外收起（与主导航同约定）
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenuOpen(false)
      menuRef.current?.querySelector<HTMLAnchorElement>('[data-account]')?.focus()
    }
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [menuOpen])

  async function onSignIn() {
    if (going) return
    setGoing(true)
    const r = await probeGoogleStart()
    if (r === 'redirect') {
      window.location.href = SIGNIN_URL
      return
    }
    setGoing(false)
    setDegraded(true)
  }

  if (session.kind === 'user') {
    return (
      <span className={'nav-item acct-menu' + (menuOpen ? ' is-open' : '')} ref={menuRef}>
        <a
          className="btn btn--signin"
          data-account=""
          href="/account/"
          aria-expanded={menuOpen}
          aria-haspopup="true"
          onClick={(e) => {
            if (!isDesktop()) return // 移动端保持链接直达
            e.preventDefault()
            setMenuOpen(menuOpen ? false : true)
          }}
          onMouseEnter={() => isDesktop() && setMenuOpen(true)}
        >
          Account <Chevron open={menuOpen} />
        </a>
        {menuOpen && (
          <span className="nav-drop" role="menu">
            <a href="/account/" role="menuitem">
              Account settings
            </a>
            <button
              type="button"
              role="menuitem"
              className="nav-drop__danger"
              onClick={() => {
                if (busyOut) return
                setBusyOut(true)
                void doSignOut().then((ok) => !ok && setBusyOut(false))
              }}
              disabled={busyOut}
            >
              {busyOut ? 'Signing out…' : 'Sign out'}
            </button>
          </span>
        )}
      </span>
    )
  }

  return (
    <>
      <button type="button" className="btn btn--signin" data-signin="" onClick={onSignIn} disabled={going}>
        {going ? 'Sign in…' : 'Sign in'}
      </button>
      {degraded && <SignInModal onClose={() => setDegraded(false)} initialPhase="degraded" />}
    </>
  )
}
