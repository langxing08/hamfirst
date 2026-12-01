import { useEffect, useMemo, useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead } from '../../components/ui/Tools'
import {
  CalcPageShell,
  FrequencyCard,
  Readout,
  useFreq,
  CALC_LINKS,
  FREQ_MIN,
  FREQ_MAX,
} from '../../components/calc/CalcShell'
import { invertedV } from '@calc/invertedV'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.dipole,
  CALC_LINKS.efhw,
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

const APEX = [70, 80, 90, 100, 110]

const FORMULA = [
  'Each leg (ft) = 234 / f (MHz) — the dipole\'s 468 / f halved; the angle makes legs run 2–6% longer than a flat dipole.',
  'Span = 2·L·sin(θ/2), drop = L·cos(θ/2) — plain geometry from the apex angle.',
  'One support, not two: at a 90° apex the feed impedance sits near 50 Ω (a flat dipole is ~70 Ω), so 50 Ω coax matches well. Keep the apex 70–110°.',
]

const VS = [
  { k: 'ONE SUPPORT', v: 'Only the center mast needs height; the ends drop toward ground.' },
  { k: 'IMPEDANCE', v: 'Folding the legs lowers ~70 Ω toward ~50 Ω at 90° — an easier coax match.' },
  { k: 'PATTERN', v: 'The figure-8 rounds out — closer to all-round coverage than a flat dipole.' },
]

const SIZES = [
  ['160m · 1.900', '123.16 ft', '174.17 ft', '87.09 ft'],
  ['80m · 3.750', '62.40 ft', '88.25 ft', '44.12 ft'],
  ['40m · 7.150', '32.73 ft', '46.28 ft', '23.14 ft'],
  ['20m · 14.200', '16.48 ft', '23.30 ft', '11.65 ft'],
  ['15m · 21.300', '10.99 ft', '15.54 ft', '7.77 ft'],
  ['10m · 28.400', '8.24 ft', '11.65 ft', '5.83 ft'],
  ['6m · 52.525', '4.46 ft', '6.30 ft', '3.15 ft'],
  ['2m · 146.520', '1.60 ft', '2.26 ft', '1.13 ft'],
]

export function InvertedVPage() {
  useSEO('/calculators/inverted-v/')
  const [raw, setRaw] = useState('')
  const [apex, setApex] = useState(90)
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? invertedV(mhz, apex) : null), [mhz, apex])

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'inverted_v')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="Inverted-V Antenna Calculator"
        sub="Enter a frequency and apex angle — get leg length, span, and drop."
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
                trackToolEvent('task_start', 'inverted_v')
              }
            }}
            clean={(v) => v.replace(/[^\d.]/g, '')}
            extra={
              <>
                {error ? (
                  <p className="input-error mono" role="alert">
                    Enter a frequency between {FREQ_MIN} and {FREQ_MAX} MHz
                  </p>
                ) : null}
                <label className="calc-input-label mono" htmlFor="calc-apex">
                  APEX ANGLE (°)
                </label>
                <input
                  id="calc-apex"
                  className="input input--mono calc-freq-input"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="90"
                  value={apex}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(/[^\d]/g, ''))
                    setApex(Number.isFinite(n) ? n : 0)
                  }}
                />
                <div className="calc-presets">
                  <ChipGroup
                    size="sm"
                    ariaLabel="Apex angle presets"
                    options={APEX.map((a) => ({ key: String(a), label: `${a}°` }))}
                    value={String(apex)}
                    onChange={(k) => setApex(Number(k))}
                  />
                </div>
                <p className="input-hint mono">60 – 120° · 90° typical</p>
              </>
            }
          />
          <Readout
            active={!!result}
            resonant={!!result}
            emptyHint="Enter a frequency to see inverted-V dimensions."
            cells={[
              {
                label: 'EACH LEG (×2)',
                ft: result ? result.legFt.toFixed(2) : '—',
                m: result ? `(${result.legM.toFixed(2)} m)` : '',
                sub: '234 / f · 2–6% longer than a flat dipole',
              },
              {
                label: 'SPAN (END-TO-END)',
                ft: result ? result.spanFt.toFixed(2) : '—',
                m: result ? `(${result.spanM.toFixed(2)} m)` : '',
                sub: '2·L·sin(θ/2)',
              },
              {
                label: 'APEX DROP',
                ft: result ? result.apexDropFt.toFixed(2) : '—',
                m: result ? `(${result.apexDropM.toFixed(2)} m)` : '',
                sub: 'L·cos(θ/2)',
              },
              {
                label: 'TRIM START',
                ft: result ? `${result.trimStartFt.toFixed(2)} – ${result.trimEndFt.toFixed(2)} ft` : '—',
                m: '',
                sub: 'cut long, then trim',
              },
            ]}
          />
        </div>

        <SectionHead title="VS A FLAT DIPOLE" />
        <div className="spec-grid spec-grid--3">
          {VS.map((r) => (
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

        <SectionHead title="COMMON BAND SIZES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>EACH LEG (×2)</th>
                  <th>SPAN</th>
                  <th>DROP</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((r) => (
                  <tr key={r[0]}>
                    <td className="mono">{r[0]}</td>
                    <td className="mono">{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                    <td className="mono">{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Values at a 90° apex. Trim 2–6% longer than a flat dipole, then tune to lowest SWR.
            </p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
