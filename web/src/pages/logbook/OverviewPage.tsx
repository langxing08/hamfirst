import { Fragment, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { QuickEntry } from '../../components/logbook/QuickEntry'
import { useLogbook } from '../../components/logbook/useLogbook'
import { type QsoEntry } from '../../lib/logbook'
import { TierBadge } from '../../components/ui/Tools'
import { useSEO } from '../../seo'

/**
 * 工作台主视图 OVERVIEW（lb2-1/2 常态、lb2-15/16 满额、lb2-17/18 空态）。
 * 一行式 Log it=就地追加列表行；满额=50 条引导卡（不弹墙，额度静默）。
 */
export function OverviewPage() {
  useSEO('/logbook/')
  const { entries, add, full } = useLogbook()
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <Layout>
      <WorkbenchShell title="Your log, one line at a time." current="/logbook/">
        <QuickEntry
          onAdd={(e) => {
            add(e)
          }}
        />

        {full ? <UpgradeCard /> : null}

        {entries.length === 0 ? (
          <EmptyPanel />
        ) : (
          <section className="card lb-list" aria-label="Recent QSOs">
            <h2 className="lb-panel-tag mono">RECENT QSOS</h2>
            <QsoTable entries={entries} expanded={expanded} onToggle={setExpanded} />
          </section>
        )}
      </WorkbenchShell>
    </Layout>
  )
}

/** 升级卡（lb2-15/16 冻结话术，逐字） */
function UpgradeCard() {
  return (
    <section className="card lb-upgrade">
      <p className="lb-panel-tag mono">LOCAL LOGBOOK FULL</p>
      <h2 className="lb-upgrade__h2">Take this log to the cloud</h2>
      <p className="lb-upgrade__body">
        Every entry in this browser moves across in one go — then sync to LoTW, QRZ, eQSL and ClubLog
        begins.
      </p>
      <a className="btn btn--primary lb-upgrade__cta" href="/pricing/">
        MOVE THIS LOG TO THE CLOUD <TierBadge tier="PRO" />
      </a>
      <p className="lb-upgrade__alt">
        Or{' '}
        <a className="lb-link" href="/logbook/adif/">
          export what you have as ADIF
        </a>
      </p>
    </section>
  )
}

/** 空态引导面板（lb2-17/18 冻结） */
function EmptyPanel() {
  return (
    <section className="card lb-empty">
      <p className="lb-panel-tag mono">NO CONTACTS YET</p>
      <ol className="lb-empty__steps">
        <li>
          <span className="mono lb-empty__num">1</span> Type a call, a frequency and a mode
        </li>
        <li>
          <span className="mono lb-empty__num">2</span> Press Enter
        </li>
        <li>
          <span className="mono lb-empty__num">3</span> That is a log entry — open the row any time to
          fill in the rest
        </li>
      </ol>
      <p className="lb-empty__links">
        <a className="lb-link" href="/logbook/first-30-days/">
          Walking your first 30 days? →
        </a>
        <a className="lb-link" href="/pricing/">
          Bring your ADIF history <TierBadge tier="PRO" /> →
        </a>
      </p>
    </section>
  )
}

function QsoTable({
  entries,
  expanded,
  onToggle,
}: {
  entries: QsoEntry[]
  expanded: string | null
  onToggle: (id: string | null) => void
}) {
  const rows = entries.slice(0, 6)
  return (
    <div className="lb-table-wrap">
      <table className="lb-table">
        <thead>
          <tr className="mono">
            <th>DATE (UTC)</th>
            <th className="lb-table__time">TIME</th>
            <th>CALL</th>
            <th>FREQ (MHZ)</th>
            <th>BAND</th>
            <th>MODE</th>
            <th>RST SND-RCVD</th>
            <th className="lb-table__src-h">SOURCE</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <Fragment key={e.id}>
              <tr
                className={expanded === e.id ? 'is-open' : ''}
                onClick={() => onToggle(expanded === e.id ? null : e.id)}
              >
                <td className="mono">
                  {e.dateUtc}
                  <span className="lb-table__mtime"> · {e.timeUtc}</span>
                </td>
                <td className="mono lb-table__time">{e.timeUtc}</td>
                <td className="mono">{e.call}</td>
                <td className="mono">{e.freqMhz}</td>
                <td className="mono">{e.band}</td>
                <td className="mono">{e.mode}</td>
                <td className="mono">
                  {e.rstSent === '—' && e.rstRcvd === '—' ? '—' : `${e.rstSent} ${e.rstRcvd}`}
                </td>
                <td className="lb-table__src">
                  <span className="lb-src mono">{e.source}</span>
                </td>
              </tr>
              {expanded === e.id ? (
                <tr className="lb-row-x">
                  <td colSpan={8}>
                    <div className="lb-row-x__grid mono">
                      <span>RST SENT {e.rstSent}</span>
                      <span>RST RCVD {e.rstRcvd}</span>
                      <span>GRID {e.grid || '—'}</span>
                      <span>POWER (W) {e.powerW || '—'}</span>
                      <span className="lb-row-x__comments">COMMENTS {e.comments || '—'}</span>
                      <span className="lb-table__src">SOURCE {e.source}</span>
                    </div>
                  </td>
                </tr>
              ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
