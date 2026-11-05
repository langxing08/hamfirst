import { useLocation } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { JsonLd } from '../../components/JsonLd'
import { NotFoundPage } from '../NotFoundPage'
import { findStudyDoc, STUDY_PILLAR } from '../../content/study'
import { faqJsonLd, siteOrigin, useSEO } from '../../seo'

/**
 * /study/* 文章页（R12.4）：15 篇定稿内容经 content/study 单源渲染。
 * 页头复用 docs.css 文档版式（kicker + H1 + 副行 = frontmatter title/description）；
 * SEO 四件走 seo.ts 的 SEO_ROUTES（超长 frontmatter 有 ≤60/≤160 收口版）；
 * 结构化数据：BreadcrumbList（useSEO）+ Article + FAQPage（本页注入，数据从渲染单源派生）。
 */
export function StudyArticlePage() {
  const { pathname } = useLocation()
  const doc = findStudyDoc(pathname)

  // Hooks 规则：未命中路由先挂 404 的 SEO 再提前返回
  useSEO(doc ? doc.slug : '*')

  if (!doc) return <NotFoundPage />

  const origin = siteOrigin()
  const canonical = origin + doc.slug
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: doc.title,
    description: doc.description,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    image: origin + '/og-image.png',
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: 'HamFirst', url: origin + '/' },
  }

  return (
    <Layout>
      <div className="page--doc study-page">
        <header className="doc-hero">
          <p className="eyebrow-tag mono">
            {doc.chapter ? `TECHNICIAN STUDY GUIDE · ${doc.chapter}` : 'STUDY GUIDE'}
          </p>
          <h1 className="doc-h1">{doc.title}</h1>
          <p className="doc-sub">{doc.description}</p>
          {doc.chapter ? (
            <p className="study-jump">
              Drill this chapter:{' '}
              <a className="study-jump__link" href={'/practice-exam/technician/' + '?chapter=' + doc.chapter}>
                practice {doc.chapter} questions →
              </a>
            </p>
          ) : null}
        </header>
        <article className="study-art" dangerouslySetInnerHTML={{ __html: doc.html }} />
        <p className="study-next">
          New to licensing? Start with the{' '}
          <a className="study-next__link" href={STUDY_PILLAR}>
            getting-licensed guide
          </a>
          .
        </p>
      </div>
      <JsonLd id="study-article" data={articleLd} />
      {doc.faq.length > 0 ? (
        <JsonLd id="study-faq" data={faqJsonLd([{ items: doc.faq }])} />
      ) : null}
      {/* 面包屑 ld+json 由 useSEO 按路由 crumbs 注入（data-seo="breadcrumb"） */}
    </Layout>
  )
}
