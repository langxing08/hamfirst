/**
 * 计算器页共享壳：eyebrow / H1 / 副题 / 输入卡（FREQUENCY + 预设 chips）/
 * INSTRUMENT READOUT 读出面板（STATUS: IDLE→ACTIVE / RESONANT）/ Related / 页脚链接。
 * 数值计算全部走 @calc 共享模块（R8.4），本壳只管版式。
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useImeInput } from '../../lib/ime'
import { ChipGroup, SectionHead, TierBadge } from '../ui/Tools'

export const FREQ_PRESETS: { key: string; label: string }[] = [
  { key: '1.900', label: '160m · 1.900' },
  { key: '3.750', label: '80m · 3.750' },
  { key: '7.150', label: '40m · 7.150' },
  { key: '10.125', label: '30m · 10.125' },
  { key: '14.200', label: '20m · 14.200' },
  { key: '18.130', label: '17m · 18.130' },
  { key: '21.300', label: '15m · 21.300' },
  { key: '28.400', label: '10m · 28.400' },
  { key: '52.525', label: '6m · 52.525' },
  { key: '146.520', label: '2m · 146.520' },
  { key: '446.000', label: '70cm · 446.000' },
]

export const FREQ_MIN = 0.1
export const FREQ_MAX = 1300

export function parseFreq(v: string): number | null {
  const n = Number(v)
  if (!v.trim() || !Number.isFinite(n)) return null
  if (n < FREQ_MIN || n > FREQ_MAX) return null
  return n
}

export const CALC_LINKS = {
  dipole: { href: '/calculators/dipole/', label: 'Dipole Antenna Calculator' },
  invertedV: { href: '/calculators/inverted-v/', label: 'Inverted-V Antenna Calculator' },
  efhw: { href: '/calculators/efhw/', label: 'EFHW Antenna Calculator' },
  jpole: { href: '/calculators/j-pole/', label: 'J-Pole Antenna Calculator' },
  quarterWave: { href: '/calculators/quarter-wave-vertical/', label: 'Quarter-Wave Vertical Calculator' },
  groundPlane: { href: '/calculators/ground-plane/', label: 'Ground Plane Antenna Calculator' },
  rf: { href: '/calculators/rf-exposure/', label: 'RF Exposure Calculator' },
  coax: { href: '/calculators/coax-loss/', label: 'Coax Loss Calculator' },
}

/** 单位换算（@calc/units）：英尺↔米，保留 2 位 */
import { ftToM, mToFt } from '@calc/units'
export { ftToM, mToFt }

export function fmtFt(ft: number): string {
  return ft.toFixed(2)
}
export function fmtM(m: number): string {
  return m.toFixed(2)
}

export function CalcPageShell(props: {
  title: string
  sub: string
  inputLabel?: string
  /** 额外输入（如 inverted-v 顶夹角） */
  extraInputs?: ReactNode
  children: ReactNode
  /** 页面 hero 下的第一块说明（可选） */
  freqNote?: string
  related: { href: string; label: string }[]
  footerLinks: { href: string; label: string; lead: string }[]
}) {
  return (
    <div className="page page--tool">
      <header className="tool-hero">
        <p className="eyebrow-tag mono">TOOLS — CALCULATORS</p>
        <h1 className="tool-h1">{props.title}</h1>
        <p className="tool-sub">{props.sub}</p>
      </header>
      {props.children}
      <SectionHead title="RELATED CALCULATORS" />
      <div className="related-chips">
        {props.related.map((r) => (
          <Link key={r.href} to={r.href} className="related-chip mono">
            {r.label} →
          </Link>
        ))}
      </div>
      <footer className="tool-foot-links">
        {props.footerLinks.map((l) => (
          <Link key={l.href + l.label} to={l.href} className="tool-foot-link">
            {l.lead} <span className="tool-foot-link__label">{l.label} →</span>
          </Link>
        ))}
      </footer>
    </div>
  )
}

/** 频率输入卡：label + input + 11 波段预设 chips（v3 冻结集） */
export function FrequencyCard(props: {
  value: string
  onChange: (v: string) => void
  note?: string
  extra?: ReactNode
  clean?: (v: string) => string
}) {
  const ime = useImeInput({ clean: props.clean })
  // 外部预设点击 → 直接写入受控值
  useEffect(() => {
    ime.setValue(props.value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.value])
  return (
    <div className="card card--topbar calc-input-card">
      <div className="card__pad">
        <label className="calc-input-label mono" htmlFor="calc-freq">
          FREQUENCY (MHZ)
        </label>
        <input
          id="calc-freq"
          className="input input--mono calc-freq-input"
          inputMode="decimal"
          autoComplete="off"
          placeholder="146.520"
          value={ime.value}
          {...ime.imeProps}
          onChange={(e) => {
            ime.imeProps.onChange(e)
            props.onChange(e.target.value)
          }}
        />
        {props.extra}
        <div className="calc-presets">
          <ChipGroup
            size="sm"
            ariaLabel="Ham band presets"
            options={FREQ_PRESETS.map((p) => ({ key: p.key, label: p.label }))}
            value={FREQ_PRESETS.some((p) => p.key === props.value) ? props.value : ''}
            onChange={(k) => props.onChange(k)}
          />
        </div>
        <p className="calc-input-note mono">{props.note ?? 'Results update as you type.'}</p>
      </div>
    </div>
  )
}

/** 读出面板：INSTRUMENT READOUT + STATUS + 若干读出格 */
export function Readout(props: {
  active: boolean
  resonant?: boolean
  cells: { label: string; ft: string; m: string; sub?: string; unit?: string }[]
  emptyHint?: string
  statusOverride?: string
}) {
  const status = props.statusOverride ?? (props.resonant ? 'RESONANT' : props.active ? 'ACTIVE' : 'IDLE')
  return (
    <div className="card readout-card">
      <div className="readout__bar mono">
        <span>INSTRUMENT READOUT</span>
        <span className={`readout__status ${status === 'IDLE' ? 'readout__status--idle' : ''}`}>
          STATUS: {status}
        </span>
      </div>
      <div className="readout__grid">
        {props.cells.map((c) => (
          <div key={c.label} className="readout-cell">
            <p className="readout-cell__label mono">{c.label}</p>
            <p className="readout-cell__ft mono">
              {c.ft}
              {c.ft !== '—' && c.unit !== '' ? (
                <span className="readout-cell__unit"> {c.unit ?? 'ft'}</span>
              ) : null}
            </p>
            {c.sub ? <p className="readout-cell__sub mono">{c.sub}</p> : <p className="readout-cell__m mono">{c.m}</p>}
          </div>
        ))}
      </div>
      {!props.active && props.emptyHint ? (
        <p className="readout__hint mono">{props.emptyHint}</p>
      ) : null}
    </div>
  )
}

/** 带徽标的动作行（Print cutting list [BASIC] 等），由页面用 GateFlow 组合 */
export function GatedActionNote({ text, badge }: { text: string; badge?: 'BASIC' | 'PRO' }) {
  return (
    <p className="gated-note mono">
      {text} {badge ? <TierBadge tier={badge} /> : null}
    </p>
  )
}

/** 频率解析 hook：输入串 → {raw, mhz, error} */
export function useFreq(raw: string) {
  return useMemo(() => {
    if (!raw.trim()) return { mhz: null as number | null, error: false }
    const n = parseFreq(raw)
    return { mhz: n, error: n === null }
  }, [raw])
}
