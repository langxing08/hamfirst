import { useEffect, useMemo, useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import {
  CalcPageShell,
  FrequencyCard,
  Readout,
  useFreq,
  CALC_LINKS,
  FREQ_MIN,
  FREQ_MAX,
} from '../../components/calc/CalcShell'
import { jPole } from '@calc/jPole'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.dipole,
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  CALC_LINKS.groundPlane,
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

const DIMENSIONS = [
  { k: 'OVERALL', v: '≈ 0.75 λ tall — the λ/2 radiator sits on top of the λ/4 matching stub.' },
  { k: 'RADIATOR (λ/2)', v: '468 / f feet — the tall side that radiates.' },
  { k: 'MATCHING SECTION (λ/4)', v: "234 / f feet — the J's parallel leg, matched not radiating." },
  { k: 'FEEDPOINT', v: 'Start λ/40 up from the stub base, then slide for lowest SWR.' },
]

const FORMULA = [
  'Radiator (ft) = 468 / f (MHz); matching section = 234 / f (K7MEM).',
  'Feed the two legs about λ/40 above the bottom — 2.01 in at 146.520 MHz — then adjust for 1:1 SWR (M0UKD).',
  'Element spacing is not critical; 45 mm is common on 2 m. Lengthen the stub to pull resonance down.',
]

const MATRIX = [
  ['10m · 28.400', '16.48 ft', '8.24 ft', '10.3 in'],
  ['6m · 52.525', '8.91 ft', '4.46 ft', '5.6 in'],
  ['2m · 146.520', '3.19 ft', '1.60 ft', '2.01 in'],
  ['1.25m · 222.000', '2.11 ft', '1.05 ft', '1.33 in'],
  ['70cm · 446.000', '1.05 ft', '0.52 ft', '0.66 in'],
  ['33cm · 902.000', '0.52 ft', '0.26 ft', '0.33 in'],
  ['23cm · 1296.000', '0.36 ft', '0.18 ft', '0.23 in'],
  ['13cm · 2304.000', '0.20 ft', '0.10 ft', '0.13 in'],
]

export function JPolePage() {
  useSEO('/calculators/j-pole/')
  const [raw, setRaw] = useState('')
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? jPole(mhz) : null), [mhz])

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'j_pole')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="J-Pole Antenna Calculator"
        sub="Enter a frequency — get the radiator, matching section, and feedpoint height."
        related={RELATED}
        footerLinks={FOOT}
      >
        <div className="calc-grid">
          <FrequencyCard
            value={raw}
            onChange={(v) => {
              setRaw(v)
              if (!startedRef.current) {
                startedRef.current = true
                trackToolEvent('task_start', 'j_pole')
              }
            }}
            clean={(v) => v.replace(/[^\d.]/g, '')}
            extra={
              error ? (
                <p className="input-error mono" role="alert">
                  Enter a frequency between {FREQ_MIN} and {FREQ_MAX} MHz
                </p>
              ) : null
            }
          />
          <Readout
            active={!!result}
            resonant={!!result}
            emptyHint="Enter a frequency to see J-pole dimensions."
            cells={[
              {
                label: 'RADIATOR (λ/2)',
                ft: result ? result.halfWaveSectionFt.toFixed(2) : '—',
                m: result ? `(${result.halfWaveSectionM.toFixed(2)} m)` : '',
                sub: '468 / f',
              },
              {
                label: 'MATCHING SECTION (λ/4)',
                ft: result ? result.quarterMatchSectionFt.toFixed(2) : '—',
                m: result ? `(${result.quarterMatchSectionM.toFixed(2)} m)` : '',
                sub: '234 / f',
              },
              {
                label: 'FEEDPOINT ABOVE BASE',
                ft: result ? result.feedpointFromBottomIn.toFixed(2) : '—',
                m: '',
                unit: 'in',
                sub: 'λ/40 — starting point',
              },
              {
                label: 'ELEMENT SPACING',
                ft: result ? '45' : '—',
                m: '',
                unit: 'mm',
                sub: 'not critical · 45 mm on 2 m',
              },
            ]}
          />
        </div>

        <SectionHead title="DIMENSIONS" />
        <div className="spec-grid spec-grid--2">
          {DIMENSIONS.map((r) => (
            <div key={r.k} className="spec-row">
              <p className="spec-row__k mono">{r.k}</p>
              <p className="spec-row__v">{r.v}</p>
            </div>
          ))}
        </div>

        <SectionHead title="FORMULA & HOW IT WORKS" />
        <ol className="formula-list formula-list--numbered">
          {FORMULA.map((f, i) => (
            <li key={i} className="formula-item">
              <span className="formula-item__num mono">0{i + 1}.</span>
              <p className="formula-item__lead">{f}</p>
            </li>
          ))}
        </ol>

        <SectionHead title="COMMON BAND SIZES — REFERENCE MATRIX" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>RADIATOR (λ/2)</th>
                  <th>MATCHING (λ/4)</th>
                  <th>FEEDPOINT</th>
                </tr>
              </thead>
              <tbody>
                {MATRIX.map((r) => (
                  <tr key={r[0]}>
                    <td className="mono">{r[0]}</td>
                    <td className="mono">{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                    <td className="mono">{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">468 / f and 234 / f; feedpoint λ/40 = 295.2 / f inches. Slide the feed for best SWR.</p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
