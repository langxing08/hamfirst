import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, GateFlow } from '../../components/ui/Tools'
import {
  BAND_PLAN,
  BAND_PLAN_LEGEND,
  BAND_PLAN_NOTES,
  FILTER_LINES,
  type BandClass,
  type BandPlanRow,
} from '../../data/band-plan'
import { useSEO } from '../../seo'

type Filter = 'ALL' | 'TECHNICIAN' | 'GENERAL' | 'EXTRA'

const CLASS_MAP: Record<Exclude<Filter, 'ALL'>, BandClass> = {
  TECHNICIAN: 'T',
  GENERAL: 'G',
  EXTRA: 'E',
}

function fmtMHz(v: number): string {
  return v >= 100 ? v.toFixed(0) : v % 1 === 0 ? v.toFixed(v < 10 ? 4 : 3).replace(/0+$/, '') : String(v)
}

/** 分段条内近似比例宽度（%）：按段 MHz 跨度占该行总跨度 */
function widthPct(row: BandPlanRow, lo: number, hi: number): number {
  const total = row.segments.reduce((a, s) => a + (s.hi - s.lo), 0)
  return ((hi - lo) / total) * 100
}

export function BandPlanPage() {
  useSEO('/ham-radio/band-plan/')
  const [filter, setFilter] = useState<Filter>('ALL')

  const lit = (classes: BandClass[]) => {
    if (filter === 'ALL') return true
    return classes.includes(CLASS_MAP[filter])
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND PLAN</p>
          <h1 className="tool-h1">US Ham Radio Band Plan</h1>
          <p className="tool-sub">
            Every US amateur band on one chart — segments by mode, license, and power. Pick your class to light up
            what&rsquo;s yours.
          </p>
        </header>

        <div className="bp-controls">
          <ChipGroup
            ariaLabel="License filter"
            options={[
              { key: 'ALL', label: 'ALL BANDS' },
              { key: 'TECHNICIAN', label: 'TECHNICIAN' },
              { key: 'GENERAL', label: 'GENERAL' },
              { key: 'EXTRA', label: 'EXTRA' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <ul className="bp-legend mono">
            {BAND_PLAN_LEGEND.map((l) => (
              <li key={l.key}>{l.label}</li>
            ))}
          </ul>
        </div>
        <p className="bp-filter-line">{FILTER_LINES[filter]}</p>

        <div className="card card--topbar">
          <div className="card__pad">
            <div className="bp-chart">
              {BAND_PLAN.map((row) => (
                <div key={row.band} className="bp-row">
                  <span className="bp-row__band mono">{row.band}</span>
                  <div className="bp-row__segs">
                    {row.segments.map((s, i) => (
                      <div
                        key={i}
                        className={`bp-seg mono ${lit(s.classes) ? 'bp-seg--lit' : 'bp-seg--dim'}`}
                        style={{ width: `${widthPct(row, s.lo, s.hi)}%` }}
                        title={`${fmtMHz(s.lo)} – ${fmtMHz(s.hi)} MHz · ${s.modes}`}
                      >
                        <span className="bp-seg__range">{fmtMHz(s.lo)}–{fmtMHz(s.hi)}</span>
                        <span className="bp-seg__modes">{s.modes}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <ul className="bp-notes">
              {BAND_PLAN_NOTES.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bp-print-row">
          <GateFlow
            label="Print this chart"
            tier="BASIC"
            eyebrow="PRINTABLE CHART"
            title="Print takes Basic"
            sentence="Basic prints the full band plan as a clean wall chart PDF — every segment, both feet and meters, US Letter and A4."
            cta="Upgrade to Basic"
            signin="Have Basic already? Sign in"
          />
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/ham-radio/frequencies/" className="tool-foot-link">
            Just starting? Read Frequencies 101 <span className="tool-foot-link__label">Frequencies →</span>
          </Link>
          <Link to="/calculators/dipole/" className="tool-foot-link">
            Building an antenna for your segment? <span className="tool-foot-link__label">Dipole calculator →</span>
          </Link>
        </footer>

        {filter === 'TECHNICIAN' ? (
          <div className="hub-bottom-bar">
            <p>Studying for a license? The bands open up the day you pass General.</p>
            <Link to="/practice-exam/general/" className="btn btn--outline btn--sm">
              Try a practice exam →
            </Link>
          </div>
        ) : null}
        {filter === 'ALL' ? (
          <div className="hub-bottom-bar">
            <p>Just starting? Frequencies 101 explains what all this means in plain English.</p>
            <Link to="/ham-radio/frequencies/" className="btn btn--outline btn--sm">
              Read Frequencies 101 →
            </Link>
          </div>
        ) : null}
      </div>
    </Layout>
  )
}
