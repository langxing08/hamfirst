import { Fragment } from 'react'
import { FOOTER_GROUPS } from './nav'

/**
 * 页脚 · 全站唯一实现（hero-final-v8 老板终裁：
 * 三组且仅三组，法律链接并入 Resources 列尾，无底行、无 © 行）。
 * Waffo KYB 整改：Resources 组 Contact 行正下方固定追加 support@hamfirst.com
 * 的 mailto 链接（页脚唯一特例行，不改 nav.ts 数据源与其他行）。
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        {FOOTER_GROUPS.map((g) => (
          <div key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.items.map((it) => (
                <Fragment key={it.href + it.label}>
                  <li>
                    {it.external ? (
                      <a href={it.href} target="_blank" rel="noopener noreferrer">
                        {it.label}
                      </a>
                    ) : (
                      <a href={it.href}>{it.label}</a>
                    )}
                  </li>
                  {g.title === 'Resources' && it.label === 'Contact' && (
                    <li>
                      <a href="mailto:support@hamfirst.com">support@hamfirst.com</a>
                    </li>
                  )}
                </Fragment>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  )
}
