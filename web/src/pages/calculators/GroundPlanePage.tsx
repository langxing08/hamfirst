import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import {
  FrequencyCard,
  Readout,
  useFreq,
  CALC_LINKS,
  FREQ_MIN,
  FREQ_MAX,
} from '../../components/calc/CalcShell'
import { groundPlane } from '@calc/groundPlane'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

const RELATED = [
  CALC_LINKS.dipole,
  CALC_LINKS.invertedV,
  CALC_LINKS.efhw,
  CALC_LINKS.jpole,
  { href: CALC_LINKS.quarterWave.href, label: 'Quarter-wave vertical' },
  { href: CALC_LINKS.rf.href, label: 'RF exposure' },
  { href: CALC_LINKS.coax.href, label: 'Coax loss' },
]

const FOOT = [
  { href: '/ham-radio/band-plan/', label: 'band plan', lead: 'See where your frequency sits —' },
  { href: '/practice-exam/technician/', label: 'license exam simulator', lead: 'New to ham radio? Try the' },
]

// growth 2026-12-21（strat-2026-12-21-03d25720）：删除与 quarter-wave-vertical 重复的四个小标题
// （GROUND RADIALS / FORMULA & HOW IT WORKS / COMMON BAND SIZES / RELATED CALCULATORS），
// 换成本页独有四节：45° 折角阻抗推导 / 146.520 剪裁清单 / 35Ω 平板地网高驻波修正 / 地网根数与架高 FAQ。
// RELATED 小标题由 CalcPageShell 全站渲染（CalcShell 不在本任务可写范围），本页按同版式类名直接渲染
// related chips 与页脚链接：链接一条不少，仅去掉与其页重复的标题。
const DERIVATION =
  'Why does a 45° bend turn 35 Ω into 50 Ω? With the radials level, they mirror the radiator like a perfect ground, and the feed point sees the classic ground-plane resistance of ~35 Ω. Tilt the radials downward and part of that return current stops mirroring and starts radiating in series with the element, so feed resistance climbs toward the ~72 Ω of a half-wave dipole in free space. The climb from ~35 Ω toward ~72 Ω crosses 50 Ω near a 45° droop — which is why the bend angle, not the element length, is the matching control on a ground plane.'

const DROOP = [
  {
    k: '0° — RADIALS FLAT',
    v: 'A level radial set acts as the mirror: feed impedance sits near 35 Ω, and 50 Ω coax reads roughly 1.4:1 SWR.',
  },
  {
    k: '45° — THE COAX MATCH',
    v: 'Halfway down, resistance has climbed to about 50 Ω — an almost perfect coax match with no tuner and nothing left to cut.',
  },
  {
    k: '90° — RADIALS STRAIGHT DOWN',
    v: 'Fully dropped radials keep pushing the feed point up toward ~72 Ω; past 45° there is little left to gain on 50 Ω feed.',
  },
]

const CUTLIST = [
  ['1', 'Radiator — the vertical element', '1.60 ft · 19.2 in', '48.7 cm', '234 / 146.520 — start about 1/4 in (6 mm) long, trim for lowest SWR'],
  ['4', 'Radials — droop each to 45°', '1.68 ft · 20.2 in', '51.2 cm', '246 / 146.520 — cut as-is, space them 90° apart'],
  ['1', 'SO-239 chassis connector', '—', '—', 'radiator to the center pin; radials to the four flange holes, then bent down'],
]

const MISTAKE = [
  {
    k: 'WHAT YOU SEE',
    v: 'The radials were built level — a plate-style ground plane — and SWR sits near 1.4:1 on 50 Ω coax no matter how the element is trimmed. A ~35 Ω feed against 50 Ω coax gives 50 / 35 ≈ 1.4.',
  },
  {
    k: 'WHY IT HAPPENS',
    v: 'A ~35 Ω feed is a healthy ground plane, not a broken antenna. The mismatch is geometry: flat radials hold the resistance at the ground-plane value, and no element length moves 35 Ω to 50 Ω.',
  },
  {
    k: 'THE FIX',
    v: 'Bend all four radials down toward 45° and watch SWR fall toward 1:1 — droop angle is the impedance control. Re-trim the element only if resonance itself has drifted.',
  },
]

const FAQ = [
  {
    q: 'How many radials does a ground plane need?',
    a: 'Four when it is elevated. The ground plane is the elevated form of the vertical: one radiator plus four quarter-wave radials drooping 45°, each resonant in clear air. Mount the same antenna at ground level and the rule flips — 16 radials is the floor and 32–60 lying on the soil is the goal, because earth losses replace the clear-air mirror.',
  },
  {
    q: 'How high should I mount it?',
    a: 'Clear and high — a ground plane never touches the ground. Get the radiator above nearby rooflines and keep metallic objects at least a radial length away from all four radials; on 2 m, 15–20 ft of mast beats 5 ft. The ground in ground plane is the four radials, not the soil.',
  },
]

export function GroundPlanePage() {
  useSEO('/calculators/ground-plane/')
  const [raw, setRaw] = useState('')
  const { mhz, error } = useFreq(raw)
  const result = useMemo(() => (mhz ? groundPlane(mhz) : null), [mhz])

  // 漏斗埋点：首次输入频率 = task_start（onChange 里发）；首次出结果 = task_complete（每次进页各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!completedRef.current && result) {
      completedRef.current = true
      trackToolEvent('task_complete', 'ground_plane')
    }
  }, [result])

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">TOOLS — CALCULATORS</p>
          <h1 className="tool-h1">Ground Plane Antenna Calculator</h1>
          <p className="tool-sub">Enter a frequency — get the radiator and the four drooping radials.</p>
        </header>

        {/* 输入在上、答案在下：320×568 与桌面端输入均可见，读出面板始终位于工具下方 */}
        <div>
          <FrequencyCard
            value={raw}
            onChange={(v) => {
              setRaw(v)
              if (!startedRef.current) {
                startedRef.current = true
                trackToolEvent('task_start', 'ground_plane')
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
            emptyHint="Enter a frequency to see ground-plane dimensions."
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
                label: 'RADIALS NEEDED',
                ft: result ? '4' : '—',
                m: '',
                sub: 'elevated · drooping',
              },
              {
                label: 'DROOP ANGLE',
                ft: result ? '45°' : '—',
                m: '',
                sub: '45° for ~50 Ω',
              },
            ]}
          />
        </div>

        <SectionHead title="WHY THE 45° BEND — FROM ~35 Ω TO ≈50 Ω" />
        <div className="bp-quick-answer">
          <p>{DERIVATION}</p>
        </div>
        <div className="spec-grid spec-grid--3">
          {DROOP.map((d) => (
            <div key={d.k} className="spec-row">
              <p className="spec-row__k mono">{d.k}</p>
              <p className="spec-row__v">{d.v}</p>
            </div>
          ))}
        </div>

        <SectionHead title="CUT LIST — 2M GROUND PLANE AT 146.520 MHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>QTY</th>
                  <th>PART</th>
                  <th>LENGTH (FT · IN)</th>
                  <th>METRIC</th>
                  <th>CUT NOTE</th>
                </tr>
              </thead>
              <tbody>
                {CUTLIST.map((r) => (
                  <tr key={r[1]}>
                    <td className="mono">{r[0]}</td>
                    <td>{r[1]}</td>
                    <td className="mono">{r[2]}</td>
                    <td className="mono">{r[3]}</td>
                    <td>{r[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Radiator = 234 / f, radial = 246 / f. Cut the element long and trim; the radials go in at full length.
            </p>
          </div>
        </div>

        <SectionHead title="COMMON MISTAKE — 35 Ω PLATE GROUND PLANE, HIGH SWR" />
        <div className="spec-grid spec-grid--3">
          {MISTAKE.map((m) => (
            <div key={m.k} className="spec-row">
              <p className="spec-row__k mono">{m.k}</p>
              <p className="spec-row__v">{m.v}</p>
            </div>
          ))}
        </div>

        <SectionHead title="GROUND-PLANE FAQ — RADIAL COUNT & MOUNTING HEIGHT" />
        <div className="bp-faq-grid">
          {FAQ.map((f) => (
            <div key={f.q} className="bp-faq-item">
              <p className="bp-faq-item__q">{f.q}</p>
              <p className="bp-faq-item__a">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="related-chips">
          {RELATED.map((r) => (
            <Link key={r.href} to={r.href} className="related-chip mono">
              {r.label} →
            </Link>
          ))}
        </div>
        <footer className="tool-foot-links">
          {FOOT.map((l) => (
            <Link key={l.href + l.label} to={l.href} className="tool-foot-link">
              {l.lead} <span className="tool-foot-link__label">{l.label} →</span>
            </Link>
          ))}
        </footer>
      </div>
    </Layout>
  )
}
