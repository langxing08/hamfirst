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
import { efhw } from '@calc/efhw'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.dipole,
  CALC_LINKS.invertedV,
  CALC_LINKS.jpole,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  CALC_LINKS.groundPlane,
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

const FORMULA = [
  'Radiator (ft) = 468 / f (MHz) — free-space 492 / f minus ~5% end effect.',
  'Feed at the end presents 2,000–3,000 Ω, so a 49:1 transformer (64:1 for ~3,200 Ω) matches 50 Ω coax.',
  'Add a ~0.05 λ counterpoise — 6.83 ft at 7.2 MHz — or let 15–20 ft of coax braid serve, choked before it enters the shack.',
]

const TRANSFORMER = [
  { k: '49:1', v: 'The usual box: turns a 2,000–3,000 Ω feedpoint end down to 50 Ω coax.' },
  { k: '64:1', v: "Use when the wire's end impedance runs nearer 3,200 Ω." },
  {
    k: 'HIGH VOLTAGE',
    v: 'The far end is a voltage maximum — keep it out of reach and well insulated.',
  },
]

const VF_NOTE = {
  k: 'COAX VELOCITY FACTOR — NOT FOR THE WIRE',
  v: 'A quarter-wave of solid-PE coax (RG-58 / RG-213, VF 0.66) is 0.66 × 246 / f. That factor is for cable sections only — never for antenna wire.',
}

const SIZES = [
  ['160m · 1.900', '246.32 ft', '25.89 ft'],
  ['80m · 3.750', '124.80 ft', '13.12 ft'],
  ['40m · 7.150', '65.45 ft', '6.88 ft'],
  ['20m · 14.200', '32.96 ft', '3.46 ft'],
  ['15m · 21.300', '21.97 ft', '2.31 ft'],
  ['10m · 28.400', '16.48 ft', '1.73 ft'],
  ['6m · 52.525', '8.91 ft', '0.94 ft'],
  ['2m · 146.520', '3.19 ft', '0.34 ft'],
]

export function EfhwPage() {
  useSEO('/calculators/efhw/')
  const [raw, setRaw] = useState('')
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? efhw(mhz) : null), [mhz])

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'efhw')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="End-Fed Half-Wave (EFHW) Calculator"
        sub="Enter a frequency — get radiator length, counterpoise, and the match ratio."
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
                trackToolEvent('task_start', 'efhw')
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
            emptyHint="Enter a frequency to see EFHW dimensions."
            cells={[
              {
                label: 'RADIATOR (λ/2)',
                ft: result ? result.radiatorFt.toFixed(2) : '—',
                m: result ? `(${result.radiatorM.toFixed(2)} m)` : '',
                sub: '468 / f — same constant as a dipole',
              },
              {
                label: 'COUNTERPOISE (0.05 λ)',
                ft: result ? result.counterpoiseFt.toFixed(2) : '—',
                m: result ? `(${result.counterpoiseM.toFixed(2)} m)` : '',
                sub: 'or 15–20 ft coax braid + choke',
              },
              {
                label: 'MATCH RATIO',
                ft: result ? result.transformer : '—',
                m: '',
                sub: '49:1 for 2,000–3,000 Ω · 64:1 near 3,200 Ω',
                // 数值非英尺：借用 cell 结构展示比率
              },
            ]}
          />
        </div>

        <SectionHead title="MATCHING TRANSFORMER" />
        <div className="spec-grid spec-grid--3">
          {TRANSFORMER.map((r) => (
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
              <span className="formula-item__num mono">0{i + 1}</span>
              <p className="formula-item__lead">{f}</p>
            </li>
          ))}
        </ol>

        <div className="vf-note card">
          <div className="card__pad">
            <p className="vf-note__k mono">{VF_NOTE.k}</p>
            <p className="vf-note__v">{VF_NOTE.v}</p>
          </div>
        </div>

        <SectionHead title="COMMON BAND SIZES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>RADIATOR</th>
                  <th>COUNTERPOISE (0.05 λ)</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((r) => (
                  <tr key={r[0]}>
                    <td className="mono">{r[0]}</td>
                    <td className="mono">{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">Radiator 468 / f. Trim the far end only, after the transformer is up.</p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
