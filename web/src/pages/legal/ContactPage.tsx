/**
 * /legal/contact/ — 冻结文案：R8-v1 前端冻结稿（frontend-src/dist/legal/contact，R8-v1c 墨帅核验通过）。
 * 偏差说明：v1 侧栏 Legal 链接含 /legal/cookies/，本站无该页（不在六页冻结簇，footer 亦无此链），
 * 移除该链防死链；其余逐字保留（support@hamfirst.com 域名一致）。
 */
import { Link } from 'react-router-dom'
import { DocPage, DocSection } from '../../components/legal/Doc'
import { useSEO } from '../../seo'

export function ContactPage() {
  useSEO('/legal/contact/')
  return (
    <DocPage kicker="CONTACT" title="Contact" sub="One inbox, checked by a human.">
      <div className="doc-grid">
        <div>
          <DocSection label="EMAIL">
            <p className="doc-p">
              <a className="mono" href="mailto:support@hamfirst.com">support@hamfirst.com</a> — corrections, questions, launch-notification
              deletions, everything. Include the pool ID (e.g. T1A01) for question corrections.
            </p>
          </DocSection>
          <DocSection label="PRIVACY REQUESTS">
            <p className="doc-p">
              To have a stored launch-notification email deleted, send the address from itself with the word
              “delete”. It is removed and confirmed — no form, no questions.
            </p>
          </DocSection>
          <DocSection label="RESPONSE TIME">
            <p className="doc-p">Usually within two days. Sometimes longer when the band is open.</p>
          </DocSection>
        </div>
        <aside className="doc-aside">
          <div className="card card--topbar doc-aside-card">
            <div className="card__pad">
              <p className="doc-aside-title mono">LEGAL</p>
              <ul className="doc-links">
                <li>
                  <Link to="/legal/terms/">Terms</Link>
                </li>
                <li>
                  <Link to="/legal/privacy/">Privacy</Link>
                </li>
                <li>
                  <Link to="/legal/disclaimers/">Disclaimers</Link>
                </li>
                <li>
                  <Link to="/legal/about/">About</Link>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </DocPage>
  )
}
