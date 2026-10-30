import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { SectionHead, ChipGroup } from '../components/ui/Tools'
import { useImeInput } from '../lib/ime'
import {
  BAND_BOARD,
  SOLAR_NUMBERS,
  TECH_GO_ROWS,
  TECH_GO_FOOTNOTE,
  GENERAL_GO_ROWS,
  GENERAL_GO_FOOTNOTE,
  type BandBoardRow,
  type BandState,
  type SolarNumber,
  type PropagationApiPayload,
} from '../data/propagation'
import { useSEO } from '../seo'

type License = 'TECHNICIAN' | 'GENERAL' | 'EXTRA'
type LiveStatus = 'loading' | 'live' | 'sample'

/** fetched_at ISO → "HH:MM UTC"（保留 API 的真实更新时间展示） */
function fmtUpdated(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${hh}:${mm} UTC`
}

/**
 * /api/propagation（src/api/propagation.ts R8.4 实现）拉真数据：
 * bands→Band Board 13 行（Open/Fair/Closed→OPEN/FAIR/CLOSED，reason 作 WHY NOW），
 * indices→SOLAR FLUX / K-INDEX / A-INDEX 真值。缺字段（null）以 '—' 占位。
 * 请求失败或 bands 缺失 → 返回 null，页面回落静态样张并明确标注非实时。
 */
async function loadLive(): Promise<{
  board: BandBoardRow[]
  solar: SolarNumber[]
  updatedAt: string | null
} | null> {
  try {
    const res = await fetch('/api/propagation', { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const data = (await res.json()) as PropagationApiPayload
    if (!Array.isArray(data.bands) || data.bands.length === 0) return null
    const board: BandBoardRow[] = data.bands.map((b) => ({
      band: b.band,
      state: b.state.toUpperCase() as BandState,
      why: b.reason,
    }))
    const idx = data.indices
    const vals: (number | null)[] = idx ? [idx.sfi, idx.kIndex, idx.aIndex] : [null, null, null]
    const solar: SolarNumber[] = SOLAR_NUMBERS.map((s, i) => ({
      ...s,
      value: vals[i] === null || vals[i] === undefined ? '—' : String(vals[i]),
    }))
    return { board, solar, updatedAt: data.fetched_at }
  } catch {
    return null
  }
}

function StateDot({ state }: { state: string }) {
  return <span className={`state-dot state-dot--${state.toLowerCase()}`} aria-hidden="true" />
}

export function PropagationPage() {
  useSEO('/propagation/')
  const [board, setBoard] = useState<BandBoardRow[]>(BAND_BOARD)
  const [solar, setSolar] = useState<SolarNumber[]>(SOLAR_NUMBERS)
  const [license, setLicense] = useState<License>('TECHNICIAN')
  const [liveStatus, setLiveStatus] = useState<LiveStatus>('loading')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
    const [gridSet, setGridSet] = useState('')
    const gridInput = useImeInput({ clean: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '') })

  useEffect(() => {
    let alive = true
    void loadLive().then((d) => {
      if (!alive) return
      if (d) {
        setBoard(d.board)
        setSolar(d.solar)
        setUpdatedAt(d.updatedAt)
        setLiveStatus('live')
      } else {
        setLiveStatus('sample')
      }
    })
    return () => {
      alive = false
    }
  }, [])

  const rows = license === 'TECHNICIAN' ? TECH_GO_ROWS : license === 'GENERAL' ? GENERAL_GO_ROWS : GENERAL_GO_ROWS
  const footnote =
    license === 'TECHNICIAN' ? TECH_GO_FOOTNOTE : license === 'GENERAL' ? GENERAL_GO_FOOTNOTE : null

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">PROPAGATION</p>
          <h1 className="tool-h1">Which bands are open right now</h1>
          <p className="tool-sub">
            Read the board, then check where you can go - data updated every 30 min.
          </p>
        </header>

        <SectionHead title="BAND BOARD" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table band-board">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>STATE</th>
                  <th>WHY NOW</th>
                </tr>
              </thead>
              <tbody>
                {board.map((r) => (
                  <tr key={r.band}>
                    <td className="mono band-board__band">{r.band}</td>
                    <td className="mono band-board__state">
                      <StateDot state={r.state} />
                      {r.state}
                    </td>
                    <td className="band-board__why">{r.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {liveStatus === 'live' ? (
              <p className="table-note mono">
                {updatedAt ? `Updated ${fmtUpdated(updatedAt)} · refreshes every 30 min.` : 'Updated every 30 min.'}
              </p>
            ) : liveStatus === 'sample' ? (
              <p className="table-note mono">Live data unavailable - showing a sample board, not current conditions.</p>
            ) : null}
          </div>
        </div>

        <SectionHead title="WHERE YOU CAN GO" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ChipGroup
              ariaLabel="License"
              options={[
                { key: 'TECHNICIAN', label: 'TECHNICIAN' },
                { key: 'GENERAL', label: 'GENERAL' },
                { key: 'EXTRA', label: 'EXTRA' },
              ]}
              value={license}
              onChange={setLicense}
            />
            <div className="go-rows">
              {rows.map((r) => (
                <div key={r.band} className="go-row">
                  <span className="mono go-row__band">{r.band}</span>
                  <span className="mono go-row__state">
                    <StateDot state={r.state} />
                    {r.state}
                  </span>
                  <span className="go-row__why">{r.why}</span>
                  {r.startHere ? <span className="go-row__start mono">START HERE</span> : null}
                </div>
              ))}
            </div>
            {footnote ? <p className="go-footnote">{footnote}</p> : null}
            {license === 'EXTRA' ? (
              <p className="go-footnote">
                Extra works the full board - 160 m, 60 m and the low ends are yours.
              </p>
            ) : null}
          </div>
        </div>

        <SectionHead title="SOLAR NUMBERS" />
        <div className="spec-grid spec-grid--3">
          {solar.map((s) => (
            <div key={s.label} className="solar-card card">
              <div className="card__pad">
                <p className="solar-card__label mono">{s.label}</p>
                <p className="solar-card__value mono">{s.value}</p>
                <p className="solar-card__note">{s.note}</p>
              </div>
            </div>
          ))}
        </div>

        <SectionHead title="YOUR LOCATION" />
        <div className="card card--topbar">
          <div className="card__pad">
            {!gridSet ? (
              <div className="loc-row">
                <label className="visually-hidden" htmlFor="loc-input">
                  Your location
                </label>
                <input
                  id="loc-input"
                  className="input input--mono loc-input"
                  autoComplete="off"
                  placeholder="Grid square or ZIP - e.g. FN31 or 07042"
                  value={gridInput.value}
                  {...gridInput.imeProps}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && gridInput.value.trim()) setGridSet(gridInput.value.trim())
                  }}
                />
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => gridInput.value.trim() && setGridSet(gridInput.value.trim())}
                >
                  SET
                </button>
              </div>
            ) : (
              <div className="loc-set">
                <span className="loc-chip mono">{gridSet}</span>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    setGridSet('')
                    gridInput.setValue('')
                  }}
                >
                  Change
                </button>
                <span className="loc-note mono">Board reasons shown for {gridSet}.</span>
              </div>
            )}
            {!gridSet ? (
              <p className="table-note mono">Optional. Sharpens the board to your part of the country.</p>
            ) : null}
          </div>
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/ham-radio/band-plan/" className="tool-foot-link">
            Pick your exact frequency{' '}
            <span className="tool-foot-link__label">open the Band Plan →</span>
          </Link>
          <Link to="/ham-radio/frequencies/" className="tool-foot-link">
            See where the activity sits{' '}
            <span className="tool-foot-link__label">Frequencies →</span>
          </Link>
          <Link to="/logbook/" className="tool-foot-link">
            Worked a new one? Log it <span className="tool-foot-link__label">Logbook →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
