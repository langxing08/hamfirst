/**
 * /legal/about/ — 冻结文案：moying-logbook-trust-design-package-v1.md §2（tr1/tr2）。
 * 注意：老板身份口径 — 不出现个人姓名/地址（about 用独立出版者中性表述，R8-v1 同源）。
 */
import { DocPage, DocSection } from '../../components/legal/Doc'
import { useSEO } from '../../seo'

export function AboutPage() {
  useSEO('/legal/about/')
  return (
    <DocPage kicker="ABOUT" title="About HamFirst">
      <DocSection label="WHAT THIS IS">
        <p className="doc-p">
          HamFirst is a study bench and operating desk for amateur radio. Practice exams, frequency references,
          calculators and code training are here today; a syncing logbook is next.
        </p>
      </DocSection>
      <DocSection label="THE QUESTION POOLS">
        <p className="doc-p">
          The exam question pools are published by the NCVEC and released as public domain. The explanations on
          this site are written by HamFirst.
        </p>
      </DocSection>
      <DocSection label="A NOTE ON FCC DATA">
        <p className="doc-p">
          This product uses publicly available FCC data. It is not endorsed or certified by the FCC.
        </p>
        <p className="doc-p">
          HamFirst is an independent study aid, not an examination authority — for the rules and the question
          pools, the FCC and NCVEC publications are the source of truth.
        </p>
      </DocSection>
      <p className="doc-closing">© 2026 HamFirst.</p>
    </DocPage>
  )
}
