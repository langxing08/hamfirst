/**
 * /legal/disclaimers/ — 冻结文案：R8-v1 前端冻结稿（frontend-src/dist/legal/disclaimers）。
 * 品牌适配：v1 稿品牌名 First Dit → HamFirst（现行品牌真源=nav.ts wordmark +
 * moying-logbook-trust-design-package-v1.md §2 口径），其余逐字保留。
 */
import { DocPage, DocSection } from '../../components/legal/Doc'
import { useSEO } from '../../seo'

export function DisclaimersPage() {
  useSEO('/legal/disclaimers/')
  return (
    <DocPage
      kicker="DISCLAIMERS"
      title="Disclaimers"
      sub="What this site is, what it is not, and where the authoritative words live."
    >
      <DocSection label="NOT AN OFFICIAL EXAM AUTHORITY">
        <p className="doc-p">
          HamFirst is an independent study resource. Authoritative exam and licensing rules are the FCC's;
          authoritative question pools are the NCVEC's. Where they disagree with this site, they win — and we
          fix the site.
        </p>
      </DocSection>
      <DocSection label="CALCULATORS ARE ESTIMATES">
        <p className="doc-p">
          Antenna formulas use standard real-world constants (the 468 family, drooping-radial factors). Real
          antennas hang near trees, gutters and coax — measure and tune after you cut.
        </p>
      </DocSection>
      <DocSection label="RF EXPOSURE">
        <p className="doc-p">
          The exposure calculator follows 47 CFR §1.1310 Table 1 with conservative assumptions. It is a planning
          aid, not a compliance filing; the station licensee is responsible for the actual evaluation.
        </p>
      </DocSection>
      <DocSection label="FREQUENCY TABLES">
        <p className="doc-p">
          FCC allocations are fixed; voluntary band-plan conventions inside them are set by the amateur
          community and can change. Listen before you transmit.
        </p>
      </DocSection>
    </DocPage>
  )
}
