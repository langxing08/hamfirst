/**
 * /legal/privacy/ — R19.1 换用墨笔定稿 v2：
 *   真源 = /root/.hermes/mo/ham/mobi-ham-legal-privacy-v2.md 的「## A. 页面正文」（13 节，逐字）。
 *   v2 相对 v1 三处：§4 末段（数据库位于 North America）、§7 第 2 条（取消后留存按 D-2：到期后只读、
 *   90 天从到期日起算）、§10 末句（泄露：站内公告 + 依法报告，不写 72 小时）。
 * 结构沿用信任簇 DocPage/DocSection：`### n. 标题` = 小节 label，段落 = doc-p，列表项 = doc-list，表格 = doc-table。
 * 本文件不改条款措辞。A 区里的超链接（Google / PayPal / Waffo / Plausible / GA opt-out）原样落；
 * 对站内页面的指代（Pricing / 「第 6 节」）挂成链接。版本行取自 data/legal.ts（与 Terms 同一常量）。
 * ⚠ §7 的起算点依赖后端 R19.2（墨枢），必须同批上线。
 */
import { Link } from 'react-router-dom'
import { DocPage, DocSection } from '../../components/legal/Doc'
import { LEGAL_VERSION } from '../../data/legal'
import { useSEO } from '../../seo'

export function PrivacyPage() {
  useSEO('/legal/privacy/')
  return (
    <DocPage
      kicker="PRIVACY"
      title="Privacy Policy"
      sub={`Last Updated: ${LEGAL_VERSION.lastUpdated} · Version ${LEGAL_VERSION.version}`}
    >
      <DocSection label="1. THE SHORT VERSION" id="privacy-1">
        <p className="doc-p">
          We collect as little as we can get away with: your Google account details when you sign in, what you do
          on the site so we can save your progress, and the fact that you paid — never your card. We don't sell any
          of it, and we don't send marketing email. The sections below say exactly what, why, and who else is
          involved.
        </p>
      </DocSection>

      <DocSection label="2. WHO WE ARE" id="privacy-2">
        <p className="doc-p">
          HamFirst runs this site. For any question or request about your data — a copy, a correction, a deletion —
          email support@hamfirst.com.
        </p>
      </DocSection>

      <DocSection label="3. WHAT WE COLLECT" id="privacy-3">
        <p className="doc-p">
          <strong>Without an account.</strong> Your practice progress, bookmarks and the local logbook live in your
          browser's local storage, on this device, under your control. We get two things: a random, anonymous
          device ID (a cookie) so we can count your 10 free questions, and your IP address, which we read only to
          rate-limit requests — as a salted hash, never stored.
        </p>
        <p className="doc-p">
          <strong>With an account.</strong> Signing in with Google gives us your email address, display name and
          profile picture, plus a Google account identifier. They're used to recognize your account and save your
          progress and quotas. Anything else — callsign, grid locator, license class — is what you typed in
          yourself.
        </p>
        <p className="doc-p">
          <strong>Study data.</strong> Practice exams and your answers, and how many deep explanations you've used
          this month. Your readiness score is calculated from your exams, not collected separately. Bookmarks and
          streaks stay in your browser for now. If you use the cloud logbook, your log entries are stored with us
          too.
        </p>
        <p className="doc-p">
          <strong>Waitlist.</strong> If you join a waitlist, we store your email and which page you left it on.
        </p>
        <p className="doc-p">
          <strong>Payments.</strong> Plan, amount, date, status and a transaction ID — and, if you check out without
          signing in, the email address you type in at checkout (that's how we attach the plan to you). Never your
          card or bank details.
        </p>
        <p className="doc-p">
          <strong>Messages.</strong> Anything you send to support@hamfirst.com.
        </p>
        <p className="doc-p">
          <strong>Analytics.</strong> Pages viewed, referrer, browser and device type, rough location. No precise
          position.
        </p>
      </DocSection>

      <DocSection label="4. HOW WE USE IT" id="privacy-4">
        <ul className="doc-list">
          <li>To sign you in, save your progress and apply plan quotas.</li>
          <li>To deliver what you paid for and keep a record of it.</li>
          <li>To send the one launch-notification email you asked for on a waitlist. Nothing else, ever, by email.</li>
          <li>To answer you when you write to us.</li>
          <li>To keep the site secure: rate limiting, abuse and fraud prevention.</li>
          <li>To see which pages get used and which don't, so we can fix them.</li>
          <li>Because the law says so.</li>
        </ul>
        <p className="doc-p">
          The site and its database are hosted on Cloudflare, with the database located in North America. Your
          browser data stays on your device. Nothing you store with us is used to train AI models.
        </p>
      </DocSection>

      <DocSection label="5. WHO WE SHARE IT WITH" id="privacy-5">
        <p className="doc-p">
          We do not sell your personal information, and we don't share it for advertising. We share it only with the
          services that make the site work:
        </p>
        <ul className="doc-list">
          <li>
            <strong>Google</strong> — handles sign-in. Google's own{' '}
            <a href="https://policies.google.com/privacy">privacy policy</a> covers the sign-in step.
          </li>
          <li>
            <strong>PayPal</strong> — processes PayPal payments. Gets your account email and a reference to your
            HamFirst account, under the{' '}
            <a href="https://www.paypal.com/webapps/mpp/ua/privacy-next">PayPal privacy policy</a>.
          </li>
          <li>
            <strong>Waffo Pancake</strong> — processes card payments as merchant of record. Gets your account email,
            a reference to your HamFirst account and the plan you bought; sends you the receipt and handles tax. See
            the <a href="https://waffo.com/en/privacy-policy">Waffo privacy policy</a>.
          </li>
          <li>
            <strong>Plausible</strong> — counts page views. No cookies, no cross-site tracking, no personal data.
            See the <a href="https://plausible.io/privacy">Plausible privacy policy</a>.
          </li>
          <li>
            <strong>Google Analytics (via Google Tag Manager)</strong> — reports pages visited, device, browser and
            rough location. May set cookies; see the next section.
          </li>
          <li>
            <strong>Cloudflare</strong> — hosts the site and database.
          </li>
        </ul>
        <p className="doc-p">
          We also share data when the law requires it, or if the site is ever sold or merged — with notice to you
          first, and the same protections afterwards.
        </p>
      </DocSection>

      <DocSection label="6. COOKIES &amp; ANALYTICS" id="privacy-6">
        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>Cookie</th>
                <th>What it's for</th>
                <th>Can you turn it off</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Sign-in session</td>
                <td>Keeps you logged in</td>
                <td>No — but signing out removes it</td>
              </tr>
              <tr>
                <td>Anonymous device ID</td>
                <td>Counts your 10 free questions</td>
                <td>Yes (clear cookies; the count resets)</td>
              </tr>
              <tr>
                <td>Google Analytics</td>
                <td>Usage statistics</td>
                <td>Yes</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="doc-p">
          Plausible sets no cookies. For Google Analytics, use the{' '}
          <a href="https://tools.google.com/dlpage/gaoptout">Google Analytics opt-out browser add-on</a> or block
          third-party scripts. Blocking analytics never affects how the site works.
        </p>
      </DocSection>

      <DocSection label="7. HOW LONG WE KEEP IT" id="privacy-7">
        <ul className="doc-list">
          <li>
            <strong>Browser data</strong> — until you clear it.
          </li>
          <li>
            <strong>Account and study data</strong> — while your account is active. After a cancelled plan ends,
            it's read-only and exports stay open for 90 days, counted from that date. We don't delete on a timer; if
            you want it gone sooner, ask.
          </li>
          <li>
            <strong>Waitlist email</strong> — until the feature launches and we send that one email, or until you ask
            us to delete it.
          </li>
          <li>
            <strong>Payment records</strong> — for as long as accounting and tax rules require.
          </li>
          <li>
            <strong>Your messages</strong> — for as long as it takes to resolve them.
          </li>
          <li>
            <strong>Rate-limit hash</strong> — at most an hour.
          </li>
        </ul>
      </DocSection>

      <DocSection label="8. YOUR RIGHTS" id="privacy-8">
        <p className="doc-p">You can ask us to:</p>
        <ul className="doc-list">
          <li>show you the data we hold about you;</li>
          <li>fix anything wrong;</li>
          <li>delete your account and data;</li>
          <li>export it — log entries as standard ADIF;</li>
          <li>
            stop analytics from counting you (<a href="#privacy-6">see section 6</a>);
          </li>
          <li>complain to your local data protection authority.</li>
        </ul>
        <p className="doc-p">
          Email support@hamfirst.com from the address on the account. For a waitlist-only email, send from that
          address with the word "delete". We usually answer within two days, and always within 30.
        </p>
      </DocSection>

      <DocSection label="9. CHILDREN" id="privacy-9">
        <p className="doc-p">
          HamFirst is for adults. You must be 18 or older to create an account or buy a plan, and we don't knowingly
          collect data from anyone under 18. If you think someone under 18 has given us their details, tell us and
          we'll delete them.
        </p>
      </DocSection>

      <DocSection label="10. SECURITY" id="privacy-10">
        <p className="doc-p">
          The site runs over HTTPS. We never store a password, and card details never reach us — they go straight to
          PayPal or Waffo. If a security breach ever affects your data, we'll post a prominent notice on this site
          and report it to the relevant authorities as the law requires.
        </p>
      </DocSection>

      <DocSection label="11. THIRD-PARTY LINKS" id="privacy-11">
        <p className="doc-p">
          The site links to services we don't run — Google, PayPal, Waffo and others. Their privacy practices are
          theirs. This policy covers only what we collect ourselves.
        </p>
      </DocSection>

      <DocSection label="12. CHANGES TO THIS POLICY" id="privacy-12">
        <p className="doc-p">
          If this policy changes, the new version is posted here with a new date at the top. For material changes we
          post a notice on this page and on the <Link to="/pricing/">pricing page</Link> at least 14 days before it
          takes effect.
        </p>
      </DocSection>

      <DocSection label="13. CONTACT" id="privacy-13">
        <p className="doc-p">
          support@hamfirst.com — privacy requests, deletions, anything about this policy.
        </p>
      </DocSection>
    </DocPage>
  )
}
