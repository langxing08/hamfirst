import { FOOTER_GROUPS } from './nav'

/**
 * 页脚 · 全站唯一实现（hero-final-v8 老板终裁：
 * 三组且仅三组，法律链接并入 Resources 列尾，无底行、无 © 行）。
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
                <li key={it.href + it.label}>
                  {it.external ? (
                    <a href={it.href} target="_blank" rel="noopener noreferrer">
                      {it.label}
                    </a>
                  ) : (
                    <a href={it.href}>{it.label}</a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  )
}
