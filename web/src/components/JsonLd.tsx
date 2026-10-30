/**
 * 结构化数据挂载组件（R9.3）：在页面内渲染 <script type="application/ld+json">。
 * data 一律由页面单源数据经 seo.ts 的 faqJsonLd()/breadcrumbJsonLd() 派生，
 * 不允许手抄两份文案。
 */
export function JsonLd({ id, data }: { id: string; data: object }) {
  return (
    <script type="application/ld+json" data-seo={id} dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  )
}
