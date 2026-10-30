/**
 * 传播页数据：Band Board 13 行 / 太阳数字 3 卡 / 各牌照推荐行
 * R5.15 冻结值（pr1/pr2/pr3 MCP 屏幕）。上线时由 /api/propagation（R7 契约）
 * 返回同构 JSON 覆盖；此处为静态兜底真源，保证无后端时页面完整可用。
 */

export type BandState = 'OPEN' | 'FAIR' | 'CLOSED'

export interface BandBoardRow {
  band: string
  state: BandState
  why: string
}

export const BAND_BOARD: BandBoardRow[] = [
  { band: '160m', state: 'FAIR', why: 'Static high after dark; best just before sunrise.' },
  { band: '80m', state: 'OPEN', why: 'The evening regional band - steady within 500 miles tonight.' },
  { band: '60m', state: 'FAIR', why: 'Short-range and quiet; fine for a local chat after work.' },
  { band: '40m', state: 'OPEN', why: 'Carries across the continent day and night right now.' },
  { band: '30m', state: 'FAIR', why: 'Steady for CW and digital on mid-distance paths.' },
  { band: '20m', state: 'OPEN', why: "Quiet sun and strong daylight - worldwide paths at midday." },
  { band: '17m', state: 'OPEN', why: 'A calmer copy of 20m with room to breathe.' },
  { band: '15m', state: 'FAIR', why: 'Builds late morning; check again after lunch.' },
  { band: '12m', state: 'CLOSED', why: "Needs a stronger sun than today's - check tomorrow." },
  { band: '10m', state: 'OPEN', why: 'Open and lively - daytime skip in both directions.' },
  { band: '6m', state: 'OPEN', why: 'A short-skip opening is running - openings this strong are rare.' },
  { band: '2m', state: 'FAIR', why: 'Local coverage is normal; coastal paths perk up at dawn.' },
  { band: '70cm', state: 'CLOSED', why: 'Line-of-sight only - repeaters and satellites, no skip.' },
]

export const BOARD_UPDATED = 'Updated every 30 min.'

export interface SolarNumber {
  label: string
  value: string
  note: string
}

export const SOLAR_NUMBERS: SolarNumber[] = [
  { label: 'SOLAR FLUX', value: '142', note: "The sun's radio energy. Higher numbers carry the upper bands farther." },
  { label: 'K-INDEX', value: '2', note: "Earth's magnetic wobble right now. Low and quiet is what you want." },
  { label: 'A-INDEX', value: '6', note: "Today's magnetic restlessness totaled up. Small means calm bands." },
]

export interface LicenseGoRow {
  band: string
  state: BandState
  why: string
  startHere?: boolean
}

export const TECH_GO_ROWS: LicenseGoRow[] = [
  { band: '10m', state: 'OPEN', why: 'Your one HF band, and it\'s wide open - voice works between 28.300 and 28.500 MHz right now.', startHere: true },
  { band: '6m', state: 'OPEN', why: 'Single hops across the country while the opening runs.' },
  { band: '2m', state: 'FAIR', why: 'Normal repeater range; simplex works hilltop to hilltop.' },
]

export const TECH_GO_FOOTNOTE = 'Everything above 50 MHz is yours too - 70 cm is quiet today.'

export const GENERAL_GO_ROWS: LicenseGoRow[] = [
  { band: '20m', state: 'OPEN', why: 'Open worldwide at midday - start here.', startHere: true },
  { band: '40m', state: 'OPEN', why: 'The after-dark continental band.' },
  { band: '15m', state: 'FAIR', why: 'Improving; worth a check after lunch.' },
  { band: '6m', state: 'OPEN', why: "An opening is running - don't miss it." },
]

export const GENERAL_GO_FOOTNOTE =
  'General and Extra work the full board above - Extra adds 160 m, 60 m and the low ends.'

/** /api/propagation 实际返回体（src/api/propagation.ts R8.4 实现，R9.1 对齐） */
export interface SolarIndicesPayload {
  sfi: number | null
  kIndex: number | null
  aIndex: number | null
  fetchedAt: string
}

export interface BandConditionPayload {
  band: string
  state: 'Open' | 'Fair' | 'Closed'
  reason: string
}

export interface PropagationApiPayload {
  fetched_at: string | null
  indices: SolarIndicesPayload | null
  bands: BandConditionPayload[] | null
  cached?: boolean
  stale?: boolean
  degraded?: boolean
  notice?: string
}
