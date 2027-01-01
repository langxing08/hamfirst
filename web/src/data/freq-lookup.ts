/**
 * 首屏频率查询器数据真源 · /ham-radio/frequencies 页面顶部工具（本站自建，无门控）
 * ------------------------------------------------------------
 * 全部数值派生自 band-plan.ts 的 BAND_PLAN 图表与 ham-bands.ts 的冻结判定表
 * （frequency-data-v1.md 口径），本文件不引入任何新频段/新功率数值。
 * 两条查询路径：
 *   1) lookupFrequency(mhz) —— 频率 → 命中波段 + 该点可用模式（与 determine() 细分段互证）
 *   2) planFor(license, mode) —— 执照等级 × 工具模式（VOICE/DIGITAL/MORSE）→ 全部开放段
 */
import { BAND_PLAN, type BandClass } from './band-plan'
import { determine, locate, type License, type Mode } from './ham-bands'

/* ---------- 工具模式（语音 / 数字 / 摩斯） ---------- */
export type ToolMode = 'VOICE' | 'DIGITAL' | 'MORSE'
export const TOOL_MODES: ToolMode[] = ['VOICE', 'DIGITAL', 'MORSE']

/** 工具模式 → ham-bands 定位器模式（TRY THESE 起点建议复用 locate 的冻结口径） */
const LOCATE_MODE: Record<ToolMode, Mode> = {
  VOICE: 'SSB',
  DIGITAL: 'FT8',
  MORSE: 'CW',
}

const LICENSE_RANK: Record<License, number> = { TECHNICIAN: 0, GENERAL: 1, EXTRA: 2 }
const CLASS_RANK: Record<BandClass, number> = { T: 0, G: 1, E: 2 }

/** 段对执照等级是否开放：高档继承低档全部段（BAND_PLAN classes 口径） */
export function openTo(classes: BandClass[], license: License): boolean {
  return classes.some((c) => CLASS_RANK[c] <= LICENSE_RANK[license])
}

/** ham-bands 判定表互证：取该段中点的细分模式串（BAND_PLAN 的 modes 串是展示简化，如 160 m 只标 CW） */
function fineModes(lo: number, hi: number): string {
  const det = determine((lo + hi) / 2)
  return det.kind === 'ok' && det.info ? det.info.modes.toUpperCase() : ''
}

/** BAND_PLAN 段是否支持工具模式（段 modes 串 + 细分互证；60 m 口径自 2026-02-13 起 = 5351.5–5366.5 kHz 连续子频段（General+，最大带宽 2.8 kHz、9.15 W ERP）+ 四条保留频道（100 W ERP），来源 https://www.arrl.org/60-meter-band） */
export function supportsMode(seg: { lo: number; hi: number; modes: string }, mode: ToolMode): boolean {
  const m = seg.modes.toUpperCase()
  if (m.includes('ALL')) return true
  const fine = m.includes('CW') || m.includes('USB') || m.includes('RTTY') ? fineModes(seg.lo, seg.hi) : ''
  const has = (token: string) => m.includes(token) || fine.includes(token)
  if (mode === 'MORSE') return m.includes('CW') || m.includes('USB')
  if (mode === 'DIGITAL') return has('RTTY') || has('DATA') || has('DIGITAL') || m.includes('USB')
  return has('SSB') || has('FM') || has('PHONE') || m.includes('USB')
}

/* ---------- 展示辅助 ---------- */
function fmtMhz(v: number): string {
  // 5.3515 这类四位小数的 60 m 频率保留四位，其余统一三位
  return Math.round(v * 10000) % 10 === 0 ? v.toFixed(3) : v.toFixed(4)
}

/** 摘掉段 modes 串里的等级标记（' · T' / ' · G'），保留模式与功率提示 */
function stripClassTokens(modes: string): string {
  const kept = modes
    .split('·')
    .map((s) => s.trim())
    .filter((s) => s !== '' && !/^[TGE]$/.test(s))
    .join(' · ')
  return kept === 'All' ? 'All modes' : kept
}

function minLicenseLabel(classes: BandClass[]): string {
  if (classes.includes('T')) return 'Technician and up'
  if (classes.includes('G')) return 'General and up'
  return 'Extra only'
}

/* ---------- 路径一：频率 → 波段 ---------- */
export interface FreqHit {
  band: string
  bandRange: string
  modes: string
  license: string
}

/** 频率 → 所在波段（BAND_PLAN 各段互不重叠，至多命中一段）；业余分配之外返回 null */
export function lookupFrequency(mhz: number): FreqHit | null {
  if (!Number.isFinite(mhz)) return null
  for (const row of BAND_PLAN) {
    for (const seg of row.segments) {
      if (mhz >= seg.lo && mhz <= seg.hi) {
        return {
          band: row.band,
          bandRange: `${fmtMhz(seg.lo)} – ${fmtMhz(seg.hi)} MHz`,
          modes: stripClassTokens(seg.modes),
          license: minLicenseLabel(seg.classes),
        }
      }
    }
  }
  return null
}

/* ---------- 路径二：执照 + 模式 → 开放段 ---------- */
export interface PlanSegment {
  band: string
  range: string
  modes: string
  license: string
}

export interface ToolPlan {
  license: License
  mode: ToolMode
  power: string
  segments: PlanSegment[]
  tryThese: { mhz: string; what: string }[]
}

/** 执照等级 × 工具模式 → 当前可用的全部段 + 起点建议（TRY THESE 复用 ham-bands locate） */
export function planFor(license: License, mode: ToolMode): ToolPlan {
  const segments: PlanSegment[] = []
  for (const row of BAND_PLAN) {
    for (const seg of row.segments) {
      if (!openTo(seg.classes, license)) continue
      if (!supportsMode(seg, mode)) continue
      segments.push({
        band: row.band,
        range: `${fmtMhz(seg.lo)} – ${fmtMhz(seg.hi)} MHz`,
        modes: stripClassTokens(seg.modes),
        license: minLicenseLabel(seg.classes),
      })
    }
  }
  const loc = locate(license, LOCATE_MODE[mode])
  return { license, mode, power: loc.power, segments, tryThese: loc.actionFreqs }
}
