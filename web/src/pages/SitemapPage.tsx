import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { SectionHead } from '../components/ui/Tools'
import { SITEMAP_GROUPS } from '../data/sitemap'
import { useSEO } from '../seo'

/**
 * /sitemap/ —— HTML 目录页（R17.2 恢复；R12.4 路由表重生成时被挤掉）。
 * 面向用户的「全部公开页」目录：按 Practice / Tools / Learn / Legal 分组列出。
 * SEO：可索引（不加 noindex —— 目录页需要被爬到才能把链接权重传给各页；
 *      Google 对此类页权重天然低，入口只放页脚 + 404 页，不进主导航）。
 *      canonical=自身路径，不带面包屑（它不在任何层级里）。
 * URL 全集以 data/sitemap.ts 为单源；check-links 对照 /sitemap.xml 清单防漏。
 */
export function SitemapPage() {
  useSEO('/sitemap/')
  const total = SITEMAP_GROUPS.reduce((n, g) => n + g.items.length, 0)
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">SITE MAP</p>
          <h1 className="tool-h1">Every page on HamFirst</h1>
          <p className="tool-sub">
            All {total} public pages, grouped the way the site is — practice exams, operator tools, study guides and
            the legal pages.
          </p>
        </header>
        {SITEMAP_GROUPS.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <SectionHead title={g.title.toUpperCase()} />
            <ul className="sitemap-list">
              {g.items.map((it) => (
                <li key={it.href}>
                  <Link to={it.href}>{it.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="hub-bottom-bar">
          <p>
            Missing a page you expected?{' '}
            <Link to="/legal/contact/" className="study-next__link">
              Tell us
            </Link>{' '}
            and we will point you to it.
          </p>
          <Link to="/" className="btn btn--outline btn--sm">
            Back to the homepage →
          </Link>
        </div>
      </div>
    </Layout>
  )
}
