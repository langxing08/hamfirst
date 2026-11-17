/**
 * /legal/privacy/ — R12.3 对齐实际部署：新增 PAYMENTS（PayPal 处理收款，不经手卡号，
 * 官方隐私政策外链）与 ANALYTICS（Plausible 无 cookie 统计，script 在 head、不设 cookie）。
 * H1 终裁口径（decisions.md 2026-10-29 R5.18 修复批 + 老板终批）：Privacy Policy
 * （设计包原稿 "Privacy, in plain words" 已被该终裁覆盖）。
 */
import { DocPage, DocSection } from '../../components/legal/Doc'
import { useSEO } from '../../seo'

export function PrivacyPage() {
  useSEO('/legal/privacy/')
  return (
    <DocPage kicker="PRIVACY" title="Privacy Policy">
      <DocSection label="THE SHORT VERSION">
        <p className="doc-p">
          This is the short-form notice for the current site. The full data-processing notice ships with the
          logbook.
        </p>
      </DocSection>
      <DocSection label="WAITLIST EMAIL">
        <p className="doc-p">
          If you join a waitlist, your email is used only to tell you when that feature launches. It is never
          shared with third parties, and you can ask us to delete it by email.
        </p>
      </DocSection>
      <DocSection label="GOOGLE ACCOUNT">
        <p className="doc-p">
          Signing in with Google gives us your email address, display name and profile picture — used only to
          recognize your account and save your progress and quotas. We never send marketing email, and you can
          ask for your account and data to be deleted.
        </p>
      </DocSection>
      <DocSection label="YOUR BROWSER">
        <p className="doc-p">
          Practice progress, bookmarks and the local logbook live in your browser's local storage, on this
          device, under your control.
        </p>
      </DocSection>
      <DocSection label="PAYMENTS">
        <p className="doc-p">
          Payments are processed by PayPal. We never see or store your card or bank details. When you pay,
          PayPal handles the transaction under the{' '}
          <a href="https://www.paypal.com/webapps/mpp/ua/privacy-next">PayPal privacy policy</a>.
        </p>
        <p className="doc-p">
          Card payments are processed by Waffo Pancake. Your card details are handled by Waffo and never
          seen or stored by us.
        </p>
      </DocSection>
      <DocSection label="ANALYTICS">
        <p className="doc-p">
          We use Plausible, a lightweight statistics script. It sets no cookies, collects no personal data
          and does not follow you across sites — it only counts page views in aggregate.
        </p>
        <p className="doc-p">
          We also use Google Tag Manager and Google Analytics. Google may set cookies and process data such
          as your IP address and pages visited; you can opt out with the{' '}
          <a href="https://tools.google.com/dlpage/gaoptout" className="doc-link">
            Google Analytics opt-out browser add-on
          </a>{' '}
          or by blocking third-party scripts. See the{' '}
          <a href="https://policies.google.com/privacy" className="doc-link">
            Google privacy policy
          </a>{' '}
          for details.
        </p>
      </DocSection>
    </DocPage>
  )
}
