/**
 * 信任簇共享文档组件（/legal/* 六页）。
 * 结构冻结自 moying-logbook-trust-design-package-v1.md §2：
 * kicker（mono）+ H1 + 分节（mono 小标+hairline）；文档列 760px；
 * 本簇零新色零新组件族（仅 tokens 变量 + docs.css）。
 */
import type { ReactNode } from 'react'
import { Layout } from '../layout/Layout'

export function DocPage({ kicker, title, sub, children }: {
  kicker: string
  title: string
  sub?: string
  children: ReactNode
}) {
  return (
    <Layout>
      <div className="page--doc">
        <header className="doc-hero">
          <p className="eyebrow-tag mono">{kicker}</p>
          <h1 className="doc-h1">{title}</h1>
          {sub ? <p className="doc-sub">{sub}</p> : null}
        </header>
        {children}
      </div>
    </Layout>
  )
}

/** 分节：mono 小标 + hairline（可选正文小标题；id 供页内「见第 n 节」锚点跳转） */
export function DocSection({ label, heading, id, children }: {
  label: string
  heading?: string
  id?: string
  children: ReactNode
}) {
  return (
    <section className="doc-sec" id={id}>
      <p className="doc-sec__label mono">{label}</p>
      {heading ? <h2>{heading}</h2> : null}
      {children}
    </section>
  )
}
