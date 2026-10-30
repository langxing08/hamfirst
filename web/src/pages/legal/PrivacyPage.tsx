/**
 * /legal/privacy/ — 冻结文案：moying-logbook-trust-design-package-v1.md §2（tr5/tr6）逐字。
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
    </DocPage>
  )
}
