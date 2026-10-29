import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { SectionHead, ChipGroup } from '../components/ui/Tools'
import { useImeInput } from '../lib/ime'
import {
  BAND_BOARD,
  BOARD_UPDATED,
  SOLAR_NUMBERS,
  TECH_GO_ROWS,
  TECH_GO_FOOTNOTE,
  GENERAL_GO_ROWS,
  GENERAL_GO_FOOTNOTE,
  type BandBoardRow,
  type LicenseGoRow,
  type SolarNumber,
  type PropagationPayload,
} from '../data/propagation'

type License = 'TECHNICIAN' | 'GENERAL' | 'EXTRA'

/** /api/propagation（R7 契约）拉取；失败回退 R5.15 静态冻结值 */
async function loadBoard(): Promise<{
  board: BandBoardRow[]
  solar: SolarNumber[]
  techRows: LicenseGoRow[]
  generalRows: LicenseGoRow[]
} | null> {
  try {
    const res = await fetch('/api/propagation', { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const data = (await res.json()) as PropagationPayload
    if (!Array.isArray(data.board) || data.board.length === 0) return null
    return {
      board: data.board,
      solar: data.solar ?? SOLAR_NUMBERS,
      techRows: data.techRows ?? TECH_GO_ROWS,
      generalRows: data.generalRows ?? GENERAL_GO_ROWS,
    }
  } catch {
    return null
  }
}

function StateDot({ state }: { state: string }) {
  return <span className={`state-dot state-dot--${state.toLowerCase()}`} aria-hidden="true" />
}

export function PropagationPage() {
  const [board, setBoard] = useState<BandBoardRow[]>(BAND_BOARD)
  const [solar, setSolar] = useState<SolarNumber[]>(SOLAR_NUMBERS)
  const [techRows, setTechRows] = useState<LicenseGoRow[]>(TECH_GO_ROWS)
  const [generalRows, setGeneralRows] = useState<LicenseGoRow[]>(GENERAL_GO_ROWS)
  const [license, setLicense] = useState<License>('TECHNICIAN')
    const [gridSet, setGridSet] = useState('')
  const gridInput = useImeInput({ clean: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '') })

  useEffect(() => {
    let alive = true
    void loadBoard().then((d) => {
      if (alive && d) {
        setBoard(d.board)
        setSolar(d.solar)
        setTechRows(d.techRows)
        setGeneralRows(d.generalRows)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  const rows = license === 'TECHNICIAN' ? techRows : license === 'GENERAL' ? generalRows : generalRows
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
            <p className="table-note mono">{BOARD_UPDATED}</p>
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
