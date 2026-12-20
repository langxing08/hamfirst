/**
 * /legal/terms/ — R19.1 换用墨笔定稿 v2：
 *   真源 = /root/.hermes/mo/ham/mobi-ham-legal-terms-v2.md 的「## A. 页面正文」（15 节，逐字）。
 *   v2 相对 v1：§1 句尾、§7 整节（取消口径 D-2，老板 2026-11-26 终裁）、§10 第 1 段末句。
 *   pay-KYB：§11 按 Waffo 生产审核模板改为「TERM AND TERMINATION」（合同期限 + 用户终止 + 平台终止 +
 *   终止后效果与存续条款），原「SUSPENDING OR CLOSING ACCOUNTS」内容并入；小节数保持 15（tests/legal.test.ts ④ 守卫）。
 * 结构沿用信任簇 DocPage/DocSection：`### n. 标题` = 小节 label，段落 = doc-p，列表项 = doc-list。
 * 本文件不改条款措辞。A 区里对站内页面的指代（Disclaimers / Pricing / Privacy / 「第 n 节」）挂成链接。
 * 版本行与 §7 末段的日期取自 data/legal.ts（单一常量，部署日由墨帅填）。
 * 对照表 / C 区站内跟改清单不上页面、不在本卡（另卡处理）。
 * ⚠ 上线顺序：§7 写的是 D-2（已付当期结束前保持付费权益），必须与后端 R19.2（墨枢）同批上线，不得先于后端部署。
 */
import { Link } from 'react-router-dom'
import { DocPage, DocSection } from '../../components/legal/Doc'
import { LEGAL_VERSION } from '../../data/legal'
import { COMING_SOON } from '../../data/pricing'
import { useSEO } from '../../seo'

export function TermsPage() {
  useSEO('/legal/terms/')
  return (
    <DocPage
      kicker="TERMS"
      title="Terms of Service"
      sub={`Last Updated: ${LEGAL_VERSION.lastUpdated} · Version ${LEGAL_VERSION.version}`}
    >
      <DocSection label="1. THE SHORT VERSION" id="terms-1">
        <p className="doc-p">
          HamFirst gives you study tools and references for US amateur radio license exams, plus a logbook and
          station calculators. Use them, learn from them, and cancel anything you pay for whenever you like — you
          keep what you've already paid for. The rest of this page is the fine print that goes with that.
        </p>
      </DocSection>

      <DocSection label="2. WHAT HAMFIRST IS" id="terms-2">
        <p className="doc-p">
          HamFirst is an online study resource for anyone working toward a US amateur radio license — Technician,
          General or Extra — and for hams who already hold one: practice exams, deep explanations, Morse code
          trainers, frequency charts, calculators and a logbook. Some of it is free; some needs a paid plan.
        </p>
        <p className="doc-p">
          HamFirst is independent. It is not the FCC, not a VE team and not an exam authority. We can't issue you
          a license, and passing our practice exams doesn't guarantee you'll pass the real one. See our{' '}
          <Link to="/legal/disclaimers/">Disclaimers page</Link> for the full list of what this site is not.
        </p>
      </DocSection>

      <DocSection label="3. YOUR ACCOUNT" id="terms-3">
        <p className="doc-p">
          You sign in with Google. HamFirst never sees or stores your password — sign-in is handled entirely by
          Google. We get your email address, display name and profile picture, plus anything you add yourself,
          such as your callsign.
        </p>
        <p className="doc-p">
          You must be 18 or older to create an account and to buy a plan. Keep your Google account secure:
          everything done under it counts as yours. If you think someone else is using your account, tell us at
          support@hamfirst.com.
        </p>
      </DocSection>

      <DocSection label="4. ACCEPTABLE USE" id="terms-4">
        <p className="doc-p">Use HamFirst for your own studying and station planning. Please don't:</p>
        <ul className="doc-list">
          <li>share one account with other people, or resell access;</li>
          <li>pull the site's content in bulk by script, or use it to build a competing product;</li>
          <li>get around paywalls, quotas or rate limits;</li>
          <li>use the site to break the law.</li>
        </ul>
        <p className="doc-p">
          Breaking these rules can get your account limited or closed (<a href="#terms-11">section 11</a>).
        </p>
      </DocSection>

      <DocSection label="5. PAYMENTS" id="terms-5">
        <p className="doc-p">There are two ways to pay, and they work differently:</p>
        <ul className="doc-list">
          <li>
            <strong>PayPal</strong> — your subscription is billed to your PayPal account, under PayPal's own user
            agreement.
          </li>
          <li>
            <strong>Card (Waffo Pancake)</strong> — card payments are processed by Waffo Pancake. Waffo is the
            merchant of record: on your receipt and card statement the seller is Waffo, not HamFirst, and Waffo
            handles the transaction and any applicable tax.
          </li>
        </ul>
        <p className="doc-p">
          Either way, we never see or store your card or bank details. We keep a record of the plan, amount, date
          and status so we know what you've paid for. All prices are in US dollars.
        </p>
      </DocSection>

      <DocSection label="6. PRICING &amp; BILLING CYCLE" id="terms-6">
        <p className="doc-p">
          Plans: Basic $4.9/month or $49/year. Pro $9.9/month or $99/year. Annual billing saves 17%. Current
          prices and what each plan includes are always on our <Link to="/pricing/">pricing page</Link>.
        </p>
        <p className="doc-p">
          Subscriptions renew automatically — every month, or every year on annual plans — until you cancel. By
          paying, you authorize us (through PayPal or Waffo) to charge your payment method for each renewal at
          your plan's price. If we change the price of your plan, we post the new price on the pricing page and
          on this page at least 14 days before it takes effect; you can cancel before then.
        </p>
        <p className="doc-p">
          {/* 「coming soon」标签与定价卡同一真源（COMING_SOON），页面文字不变 */}
          Features marked "{COMING_SOON}" on the pricing page are not live yet. They are added to your plan when
          they ship.
        </p>
      </DocSection>

      {/* §7 CANCELLING —— 取消口径，整节是一个替换单元。
          现行 = 老板 2026-11-26 终裁 D-2（decisions.md:218）：取消只停下一笔扣款；已付当期结束前保持原付费档全部权益；
          到期后转 Free 只读、导出 90 天从到期日起算；退款当日降档；到期前后都可重新开通。
          老板若再改口径：整节替换，并同步 v2 稿 C 区清单（ACCOUNT_COPY / SubscriptionPage / FaqPage / AdifPage / 后端 entitlements）。 */}
      <DocSection label="7. CANCELLING" id="terms-7">
        <p className="doc-p">
          Cancel anytime from your account page (Subscription → Cancel), or by emailing support@hamfirst.com from
          the address on the account. There's no notice period and no cancellation fee.
        </p>
        <p className="doc-p">
          Cancelling stops the next charge. It doesn't end what you've already paid for: your plan stays as it is,
          with everything that tier includes, until the end of the period you paid for. You won't be charged again.
        </p>
        <p className="doc-p">
          When that period ends, your account moves to the Free plan and becomes read-only: you can still sign in
          and read everything, but you can no longer save changes. Exports stay open for 90 days, counted from the
          day the paid period ends.
        </p>
        <p className="doc-p">You can resubscribe from your account page at any time, before or after that date.</p>
        <p className="doc-p">
          A refund works differently. If we refund a charge, the paid plan ends on the day of the refund instead of
          at the end of the period (<a href="#terms-8">see section 8</a>).
        </p>
        <p className="doc-p">
          This is how cancelling works for every subscription from {LEGAL_VERSION.lastUpdated} on, including
          subscriptions started before that date.
        </p>
      </DocSection>

      <DocSection label="8. REFUNDS" id="terms-8">
        <p className="doc-p">
          Ask within 7 days of any charge — your first payment or a renewal, counting the day of the charge as day
          one — and we refund that payment, minus the payment processing fee, the part the payment provider doesn't
          return to us. Email support@hamfirst.com from the address on the account. Refunds go back to the original
          payment method; your bank or card issuer decides how long that takes.
        </p>
        <p className="doc-p">
          After 7 days, fees are not refundable, except where the law says otherwise (for example, statutory
          withdrawal rights in the EU or UK). We don't refund accounts we closed for breaking these terms. If we
          close your account for a reason that isn't yours, we refund the unused part of the current period.
        </p>
      </DocSection>

      <DocSection label="9. BILLING DISPUTES" id="terms-9">
        <p className="doc-p">
          If a charge looks wrong, write to support@hamfirst.com before filing a dispute with your bank or card
          issuer. We usually answer within two days.
        </p>
      </DocSection>

      <DocSection label="10. YOUR DATA AND YOUR CONTENT" id="terms-10">
        <p className="doc-p">
          Your log is yours — every entry exports as standard ADIF, a format every logging program reads.
          Cancelling never locks it away: after a cancelled plan ends, exports stay open for 90 days.
        </p>
        <p className="doc-p">
          The contacts and notes you enter stay yours. You give us permission to store and process them only to run
          the service. To have your account and data deleted, email support@hamfirst.com. What we store, why, and
          for how long is in our <Link to="/legal/privacy/">Privacy Policy</Link>.
        </p>
      </DocSection>

      {/* §11 —— Waffo 生产审核模板必查项「Term and termination」。
          原「SUSPENDING OR CLOSING ACCOUNTS」并入本节：合同期限、用户主动终止、平台终止、终止后效果与存续条款。
          id=terms-11 与 §4 的站内锚点、#terms-8 的两处引用保持不变（tests/legal.test.ts ⑤ 计数守卫）。 */}
      <DocSection label="11. TERM AND TERMINATION" id="terms-11">
        <p className="doc-p">
          These terms take effect when you first use HamFirst and stay in force for as long as you have an account
          or an active subscription. A paid plan runs for the period you paid for and renews until cancelled
          (<a href="#terms-7">section 7</a>).
        </p>
        <p className="doc-p">
          You can end this agreement at any time: cancel your subscription from your account page or by email (as
          described in <a href="#terms-7">section 7</a>), and ask us to delete your account and data at any time
          (as described in <a href="#terms-10">section 10</a>).
        </p>
        <p className="doc-p">
          We may suspend or close your account if you break these terms (<a href="#terms-4">section 4</a>), if a
          payment is reversed or can't be collected, or if the law requires it. Where practical, we tell you
          first. If we close it without cause on your side, you get the refund in <a href="#terms-8">section 8</a>{' '}
          and the 90-day export window.
        </p>
        <p className="doc-p">
          When your subscription or account ends, what happens to your data follows sections 7 and 10 of our{' '}
          <Link to="/legal/privacy/">Privacy Policy</Link>: after a cancelled plan ends, exports stay open for 90
          days. Sections covering amounts already paid (refunds), liability and governing law survive the end of
          this agreement.
        </p>
      </DocSection>

      <DocSection label="12. DISCLAIMERS &amp; LIMITATION OF LIABILITY" id="terms-12">
        <p className="doc-p">
          The Service is provided "as is" and "as available". Calculators give estimates, band plans and rules
          change, and study material can be out of date — check anything that matters against the official source:
          the FCC, the NCVEC question pool, your VEC.
        </p>
        <p className="doc-p">
          To the maximum extent the law allows, HamFirst is not liable for indirect losses, and our total liability
          to you is limited to what you paid us in the 12 months before the claim. Nothing here limits rights the
          law gives you that can't be waived.
        </p>
      </DocSection>

      <DocSection label="13. GOVERNING LAW &amp; DISPUTES" id="terms-13">
        <p className="doc-p">
          Before any formal proceeding, write to support@hamfirst.com — most things get sorted by email. Which law
          applies is determined by the terms of the payment provider you paid through (PayPal or Waffo Pancake),
          together with any mandatory consumer-protection rules of the country where you live.
        </p>
      </DocSection>

      <DocSection label="14. CHANGES TO THESE TERMS" id="terms-14">
        <p className="doc-p">
          If these terms change, the new version is posted on this page with a new date at the top. For material
          changes — price, refunds, your rights — we post a notice on the pricing page and on this page at least
          14 days before they take effect. Continuing to use HamFirst after that means you accept the new version.
        </p>
      </DocSection>

      <DocSection label="15. CONTACT" id="terms-15">
        <p className="doc-p">
          support@hamfirst.com — billing, refunds, cancellation, privacy requests, or anything about these terms.
        </p>
      </DocSection>
    </DocPage>
  )
}
