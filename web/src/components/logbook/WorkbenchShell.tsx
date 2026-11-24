import type { ReactNode } from 'react'
import { COMING_SOON } from '../../data/pricing'
import { TierBadge } from '../ui/Tools'

/**
 * 日志工作台共享骨架（18 屏全等，设计包 §0）：
 * 页头（kicker LOGBOOK + H1）+ 工作台导航（桌面左竖列 / 手机 chips 横滚）。
 * 页头页脚由 Layout 单源承载，本组件只做工作台内部导航。
 */

export const WB_NAV: { label: string; href: string; pro?: boolean }[] = [
  { label: 'OVERVIEW', href: '/logbook/' },
  { label: 'NEW ENTRY', href: '/logbook/new-entry/' },
  { label: 'ADIF', href: '/logbook/adif/' },
  { label: 'SYNC', href: '/logbook/sync/', pro: true },
  { label: 'STATS & MAPS', href: '/logbook/stats/', pro: true },
  { label: 'AWARDS', href: '/logbook/awards/', pro: true },
  { label: 'FIRST 30 DAYS', href: '/logbook/first-30-days/' },
]

export function WorkbenchShell({
  title,
  current,
  preview = false,
  children,
}: {
  title: string
  /** 当前工作台路由（与 WB_NAV.href 精确匹配） */
  current: string
  /**
   * true=本页内容为示例数据（云日志未上线前的占位），页顶常驻「SAMPLE PREVIEW」标注。
   * R17.6：此前 Sync/Stats/Awards 三页 mock 数字无任何标注，对持证用户等于假数据。
   */
  preview?: boolean
  children: ReactNode
}) {
  return (
    <div className="page page--tool page--logbook">
      <header className="tool-hero">
        <p className="eyebrow-tag mono">LOGBOOK</p>
        <h1 className="tool-h1">{title}</h1>
      </header>

      <div className="wb">
        {/* 桌面=左竖列七项 mono；手机隐藏（改 chips 行） */}
        <nav className="wb-nav" aria-label="Logbook sections">
          {WB_NAV.map((it) => (
            <a
              key={it.href}
              href={it.href}
              className={`wb-nav__item mono ${it.href === current ? 'is-current' : ''}`}
              aria-current={it.href === current ? 'page' : undefined}
            >
              <span>{it.label}</span>
              {it.pro ? <TierBadge tier="PRO" /> : null}
            </a>
          ))}
        </nav>

        {/* 手机=chips 横滚一行（同七项同徽标位） */}
        <nav className="wb-chips" aria-label="Logbook sections">
          {WB_NAV.map((it) => (
            <a
              key={it.href}
              href={it.href}
              className={`wb-chips__chip mono ${it.href === current ? 'is-current' : ''}`}
              aria-current={it.href === current ? 'page' : undefined}
            >
              <span>{it.label}</span>
              {it.pro ? <TierBadge tier="PRO" /> : null}
            </a>
          ))}
        </nav>

        <div className="wb-body">
          {preview ? (
            <p className="lb-preview" role="note">
              <span className="lb-preview__tag mono">SAMPLE PREVIEW</span>
              Sample data, not your log. Cloud stats, awards and sync — {COMING_SOON}.
            </p>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  )
}
