/**
 * /legal/terms/ — 冻结文案：moying-logbook-trust-design-package-v1.md §2（tr3/tr4）逐字。
 * 价目=PRD v0.4 §0-3 真源（$4.9/$49、$9.9/$99）；自动续订+7 天退款=PRD 口径；
 * 法务固定串按禁词断言白名单整句豁免（见设计包 §3）。
 */
import { DocPage, DocSection } from '../../components/legal/Doc'
import { useSEO } from '../../seo'

export function TermsPage() {
  useSEO('/legal/terms/')
  return (
    <DocPage kicker="TERMS" title="Terms of Service">
      <DocSection label="1. THE SHORT VERSION">
        <p className="doc-p">
          HamFirst gives you study tools and references. Use them, learn from them, and cancel anything you pay
          for whenever you like.
        </p>
      </DocSection>
      <DocSection label="2. YOUR ACCOUNT">
        <p className="doc-p">
          You sign in with Google. HamFirst never sees or stores your password — sign-in is handled entirely by
          Google.
        </p>
      </DocSection>
      <DocSection label="3. SUBSCRIPTIONS">
        <p className="doc-p">
          Plans: Basic $4.9/month or $49/year. Pro $9.9/month or $99/year. Annual billing saves 17%.
        </p>
        <p className="doc-p">
          Subscriptions renew automatically by default. A clearly-labeled checkbox at checkout switches to
          non-renewing. Cancel anytime. 7-day refund, processing fee applies. After cancelling, your account
          turns read-only and exports stay open for 90 days.
        </p>
      </DocSection>
      <DocSection label="4. YOUR DATA">
        <p className="doc-p">
          Your log is yours — every entry exports as standard ADIF, a format every logging program reads.
          Cancelling never locks it away: read-only, with exports open for 90 days.
        </p>
      </DocSection>
      <DocSection label="5. CHANGES">
        <p className="doc-p">
          If these terms change, the new version is posted on this page with a new date at the top.
        </p>
      </DocSection>
    </DocPage>
  )
}
