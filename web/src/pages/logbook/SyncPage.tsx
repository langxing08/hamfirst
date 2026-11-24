import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { NotifyMe } from '../../components/ui/NotifyMe'
import { SYNC_SERVICES } from '../../data/logbook-demo'
import { COMING_SOON } from '../../data/pricing'
import { useSEO } from '../../seo'

/**
 * 同步中心 SYNC（lb2-7/8）：四服务卡 2×2 + 说明卡。
 * 状态=未连接/已连接（冻结稿）；错误态数据结构已留位，真实 OAuth 连接后置。
 * 四服务名逐字：LoTW / QRZ / eQSL / ClubLog。
 * R17.6：连接状态为示例数据，云同步未上线（后端 501 NOT_READY）→ 页顶 SAMPLE PREVIEW 标注；
 * 原五个「CONNECT × PRO / SYNC ALL NOW PRO → /pricing/」按钮全部下线，
 * 四张卡只展示状态，整页留一个 Notify me 收邮箱（同一动作只留一个入口）。
 */
export function SyncPage() {
  useSEO('/logbook/sync/')
  return (
    <Layout>
      <WorkbenchShell title="Four services, one status board." current="/logbook/sync/" preview>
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
            </section>
          ))}
        </div>

        <section className="card card__pad lb-sync-all" aria-label="Cloud sync">
          <h2 className="lb-panel-tag mono">CLOUD SYNC</h2>
          <p className="lb-adif-note">
            Cloud sync — {COMING_SOON}. Every upload and confirmation will be written back to the
            contact it belongs to.
          </p>
          <NotifyMe
            source="log_placeholder"
            label="NOTIFY ME"
            lead="Leave your email and we'll tell you when cloud sync ships."
          />
        </section>
      </WorkbenchShell>
    </Layout>
  )
}
