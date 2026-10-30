import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { TierBadge } from '../../components/ui/Tools'
import { SYNC_SERVICES } from '../../data/logbook-demo'
import { useSEO } from '../../seo'

/**
 * 同步中心 SYNC（lb2-7/8）：四服务卡 2×2+SYNC ALL 行。
 * 状态=未连接/已连接（冻结稿）；错误态数据结构已留位，真实 OAuth 连接后置。
 * 四服务名逐字：LoTW / QRZ / eQSL / ClubLog。
 */
export function SyncPage() {
  useSEO('/logbook/sync/')
  return (
    <Layout>
      <WorkbenchShell title="Four services, one status board." current="/logbook/sync/">
        <div className="lb-sync-grid">
          {SYNC_SERVICES.map((s) => (
            <section className="card card__pad lb-sync-card" key={s.name} aria-label={s.name}>
              <h2 className="lb-panel-tag mono">{s.name}</h2>
              {s.status === 'connected' && s.counts ? (
                <>
                  <p className="lb-sync-card__counts mono">
                    {s.counts.confirmed} CONFIRMED · {s.counts.sent} SENT · {s.counts.pending} PENDING
                  </p>
                  <p className="lb-sync-card__last">{s.lastSync}</p>
                </>
              ) : (
                <>
                  <p className="lb-sync-card__counts mono">NOT CONNECTED</p>
                  <p className="lb-sync-card__last">NO SYNC YET</p>
                </>
              )}
              <a className="btn btn--outline" href="/pricing/">
                CONNECT {s.name.toUpperCase()} <TierBadge tier="PRO" />
              </a>
            </section>
          ))}
        </div>

        <section className="card card__pad lb-sync-all" aria-label="Sync all services">
          <p className="lb-adif-note">
            Every upload and confirmation is written back to the contact it belongs to.
          </p>
          <a className="btn btn--primary" href="/pricing/">
            SYNC ALL NOW <TierBadge tier="PRO" />
          </a>
        </section>
      </WorkbenchShell>
    </Layout>
  )
}
