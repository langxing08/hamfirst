import { useEffect, useMemo, useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { GateFlow } from '../../components/ui/Tools'
import {
  CalcPageShell,
  FrequencyCard,
  Readout,
  useFreq,
  CALC_LINKS,
  FREQ_MIN,
  FREQ_MAX,
  fmtM,
} from '../../components/calc/CalcShell'
import { dipole } from '@calc/dipole'
import { ftToM } from '@calc/units'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  CALC_LINKS.jpole,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  CALC_LINKS.groundPlane,
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  {
    href: '/practice-exam/technician/',
    label: 'license exam simulator',
    lead: 'New to ham radio? Try the',
  },
]

const FORMULA_ITEMS = [
  {
    lead: 'L (ft) = 468 / f (MHz) — each leg = 234 / f',
    body: 'The free-space half wave is 492 / f. Real wire ends add capacitance — the end effect — so a practical dipole is about 5% shorter: 468 / f.',
  },
  {
    lead: 'Cut long, then trim:',
    body: "raise the antenna, measure SWR, trim both legs equally a little at a time. You can add wire back only with a splice.",
  },
  {
    lead: 'Feed the center with 50 Ω coax through a 1:1 current balun.',
    body: 'Height above ground shifts both resonance and feed impedance.',
  },
]

export function DipolePage() {
  useSEO('/calculators/dipole/')
  const [raw, setRaw] = useState('')
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? dipole(mhz) : null), [mhz])
  const waveFt = mhz ? 984 / mhz : null

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'dipole')
    }
  }, [result])

  return (
    <Layout>
      <CalcPageShell
        title="Dipole Antenna Calculator"
        sub="Enter a frequency — get total length, each leg, and a cut list."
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
                trackToolEvent('task_start', 'dipole')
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
            emptyHint="Enter a frequency to see dipole dimensions."
            cells={[
              {
                label: 'TOTAL LENGTH',
                ft: result ? result.totalFt.toFixed(2) : '—',
                m: result ? `(${result.totalM.toFixed(2)} m)` : '',
                sub: 'HALF-WAVE RES.',
              },
              {
                label: 'EACH LEG (×2)',
                ft: result ? result.legFt.toFixed(2) : '—',
                m: result ? `(${result.legM.toFixed(2)} m)` : '',
                sub: 'QUARTER-WAVE SEG.',
              },
              {
                label: 'WAVELENGTH λ',
                ft: waveFt ? waveFt.toFixed(2) : '—',
                m: waveFt ? `(${fmtM(ftToM(waveFt))} m)` : '',
                sub: 'FREE-SPACE λ₀',
              },
            ]}
          />
        </div>

        {result ? (
          <section className="cutlist card card--topbar">
            <div className="card__pad">
              <div className="cutlist__head mono">
                <span>CUTTING LIST</span>
                <span className="cutlist__f">f = {mhz!.toFixed(3)} MHz</span>
              </div>
              <table className="spec-table">
                <thead>
                  <tr>
                    <th>PART</th>
                    <th>CUT</th>
                    <th>NOTE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Antenna wire — cut 2</td>
                    <td className="mono">
                      {(result.legFt * 1.05).toFixed(2)} ft ({(result.legM * 1.05).toFixed(2)} m) each
                    </td>
                    <td>includes 5% trim allowance</td>
                  </tr>
                  <tr>
                    <td>1:1 current balun</td>
                    <td className="mono">at feedpoint</td>
                    <td>recommended for coax feed</td>
                  </tr>
                  <tr>
                    <td>Center + end insulators</td>
                    <td className="mono">1 + 2</td>
                    <td>tie-off points</td>
                  </tr>
                  <tr>
                    <td>Feedline</td>
                    <td className="mono">50 Ω coax (RG-58 / RG-8X)</td>
                    <td>length = run to shack</td>
                  </tr>
                </tbody>
              </table>
              <div className="cutlist__actions" onClick={() => trackToolEvent('export', 'dipole')}>
                <GateFlow
                  label="Print cutting list"
                  tier="BASIC"
                  eyebrow="PRINTABLE CUT LIST"
                  title="Print takes Basic"
                  sentence="Basic prints this list as a clean one-page PDF — full parts, cuts, and notes, US Letter and A4."
                  cta="Upgrade to Basic"
                  signin="Have Basic already? Sign in"
                />
                <p className="cutlist__note mono">Print keeps the full list.</p>
              </div>
            </div>
          </section>
        ) : null}

        <p className="trim-note">Cut long, then trim to lowest SWR — you can&rsquo;t add wire back.</p>

        <SectionHead title="FORMULA & HOW IT WORKS" />
        <ol className="formula-list">
          {FORMULA_ITEMS.map((f, i) => (
            <li key={i} className="formula-item">
              <p className="formula-item__lead">{f.lead}</p>
              <p className="formula-item__body">{f.body}</p>
            </li>
          ))}
        </ol>
      </CalcPageShell>
    </Layout>
  )
}
