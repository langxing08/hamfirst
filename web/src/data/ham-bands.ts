/**
 * 频率簇数据真源 · 数值冻结自 frequency-data-v1.md（R5.5 定案，t_ffdf405c）
 * US/ARRL 口径（ Technician 起步讲法）；页面展示一律以本文件为源，禁止散落硬编码。
 */

export type License = 'TECHNICIAN' | 'GENERAL' | 'EXTRA'

export const LICENSES: License[] = ['TECHNICIAN', 'GENERAL', 'EXTRA']

/* ---------- YOUR BANDS（P1 固定 10 行：Technician 视角） ---------- */
export interface YourBandRow {
  band: string
  range: string
  allowed: string
  modes: string
  note: string
}

export const YOUR_BANDS_TECH: YourBandRow[] = [
  { band: '160 m', range: '—', allowed: '—', modes: '—', note: 'Not available to Technician.' },
  { band: '80 m', range: '3.525 – 3.600 MHz', allowed: '200 W PEP', modes: 'CW, RTTY, Data', note: 'CW only — no voice.' },
  { band: '75 m', range: '—', allowed: '—', modes: '—', note: 'Not available to Technician.' },
  { band: '60 m', range: '5.3305 – 5.4035 MHz', allowed: '100 W ERP', modes: 'CW, USB, Data', note: '5 fixed channels.' },
  { band: '40 m', range: '7.025 – 7.125 MHz', allowed: '200 W PEP', modes: 'CW, RTTY, Data', note: 'CW only — no voice.' },
  { band: '30 m', range: '—', allowed: '—', modes: '—', note: 'Not available to Technician.' },
  { band: '20 m', range: '14.025 – 14.150 MHz', allowed: '200 W PEP', modes: 'CW, RTTY, Data', note: 'CW only — no voice.' },
  { band: '17 m', range: '—', allowed: '—', modes: '—', note: 'Not available to Technician.' },
  { band: '15 m', range: '21.025 – 21.200 MHz', allowed: '200 W PEP', modes: 'CW, RTTY, Data', note: 'CW only — no voice.' },
  { band: '10 m', range: '28.000 – 28.500 MHz', allowed: '200 W PEP', modes: 'CW, RTTY, Data, SSB', note: 'Voice allowed 28.300+' },
]

/* ---------- CAN I OPERATE HERE · 判定表 ---------- */
export interface SegmentInfo {
  segment: string
  license: string
  modes: string
  power: string
  note: string
  /** 冻结展示用：命中行复述频点（MHz） */
  mhz?: number
}

/** 2m/70cm/6m/10m 细分段 + 各波段默认段；输入命中即返回该段信息 */
const SEGMENTS: (SegmentInfo & { lo: number; hi: number })[] = [
  // —— 2m ——
  { lo: 144.0, hi: 144.1, segment: '144.000 – 144.100 MHz', license: 'Technician and up', modes: 'CW', power: 'Up to 1,500 W PEP', note: 'Weak-signal CW. All license classes.' },
  { lo: 144.1, hi: 146.61, segment: '144.100 – 146.610 MHz', license: 'Technician and up', modes: 'FM, CW, Digital', power: 'Up to 1,500 W PEP', note: 'Simplex and repeater inputs. All license classes.' },
  { lo: 146.52, hi: 146.53, segment: '146.520 MHz', license: 'Technician and up', modes: 'FM simplex', power: 'Up to 1,500 W PEP', note: 'National FM calling — move off to chat.' },
  { lo: 146.61, hi: 146.99, segment: '146.610 – 146.970 MHz', license: 'Technician and up', modes: 'FM repeater (output)', power: 'Up to 1,500 W PEP', note: 'Repeater outputs. Inputs 600 kHz below.' },
  { lo: 147.0, hi: 147.4, segment: '147.000 – 147.390 MHz', license: 'Technician and up', modes: 'FM repeater (output)', power: 'Up to 1,500 W PEP', note: 'Repeater outputs. Inputs 600 kHz above.' },
  // —— 70cm ——
  { lo: 420.0, hi: 450.0, segment: '420.000 – 450.000 MHz', license: 'Technician and up', modes: 'FM, CW, Digital, ATV', power: 'Up to 1,500 W PEP', note: 'Simplex and repeaters, all classes.' },
  { lo: 446.0, hi: 446.1, segment: '446.000 MHz', license: 'Technician and up', modes: 'FM simplex', power: 'Up to 1,500 W PEP', note: 'National 70 cm calling.' },
  // —— 6m ——
  { lo: 50.0, hi: 54.0, segment: '50.000 – 54.000 MHz', license: 'Technician and up', modes: 'CW, SSB, FM, Digital', power: 'Up to 1,500 W PEP', note: 'The "magic band" — all classes, all modes.' },
  // —— 10m ——
  { lo: 28.0, hi: 28.3, segment: '28.000 – 28.300 MHz', license: 'Technician and up', modes: 'CW, RTTY, Data', power: '200 W PEP (Technician)', note: 'Technician CW/data segment.' },
  { lo: 28.3, hi: 28.5, segment: '28.300 – 28.500 MHz', license: 'Technician and up', modes: 'SSB voice', power: '200 W PEP (Technician)', note: 'Technician SSB voice segment.' },
  { lo: 28.5, hi: 29.7, segment: '28.500 – 29.700 MHz', license: 'General and up', modes: 'SSB, FM, Digital', power: 'Up to 1,500 W PEP', note: 'Full 10 m — Technician stops at 28.500.' },
  // —— HF CW 段（Tech） ——
  { lo: 3.525, hi: 3.6, segment: '3.525 – 3.600 MHz', license: 'Technician and up', modes: 'CW, RTTY, Data', power: '200 W PEP (Technician)', note: '80 m CW — Tech window inside General sub-band.' },
  { lo: 7.025, hi: 7.125, segment: '7.025 – 7.125 MHz', license: 'Technician and up', modes: 'CW, RTTY, Data', power: '200 W PEP (Technician)', note: '40 m CW — Tech window inside General sub-band.' },
  { lo: 14.025, hi: 14.15, segment: '14.025 – 14.150 MHz', license: 'Technician and up', modes: 'CW, RTTY, Data', power: '200 W PEP (Technician)', note: '20 m CW — Tech window inside General sub-band.' },
  { lo: 21.025, hi: 21.2, segment: '21.025 – 21.200 MHz', license: 'Technician and up', modes: 'CW, RTTY, Data', power: '200 W PEP (Technician)', note: '15 m CW — Tech window inside General sub-band.' },
  // —— 60m ——
  { lo: 5.3305, hi: 5.4035, segment: '5.3305 – 5.4035 MHz', license: 'Technician and up', modes: 'CW, USB, Data', power: '100 W ERP', note: '5 fixed channels, USB only.' },
  // —— General/Extra 主段（供判定完整性） ——
  { lo: 1.8, hi: 2.0, segment: '1.800 – 2.000 MHz', license: 'Extra and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '160 m topband.' },
  { lo: 3.5, hi: 4.0, segment: '3.500 – 4.000 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '80/75 m — Tech holds 3.525–3.600 CW.' },
  { lo: 7.0, hi: 7.3, segment: '7.000 – 7.300 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '40 m — Tech holds 7.025–7.125 CW.' },
  { lo: 10.1, hi: 10.15, segment: '10.100 – 10.150 MHz', license: 'General and up', modes: 'CW, RTTY, Data', power: '200 W PEP', note: '30 m — no voice, 200 W cap.' },
  { lo: 14.0, hi: 14.35, segment: '14.000 – 14.350 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '20 m — Tech holds CW window.' },
  { lo: 18.068, hi: 18.168, segment: '18.068 – 18.168 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '17 m WARC band.' },
  { lo: 21.0, hi: 21.45, segment: '21.000 – 21.450 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '15 m — Tech holds CW window.' },
  { lo: 24.89, hi: 24.99, segment: '24.890 – 24.990 MHz', license: 'General and up', modes: 'CW, SSB, Digital', power: 'Up to 1,500 W PEP', note: '12 m WARC band.' },
  { lo: 29.7, hi: 30.0, segment: '—', license: '—', modes: '—', power: '—', note: '' }, // 占位：30.0+ 非业余
]

export interface DeterminerResult {
  kind: 'ok' | 'error'
  mhz: number
  info?: SegmentInfo
  /** error 态：最近的可用段（升序展示） */
  nearest?: { band: string; range: string }[]
}

export function determine(mhzRaw: number): DeterminerResult {
  const f = mhzRaw
  if (!Number.isFinite(f)) return { kind: 'error', mhz: f, nearest: FALLBACK_NEAREST }
  const hit = SEGMENTS.filter((s) => f >= s.lo && f <= s.hi && s.segment !== '—')
  if (hit.length) {
    // 精确小段优先（范围窄者胜，如 146.520 命中 calling 行）
    hit.sort((a, b) => a.hi - a.lo - (b.hi - b.lo))
    const s = hit[0]
    return {
      kind: 'ok',
      mhz: f,
      info: {
        segment: s.segment,
        license: s.license,
        modes: s.modes,
        power: s.power,
        note: s.note,
        mhz: f,
      },
    }
  }
  return { kind: 'error', mhz: f, nearest: FALLBACK_NEAREST }
}

const FALLBACK_NEAREST: { band: string; range: string }[] = [
  { band: '2 m', range: '144.000 – 148.000 MHz' },
  { band: '10 m', range: '28.000 – 29.700 MHz' },
  { band: '40 m', range: '7.000 – 7.300 MHz' },
]

/* ---------- WHERE SHOULD I OPERATE · license × mode ---------- */
export type Mode = 'FT8' | 'CW' | 'SSB' | 'FM'
export const MODES: Mode[] = ['FT8', 'CW', 'SSB', 'FM']

export interface LocatorResult {
  power: string
  segments: { mhz: string; where: string }[]
  actionFreqs: { mhz: string; what: string }[]
}

const LOCATOR: Record<License, Partial<Record<Mode, LocatorResult>>> = {
  TECHNICIAN: {
    FT8: {
      power: '200 W PEP',
      segments: [
        { mhz: '3.573 – 3.580 MHz', where: '80 m FT8' },
        { mhz: '7.074 – 7.078 MHz', where: '40 m FT8' },
        { mhz: '21.074 – 21.080 MHz', where: '15 m FT8' },
      ],
      actionFreqs: [
        { mhz: '7.074 MHz', what: '40 m — most active' },
        { mhz: '21.074 MHz', what: '15 m — opens by day' },
        { mhz: '146.100 MHz', what: '2 m FT8 (via USB)' },
      ],
    },
    CW: {
      power: '200 W PEP',
      segments: [
        { mhz: '3.525 – 3.600 MHz', where: '80 m CW' },
        { mhz: '7.025 – 7.125 MHz', where: '40 m CW' },
        { mhz: '21.025 – 21.200 MHz', where: '15 m CW' },
      ],
      actionFreqs: [
        { mhz: '7.030 MHz', what: 'QRP watering hole' },
        { mhz: '21.060 MHz', what: '15 m slow CW' },
        { mhz: '50.100 MHz', what: '6 m CW beacon edge' },
      ],
    },
    SSB: {
      power: '200 W PEP',
      segments: [
        { mhz: '28.300 – 28.500 MHz', where: '10 m SSB' },
      ],
      actionFreqs: [
        { mhz: '28.400 MHz', what: '10 m SSB calling' },
        { mhz: '50.125 MHz', what: '6 m SSB' },
        { mhz: '52.525 MHz', what: '6 m FM calling' },
      ],
    },
    FM: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '146.520 MHz', where: '2 m simplex' },
        { mhz: '446.000 MHz', where: '70 cm simplex' },
        { mhz: '52.525 MHz', where: '6 m calling' },
      ],
      actionFreqs: [
        { mhz: '146.520 MHz', what: '2 m calling — start here' },
        { mhz: '446.000 MHz', what: '70 cm calling' },
        { mhz: 'Local repeater', what: '146.610–146.970 outputs' },
      ],
    },
  },
  GENERAL: {
    FT8: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '3.573 – 3.580 MHz', where: '80 m FT8' },
        { mhz: '7.074 – 7.078 MHz', where: '40 m FT8' },
        { mhz: '14.074 – 14.078 MHz', where: '20 m FT8' },
      ],
      actionFreqs: [
        { mhz: '14.074 MHz', what: '20 m — worldwide' },
        { mhz: '7.074 MHz', what: '40 m — day and night' },
        { mhz: '10.136 MHz', what: '30 m FT8' },
      ],
    },
    CW: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '3.500 – 3.600 MHz', where: '80 m CW' },
        { mhz: '7.000 – 7.125 MHz', where: '40 m CW' },
        { mhz: '14.000 – 14.100 MHz', where: '20 m CW' },
      ],
      actionFreqs: [
        { mhz: '14.060 MHz', what: '20 m QRP' },
        { mhz: '7.030 MHz', what: '40 m QRP' },
        { mhz: '10.106 MHz', what: '30 m CW' },
      ],
    },
    SSB: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '3.900 – 4.000 MHz', where: '75 m SSB' },
        { mhz: '7.175 – 7.300 MHz', where: '40 m SSB' },
        { mhz: '14.225 – 14.350 MHz', where: '20 m SSB' },
      ],
      actionFreqs: [
        { mhz: '14.300 MHz', what: '20 m mobile net' },
        { mhz: '7.200 MHz', what: '40 m workhorse' },
        { mhz: '3.885 MHz', what: '75 m regional' },
      ],
    },
    FM: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '146.520 MHz', where: '2 m simplex' },
        { mhz: '446.000 MHz', where: '70 cm simplex' },
        { mhz: '29.500 – 29.700 MHz', where: '10 m FM' },
      ],
      actionFreqs: [
        { mhz: '146.520 MHz', what: '2 m calling — start here' },
        { mhz: '446.000 MHz', what: '70 cm calling' },
        { mhz: '29.600 MHz', what: '10 m FM calling' },
      ],
    },
  },
  EXTRA: {
    FT8: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '3.573 – 3.580 MHz', where: '80 m FT8' },
        { mhz: '7.074 – 7.078 MHz', where: '40 m FT8' },
        { mhz: '14.074 – 14.078 MHz', where: '20 m FT8' },
        { mhz: '21.074 – 21.080 MHz', where: '15 m FT8' },
      ],
      actionFreqs: [
        { mhz: '14.074 MHz', what: '20 m — worldwide' },
        { mhz: '50.313 MHz', what: '6 m FT8 magic band' },
        { mhz: '10.136 MHz', what: '30 m FT8' },
      ],
    },
    CW: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '1.800 – 2.000 MHz', where: '160 m CW' },
        { mhz: '3.500 – 3.600 MHz', where: '80 m CW' },
        { mhz: '7.000 – 7.125 MHz', where: '40 m CW' },
      ],
      actionFreqs: [
        { mhz: '1.810 MHz', what: '160 m topband' },
        { mhz: '14.060 MHz', what: '20 m QRP' },
        { mhz: '50.100 MHz', what: '6 m CW edge' },
      ],
    },
    SSB: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '1.900 – 2.000 MHz', where: '160 m SSB' },
        { mhz: '3.850 – 4.000 MHz', where: '75 m SSB' },
        { mhz: '14.150 – 14.350 MHz', where: '20 m SSB' },
      ],
      actionFreqs: [
        { mhz: '14.300 MHz', what: '20 m mobile net' },
        { mhz: '3.885 MHz', what: '75 m regional' },
        { mhz: '1.900 MHz', what: '160 m winter' },
      ],
    },
    FM: {
      power: 'Up to 1,500 W PEP',
      segments: [
        { mhz: '146.520 MHz', where: '2 m simplex' },
        { mhz: '446.000 MHz', where: '70 cm simplex' },
        { mhz: '29.500 – 29.700 MHz', where: '10 m FM' },
      ],
      actionFreqs: [
        { mhz: '146.520 MHz', what: '2 m calling — start here' },
        { mhz: '446.000 MHz', what: '70 cm calling' },
        { mhz: '29.600 MHz', what: '10 m FM calling' },
      ],
    },
  },
}

export function locate(license: License, mode: Mode): LocatorResult {
  return LOCATOR[license][mode]!
}
