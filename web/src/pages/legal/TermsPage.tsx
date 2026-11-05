/**
 * /legal/terms/ — R12.3 对齐 PayPal 口径（Waffo 时期文案收口）：
 * 支付处理方=PayPal（不经手卡号）；订阅=自动续订+Account 页随时取消，取消即只读+90 天导出
 * （与 cancel 实现/PRD §10.2 红线一致；R11 起真模式 checkbox 不消费，非续订句已撤）；
 * 退款口径沿用对外文案 "processing fee applies"（不写数字）。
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
      <DocSection label="3. PAYMENTS">
        <p className="doc-p">
          Payments are processed by PayPal. We never see or store your card or bank details — payment
          information stays with PayPal.
        </p>
      </DocSection>
      <DocSection label="4. SUBSCRIPTIONS">
        <p className="doc-p">
          Plans: Basic $4.9/month or $49/year. Pro $9.9/month or $99/year. Annual billing saves 17%.
        </p>
        <p className="doc-p">
          Subscriptions renew automatically until you cancel. Cancel anytime from your account page.
          After cancelling, your account turns read-only and exports stay open for 90 days. 7-day
          refund, processing fee applies.
        </p>
      </DocSection>
      <DocSection label="5. YOUR DATA">
        <p className="doc-p">
          Your log is yours — every entry exports as standard ADIF, a format every logging program reads.
          Cancelling never locks it away: read-only, with exports open for 90 days.
        </p>
      </DocSection>
      <DocSection label="6. CHANGES">
        <p className="doc-p">
          If these terms change, the new version is posted on this page with a new date at the top.
        </p>
      </DocSection>
    </DocPage>
  )
}
