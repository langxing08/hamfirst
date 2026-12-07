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
import { quarterWave } from '@calc/quarterWave'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.dipole,
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  CALC_LINKS.jpole,
  CALC_LINKS.groundPlane,
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

const RADIALS = [
  { k: 'ELEVATED', v: '3 or 4 quarter-wave radials are enough — each is a resonant element in clear air.' },
  {
    k: 'GROUND-MOUNTED',
    v: '16 or more, ideally 32–60; more and longer beats fewer and shorter (ARRL / ON4UN).',
  },
  {
    k: 'LENGTH',
    v: 'Radials are a full free-space quarter wave, about 5% longer than the radiator — 246 / f.',
  },
]

const FORMULA = [
  "Radiator (ft) = 234 / f (MHz) — the ARRL quarter-wave constant, half of the dipole's 468.",
  'Each radial = 246 / f — a free-space quarter wave, no end-effect shortening, ≈5% longer than the radiator.',
  'Cut long, then trim the radiator for lowest SWR; the radials mostly set the impedance.',
]

const SIZES = [
  ['160m · 1.900', '123.16 ft', '129.47 ft'],
  ['80m · 3.750', '62.40 ft', '65.60 ft'],
  ['40m · 7.150', '32.73 ft', '34.41 ft'],
  ['20m · 14.200', '16.48 ft', '17.32 ft'],
  ['15m · 21.300', '10.99 ft', '11.55 ft'],
  ['10m · 28.400', '8.24 ft', '8.66 ft'],
  ['6m · 52.525', '4.46 ft', '4.68 ft'],
  ['2m · 146.520', '1.60 ft', '1.68 ft'],
]

export function QuarterWavePage() {
  useSEO('/calculators/quarter-wave-vertical/')
  const [raw, setRaw] = useState('')
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? quarterWave(mhz) : null), [mhz])

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'quarter_wave_vertical')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="Quarter-Wave Vertical Calculator"
        sub="Enter a frequency — get the radiator and radial length."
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
                trackToolEvent('task_start', 'quarter_wave_vertical')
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
            emptyHint="Enter a frequency to see vertical dimensions."
            cells={[
              {
                label: 'RADIATOR (λ/4)',
                ft: result ? result.radiatorFt.toFixed(2) : '—',
                m: result ? `(${result.radiatorM.toFixed(2)} m)` : '',
                sub: '234 / f',
              },
              {
                label: 'EACH RADIAL',
                ft: result ? result.radialFt.toFixed(2) : '—',
                m: result ? `(${result.radialM.toFixed(2)} m)` : '',
                sub: '246 / f · ≈5% longer',
              },
              {
                label: 'ELEVATED SET',
                ft: result ? '3–4' : '—',
                m: '',
                sub: 'radials',
              },
              {
                label: 'GROUND SET',
                ft: result ? '16 or more' : '—',
                m: '',
                sub: 'ideally 32–60',
              },
            ]}
          />
        </div>

        <SectionHead title="GROUND RADIALS" />
        <div className="spec-grid spec-grid--3">
          {RADIALS.map((r) => (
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

        <SectionHead title="COMMON BAND SIZES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>RADIATOR (λ/4)</th>
                  <th>EACH RADIAL</th>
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
            <p className="table-note mono">
              Radiator 234 / f, radial 246 / f. Elevated: 4 radials; ground-mounted: 16+.
            </p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
