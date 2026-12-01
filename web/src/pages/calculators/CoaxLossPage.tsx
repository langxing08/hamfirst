import { useEffect, useMemo, useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SectionHead, GateFlow, TierBadge } from '../../components/ui/Tools'
import { CalcPageShell, CALC_LINKS, FREQ_PRESETS } from '../../components/calc/CalcShell'
import { ChipGroup } from '../../components/ui/Tools'
import { coaxLoss } from '@calc/coaxLoss'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const CABLES = ['RG-174', 'RG-58', 'RG-8X', 'RG-213', 'LMR-195', 'LMR-240', 'LMR-400', 'LMR-600']

const RELATED = [
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  CALC_LINKS.jpole,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  CALC_LINKS.groundPlane,
  CALC_LINKS.dipole,
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

const FORMULA = [
  'Line loss (dB) = attenuation per 100 ft × length / 100. Power at antenna = P × 10^(−loss/10).',
  'Attenuation values are manufacturer datasheet points: Belden 8216 / 9201 / 9258 / 8267, Times Microwave LMR-195 / 240 / 400 / 600.',
  'Between datasheet points the tool interpolates on log-log axes — flagged on every interpolated number.',
]

const ANCHORS: [string, string, string][] = [
  ['RG-174', '5.8', '31.0'],
  ['RG-58', '2.5', '13.7'],
  ['RG-8X', '2.1', '10.7'],
  ['RG-213', '1.3', '7.6'],
  ['LMR-195', '2.5', '11.1'],
  ['LMR-240', '1.7', '7.6'],
  ['LMR-400', '0.9', '3.9'],
  ['LMR-600', '0.5', '2.5'],
]

export function CoaxLossPage() {
  useSEO('/calculators/coax-loss/')
  const [cable, setCable] = useState('LMR-600')
  const [lengthFt, setLengthFt] = useState('100')
  const [freq, setFreq] = useState('146.520')

  const f = Number(freq)
  const L = Number(lengthFt)
  const valid = Number.isFinite(f) && f >= 1 && f <= 1500 && Number.isFinite(L) && L >= 1 && L <= 1000

  const result = useMemo(() => (valid ? coaxLoss(cable, f, L, 100) : null), [valid, cable, f, L])

  const comparison = useMemo(() => {
    if (!valid) return []
    return CABLES.map((c) => ({ c, r: coaxLoss(c, f, L, 100) })).sort((a, b) => a.r.lossDb - b.r.lossDb)
  }, [valid, f, L])

  // 漏斗埋点：首次出结果 = task_complete（每次进页至多一次）；task_start 在输入卡 onChangeCapture 里发
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'coax_loss')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="Coax Loss Calculator"
        sub="Pick a cable, length, and frequency — see the dB burned in the feedline and the watts that arrive."
        related={RELATED}
        footerLinks={FOOT}
      >
        <div className="calc-grid">
          <div
            className="card card--topbar calc-input-card"
            onChangeCapture={() => {
              if (!startedRef.current) {
                startedRef.current = true
                trackToolEvent('task_start', 'coax_loss')
              }
            }}
          >
            <div className="card__pad">
              <label className="calc-input-label mono" htmlFor="cx-cable">
                CABLE
              </label>
              <select
                id="cx-cable"
                className="input input--mono calc-freq-input"
                value={cable}
                onChange={(e) => setCable(e.target.value)}
              >
                {CABLES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <p className="input-hint mono">RG-174 · RG-58 · RG-8X · RG-213 · LMR-195 · LMR-240 · LMR-400 · LMR-600</p>

              <label className="calc-input-label mono" htmlFor="cx-len">
                LENGTH (FT)
              </label>
              <input
                id="cx-len"
                className="input input--mono calc-freq-input"
                inputMode="numeric"
                autoComplete="off"
                placeholder="100"
                value={lengthFt}
                onChange={(e) => setLengthFt(e.target.value.replace(/[^\d]/g, ''))}
              />
              <p className="input-hint mono">1 - 1000 ft</p>

              <label className="calc-input-label mono" htmlFor="cx-freq">
                FREQUENCY (MHZ)
              </label>
              <input
                id="cx-freq"
                className="input input--mono calc-freq-input"
                inputMode="decimal"
                autoComplete="off"
                placeholder="146.520"
                value={freq}
                onChange={(e) => setFreq(e.target.value.replace(/[^\d.]/g, ''))}
              />
              <p className="input-hint mono">1 - 1500 MHz</p>

              <div className="calc-presets">
                <ChipGroup
                  size="sm"
                  ariaLabel="Ham band presets"
                  options={FREQ_PRESETS.map((p) => ({ key: p.key, label: p.label }))}
                  value={FREQ_PRESETS.some((p) => p.key === freq) ? freq : ''}
                  onChange={(k) => setFreq(k)}
                />
              </div>
              <p className="calc-input-note mono">Results update as you type.</p>
            </div>
          </div>

          <div className="card readout-card">
            <div className="readout__bar mono">
              <span>FEEDLINE READOUT</span>
              <span className="readout__status">STATUS: {result ? 'ACTIVE' : 'IDLE'}</span>
            </div>
            {result ? (
              <div className="cx-readout">
                <div className="cx-cell">
                  <p className="readout-cell__label mono">ATTENUATION</p>
                  <p className="readout-cell__ft mono">
                    {result.attenuationDbPer100ft.toFixed(2)} dB
                    <span className="readout-cell__unit" />
                  </p>
                  <p className="readout-cell__sub mono">
                    per 100 ft at {result.frequencyMHz.toFixed(3)} MHz ·{' '}
                    {result.clamped ? 'clamped at datasheet edge' : 'interpolated'}
                  </p>
                </div>
                <div className="cx-cell">
                  <p className="readout-cell__label mono">LINE LOSS</p>
                  <p className="readout-cell__ft mono">
                    {result.lossDb.toFixed(2)} dB
                    <span className="readout-cell__unit" />
                  </p>
                  <p className="readout-cell__sub mono">{L} ft run</p>
                </div>
                <div className="cx-cell">
                  <p className="readout-cell__label mono">POWER AT ANTENNA</p>
                  <p className="readout-cell__ft mono">
                    {result.powerAtAntennaW?.toFixed(1)} W
                    <span className="readout-cell__unit" />
                  </p>
                  <p className="readout-cell__sub mono">
                    of 100 W PEP · {result.remainingPercent ? (100 - result.remainingPercent).toFixed(0) : 0}% lost in
                    the line
                  </p>
                </div>
              </div>
            ) : (
              <p className="readout__hint mono">Pick a cable, length and frequency.</p>
            )}
          </div>
        </div>

        {result ? (
          <>
            <SectionHead title={`SAME RUN, OTHER CABLES — ${result.frequencyMHz.toFixed(3)} MHz · ${L} FT · 100 W IN`} />
            <div className="card card--topbar">
              <div className="card__pad">
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>CABLE</th>
                      <th>DB</th>
                      <th>W DELIVERED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map(({ c, r }) => (
                      <tr key={c} className={c === cable ? 'cx-row--on' : ''}>
                        <td className="mono">{c}</td>
                        <td className="mono">{r.lossDb.toFixed(2)}</td>
                        <td className="mono">{r.powerAtAntennaW?.toFixed(1)} W</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="table-note mono">Interpolated to {result.frequencyMHz.toFixed(3)} MHz from datasheet points.</p>
              </div>
            </div>

            <div className="cx-extras">
              <div className="cx-extra card">
                <div className="card__pad">
                  <p className="cx-extra__k mono">
                    FEEDLINE PLANNER <TierBadge tier="PRO" />
                  </p>
                  <p className="cx-extra__v">
                    Compare full shack runs — radio, amplifier, tuner, multiple cables at once.
                  </p>
                  <div className="cx-extra__cta">
                    <GateFlow
                      label="Open the planner"
                      tier="PRO"
                      eyebrow="FEEDLINE PLANNER"
                      title="The planner takes Pro"
                      sentence="Compare full shack runs — radio, amplifier, tuner, multiple cables at once."
                      cta="Upgrade to Pro"
                      signin="Have Pro already? Sign in"
                    />
                  </div>
                </div>
              </div>
              <div className="cx-extra card">
                <div className="card__pad">
                  <p className="cx-extra__k mono">
                    SAVE THIS RUN <TierBadge tier="BASIC" />
                  </p>
                  <p className="cx-extra__v">Keeps cable, length and frequency.</p>
                  <div className="cx-extra__cta" onClick={() => trackToolEvent('export', 'coax_loss')}>
                    <GateFlow
                      label="Save this run"
                      tier="BASIC"
                      eyebrow="SAVED RUNS"
                      title="Saving takes Basic"
                      sentence="Keep cable, length and frequency — your runs sync across devices."
                      cta="Upgrade to Basic"
                      signin="Have Basic already? Sign in"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : null}

        <SectionHead title="FORMULA & HOW IT WORKS" />
        <ol className="formula-list formula-list--numbered">
          {FORMULA.map((f, i) => (
            <li key={i} className="formula-item">
              <span className="formula-item__num mono">{i + 1}.</span>
              <p className="formula-item__lead">{f}</p>
            </li>
          ))}
        </ol>

        <SectionHead title="DATASHEET ANCHORS — DB PER 100 FT" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>CABLE</th>
                  <th>50 MHZ</th>
                  <th>900 MHZ</th>
                </tr>
              </thead>
              <tbody>
                {ANCHORS.map((r) => (
                  <tr key={r[0]}>
                    <td className="mono">{r[0]}</td>
                    <td className="mono">{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Nominal attenuation at VSWR 1.0. Sources: Belden techdata 8216 / 9201 / 9258 / 8267; Times Microwave
              LMR-195 / 240 / 400 / 600 datasheets.
            </p>
          </div>
        </div>
      </CalcPageShell>
    </Layout>
  )
}
