import { useEffect, useMemo, useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SectionHead, GateFlow } from '../../components/ui/Tools'
import { CalcPageShell, CALC_LINKS, useFreq } from '../../components/calc/CalcShell'
import { rfExposure } from '@calc/rfExposure'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  CALC_LINKS.jpole,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  CALC_LINKS.groundPlane,
  CALC_LINKS.dipole,
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

const WHAT_THIS_MEANS = [
  { k: 'ALL CLEAR', v: 'At 10 m both tiers pass with wide margin — no access controls needed.' },
  { k: 'RULE OF THUMB', v: 'Doubling distance cuts power density to a quarter (1/R²).' },
  { k: 'TIME AVERAGING', v: '30-minute average for the public, 6 for controlled — duty cycle counts.' },
]

const FORMULA = [
  'S = P·G / 4πR² (OET-65 Eq. 3). 2.15 dBi = ×1.64 gain. 1 W/m² = 0.1 mW/cm².',
  'Limits are plane-wave equivalent power density; f in MHz (OET-65 Appendix A, Table 1).',
  'Far-field estimate — near the antenna it over-predicts, which errs on the safe side.',
  'FCC §97.13(c) evaluation thresholds (W): 160–40 m 500 · 30 m 425 · 20 m 225 · 17 m 125 · 15 m 100 · 12 m 75 · 10 m & VHF 50 · 70 cm 70.',
]

const MPE_ROWS = [
  ['30 – 300 MHz', '0.2 mW/cm²', '1.0 mW/cm²'],
  ['300 – 1500 MHz', 'f / 1500 mW/cm²', 'f / 300 mW/cm²'],
  ['1500 – 100,000 MHz', '1.0 mW/cm²', '5.0 mW/cm²'],
]

const ANTENNAS = [
  { key: 'dipole', label: 'Half-wave dipole · 2.15 dBi', gain: 2.15 },
  { key: 'iso', label: 'Isotropic · 0 dBi', gain: 0 },
  { key: 'yagi6', label: '6-el Yagi · 10 dBi', gain: 10 },
  { key: 'custom', label: 'Custom gain…', gain: 0 },
]

export function RfExposurePage() {
  useSEO('/calculators/rf-exposure/')
  const [power, setPower] = useState('100')
  const [rawFreq, setRawFreq] = useState('')
  const { mhz, error } = useFreq(rawFreq)
  const [antenna, setAntenna] = useState('dipole')
  const [customGain, setCustomGain] = useState('')
  const [distance, setDistance] = useState('10')

  const gainDbi = useMemo(() => {
    if (antenna === 'custom') {
      const n = Number(customGain)
      return Number.isFinite(n) ? n : 0
    }
    return ANTENNAS.find((a) => a.key === antenna)?.gain ?? 0
  }, [antenna, customGain])

  const p = Number(power)
  const r = Number(distance)
  const valid =
    mhz !== null && Number.isFinite(p) && p >= 1 && p <= 1500 && Number.isFinite(r) && r >= 0.5 && r <= 100

  const result = useMemo(
    () => (valid && mhz ? rfExposure(mhz, p, gainDbi, r) : null),
    [valid, mhz, p, gainDbi, r],
  )

  // 漏斗埋点：首次出结果 = task_complete（每次进页至多一次）；task_start 在输入卡 onChangeCapture 里发
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'rf_exposure')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="RF Exposure Check (FCC OET-65)"
        sub="Power, frequency, antenna, distance — get the MPE verdict for both limit tiers."
        related={RELATED}
        footerLinks={FOOT}
      >
        <div className="calc-grid">
          <div
            className="card card--topbar calc-input-card"
            onChangeCapture={() => {
              if (!startedRef.current) {
                startedRef.current = true
                trackToolEvent('task_start', 'rf_exposure')
              }
            }}
          >
            <div className="card__pad">
              <label className="calc-input-label mono" htmlFor="rf-power">
                POWER INTO ANTENNA (W)
              </label>
              <input
                id="rf-power"
                className="input input--mono calc-freq-input"
                inputMode="numeric"
                autoComplete="off"
                placeholder="100"
                value={power}
                onChange={(e) => setPower(e.target.value.replace(/[^\d]/g, ''))}
              />
              <p className="input-hint mono">1 – 1500 W</p>

              <label className="calc-input-label mono" htmlFor="rf-freq">
                FREQUENCY (MHZ)
              </label>
              <input
                id="rf-freq"
                className="input input--mono calc-freq-input"
                inputMode="decimal"
                autoComplete="off"
                placeholder="146.520"
                value={rawFreq}
                onChange={(e) => setRawFreq(e.target.value.replace(/[^\d.]/g, ''))}
              />
              {error ? (
                <p className="input-error mono" role="alert">
                  Enter a frequency between 0.1 and 1300 MHz
                </p>
              ) : (
                <p className="input-hint mono">0.1 – 1300 MHz</p>
              )}

              <label className="calc-input-label mono" htmlFor="rf-antenna">
                ANTENNA
              </label>
              <select
                id="rf-antenna"
                className="input input--mono calc-freq-input"
                value={antenna}
                onChange={(e) => setAntenna(e.target.value)}
              >
                {ANTENNAS.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label}
                  </option>
                ))}
              </select>
              {antenna === 'custom' ? (
                <>
                  <input
                    className="input input--mono calc-freq-input"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Gain in dBi"
                    value={customGain}
                    onChange={(e) => setCustomGain(e.target.value.replace(/[^\d.]/g, ''))}
                  />
                  <p className="input-hint mono">or enter a custom gain in dBi</p>
                </>
              ) : null}

              <label className="calc-input-label mono" htmlFor="rf-dist">
                DISTANCE TO PERSON (m)
              </label>
              <input
                id="rf-dist"
                className="input input--mono calc-freq-input"
                inputMode="decimal"
                autoComplete="off"
                placeholder="10"
                value={distance}
                onChange={(e) => setDistance(e.target.value.replace(/[^\d.]/g, ''))}
              />
              <p className="input-hint mono">0.5 – 100 m</p>
              <p className="calc-input-note mono">Results update as you type.</p>
            </div>
          </div>

          <div className="card readout-card">
            <div className="readout__bar mono">
              <span>COMPLIANCE READOUT</span>
              <span className="readout__status">STATUS: {result ? 'EVALUATED' : 'IDLE'}</span>
            </div>
            {result ? (
              <div className="rf-readout">
                <p className="rf-density mono">
                  POWER DENSITY AT {r} m: {result.sMwCm2.toFixed(3)} mW/cm²
                </p>
                <p className="rf-formula mono">S = {result.eirpW.toFixed(0)} W EIRP / 4πR²</p>
                <div className={`rf-tier ${result.uncontrolled.compliant ? 'rf-tier--pass' : 'rf-tier--fail'}`}>
                  <div>
                    <p className="rf-tier__name mono">GENERAL POPULATION / UNCONTROLLED</p>
                    <p className="rf-tier__nums mono">
                      limit {result.uncontrolled.sMwCm2.toFixed(3)} ·{' '}
                      {(result.uncontrolled.ratio * 100).toFixed(1)}% of limit
                    </p>
                  </div>
                  <span className="rf-tier__verdict mono">
                    {result.uncontrolled.compliant ? 'PASS' : 'EXCEEDS'}
                  </span>
                </div>
                <div className={`rf-tier ${result.controlled.compliant ? 'rf-tier--pass' : 'rf-tier--fail'}`}>
                  <div>
                    <p className="rf-tier__name mono">OCCUPATIONAL / CONTROLLED</p>
                    <p className="rf-tier__nums mono">
                      limit {result.controlled.sMwCm2.toFixed(3)} ·{' '}
                      {(result.controlled.ratio * 100).toFixed(1)}% of limit
                    </p>
                  </div>
                  <span className="rf-tier__verdict mono">
                    {result.controlled.compliant ? 'PASS' : 'EXCEEDS'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="readout__hint mono">Enter power, frequency, antenna and distance.</p>
            )}
          </div>
        </div>

        {result ? (
          <>
            <SectionHead title="WHAT THIS MEANS" />
            <div className="spec-grid spec-grid--3">
              {WHAT_THIS_MEANS.map((w) => (
                <div key={w.k} className="spec-row">
                  <p className="spec-row__k mono">{w.k}</p>
                  <p className="spec-row__v">{w.v}</p>
                </div>
              ))}
            </div>
            <div className="rf-export" onClick={() => trackToolEvent('export', 'rf_exposure')}>
              <GateFlow
                label="Export compliance report"
                tier="PRO"
                eyebrow="COMPLIANCE REPORT"
                title="Export takes Pro"
                sentence="PDF with the numbers and limits above."
                cta="Upgrade to Pro"
                signin="Have Pro already? Sign in"
              />
            </div>
          </>
        ) : null}

        <SectionHead title="FORMULA & HOW IT WORKS — FCC OET-65" />
        <ol className="formula-list formula-list--numbered">
          {FORMULA.map((f, i) => (
            <li key={i} className="formula-item">
              <span className="formula-item__num mono">{i + 1}.</span>
              <p className="formula-item__lead">{f}</p>
            </li>
          ))}
        </ol>

        <SectionHead title="MPE LIMITS — FCC OET-65 TABLE 1 (EXCERPT)" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>FREQUENCY</th>
                  <th>GENERAL POPULATION / UNCONTROLLED</th>
                  <th>OCCUPATIONAL / CONTROLLED</th>
                </tr>
              </thead>
              <tbody>
                {MPE_ROWS.map((r) => (
                  <tr key={r[0]}>
                    <td className="mono">{r[0]}</td>
                    <td className="mono">{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Plane-wave equivalent. Averaging time 30 min (uncontrolled) / 6 min (controlled).
              Source: FCC OET Bulletin 65, Edition 97-01, Appendix A.
            </p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
