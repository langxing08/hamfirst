/**
 * /legal/faq/ — 冻结文案：moying-logbook-trust-design-package-v1.md §2（tr7/tr8）逐字
 * （三问三答=mozhang-pricing-copy-v3 §6.10 逐字回收）。
 * H1 终裁口径（decisions.md 2026-10-29 R5.18 修复批 + 老板终批）：Frequently Asked Questions
 * （设计包原稿 "Questions, answered" 已被该终裁覆盖）。
 */
import { DocPage } from '../../components/legal/Doc'
import { JsonLd } from '../../components/JsonLd'
import { useSEO, faqJsonLd } from '../../seo'

/** 页面 FAQ 单源数据：页面渲染与 FAQPage 结构化数据共用（R9.3，不手抄两份文案） */
export const FAQ_GROUPS: { label: string; items: { q: string; a: string }[] }[] = [
  {
    label: 'SUBSCRIPTIONS',
    items: [
      {
        q: 'Can I cancel anytime?',
        a: 'Yes. Cancel from your account settings. Your account turns read-only, and exports stay open for the full 90 days.',
      },
      {
        q: 'How does the refund work?',
        a: 'Any new subscription, refunded within 7 days — we deduct only the payment processing fee.',
      },
      {
        q: 'I paid for a year of Basic and want Pro midway — how is that prorated?',
        a: "We credit the unused part of your current plan toward Pro — you're never billed twice.",
      },
    ],
  },
  {
    label: 'YOUR DATA',
    items: [
      {
        q: 'Who owns my log?',
        a: 'You do. Every entry exports as standard ADIF — a format every logging program reads.',
      },
      {
        q: 'What happens to my log if I cancel?',
        a: 'Nothing is deleted on the spot. Your account turns read-only and exports stay open for 90 days.',
      },
      {
        q: 'What is the local logbook?',
        a: 'A minimal logbook stored in your browser — no account needed. It holds your contacts on this device; cloud backup, sync and stats arrive with the full logbook.',
      },
    ],
  },
  {
    label: 'THE QUESTION POOLS',
    items: [
      {
        q: 'Where do the exam questions come from?',
        a: 'The question pools are published by the NCVEC as public domain. The explanations are written by HamFirst.',
      },
    ],
  },
]

export function FaqPage() {
  useSEO('/legal/faq/')
  return (
    <DocPage kicker="FAQ" title="Frequently Asked Questions">
      {/* FAQPage 结构化数据：问题对取自本页单源 FAQ_GROUPS（前 8 条） */}
      <JsonLd id="faq" data={faqJsonLd(FAQ_GROUPS)} />
      {FAQ_GROUPS.map((g) => (
        <section key={g.label} className="faq-group">
          <p className="doc-sec__label mono">{g.label}</p>
          {g.items.map((it) => (
            <div key={it.q} className="faq-item">
              <p className="faq-q">{it.q}</p>
              <p className="faq-a">{it.a}</p>
            </div>
          ))}
        </section>
      ))}
      {/* R17.2 正文内链入口（不改动上方冻结 Q&A 文案）：
          pricing FAQ → 取证费用 / 考试当天两篇长文（moyin-seo-geo-audit-v2 P0-4） */}
      <p className="study-next">
        Getting licensed? See{' '}
        <a className="study-next__link" href="/study/ham-radio-license-cost/">
          what a ham radio license costs
        </a>{' '}
        and{' '}
        <a className="study-next__link" href="/study/ham-radio-exam-day/">
          what to expect on exam day
        </a>
        .
      </p>
    </DocPage>
  )
}
