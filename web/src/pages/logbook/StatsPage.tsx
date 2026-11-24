import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { NotifyMe } from '../../components/ui/NotifyMe'
import { CLOUD_ENTRY_COPY, STATS_MOCK } from '../../data/logbook-demo'
import { useSEO } from '../../seo'

/**
 * 统计+地图 STATS & MAPS（lb2-9/10）。
 * 热力=抽象网格（mono 方格阵，无地图无国界，冻结稿）——「SVG 世界图」
 * 为任务卡口径，与冻结设计冲突，按流水线纪律以冻结设计包为准（差异已记录）。
 * 冻结数字为 mock；本地计算管线随 R8.7 API 接入替换。
 * R17.6：云日志未上线 → 页顶 SAMPLE PREVIEW 标注（壳 preview），入口按钮改 Notify me。
 */
export function StatsPage() {
  useSEO('/logbook/stats/')
  return (
    <Layout>
      <WorkbenchShell title="Where your log has been." current="/logbook/stats/" preview>
        <div className="lb-stats-grid">
          <section className="card card__pad lb-stats-panel" aria-label="Contact heat map">
            <h2 className="lb-panel-tag mono">CONTACT HEAT MAP</h2>
            <div className="lb-heat" role="img" aria-label="Contact activity heat grid">
              {STATS_MOCK.heat.map((lvl, i) => (
                <span key={i} className={`lb-heat__cell lb-heat__cell--l${lvl}`} />
              ))}
            </div>
            <p className="lb-stats-foot mono">CQ ZONES WORKED: {STATS_MOCK.cqZonesWorked}</p>
          </section>

          <section className="card card__pad lb-stats-panel" aria-label="Bands">
            <h2 className="lb-panel-tag mono">BANDS</h2>
            <ul className="lb-bands">
              {STATS_MOCK.bands.map((b) => (
                <li key={b.band} className="lb-bands__row">
                  <span className="lb-bands__label mono">{b.band}</span>
                  <span className="lb-bands__track">
                    <span
                      className="lb-bands__fill"
                      style={{ width: `${Math.round((b.count / STATS_MOCK.bandMax) * 100)}%` }}
                    />
                  </span>
                  <span className="lb-bands__count mono">{b.count}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card card__pad lb-stats-panel" aria-label="DXCC">
            <h2 className="lb-panel-tag mono">DXCC</h2>
            <p className="lb-dxcc__big mono">{STATS_MOCK.dxccConfirmed}</p>
            <p className="lb-dxcc__line">entities confirmed of the 100 for DXCC basic</p>
          </section>
        </div>

        <CloudEntryCard />
      </WorkbenchShell>
    </Layout>
  )
}

/**
 * 云日志入口卡（统计页+奖状页共用）。
 * R17.6：原「SEE THE CLOUD LOGBOOK PRO → /pricing/」指向未上线功能，改为 Notify me 收邮箱。
 */
export function CloudEntryCard() {
  return (
    <section className="card card__pad lb-cloud-card" aria-label="Cloud logbook">
      <h2 className="lb-panel-tag mono">CLOUD LOGBOOK</h2>
      <p className="lb-adif-note">{CLOUD_ENTRY_COPY.body}</p>
      <NotifyMe
        source="log_placeholder"
        label="NOTIFY ME"
        lead="Leave your email and we'll tell you when the cloud logbook ships."
      />
    </section>
  )
}
