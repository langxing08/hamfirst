/**
 * Band Plan 图表 + 深挖卡 + 2m/70cm 段表 + 钱包卡文案
 * 数值冻结自 frequency-data-v1.md / f 系 MCP 屏幕（R5.5–R5.10）
 */

export type BandClass = 'T' | 'G' | 'E'

export interface BandSegment {
  lo: number
  hi: number
  modes: string
  classes: BandClass[]
}

export interface BandPlanRow {
  band: string
  /** 行内刻度总跨度（MHz），用于分段宽度近似比例 */
  span: number
  segments: BandSegment[]
}

/** 13 行图表：ALL/TECHNICIAN/GENERAL/EXTRA 三态共用（classes 决定过滤态高亮） */
export const BAND_PLAN: BandPlanRow[] = [
  {
    band: '160 m',
    span: 0.2,
    segments: [
      { lo: 1.8, hi: 2.0, modes: 'CW', classes: ['E'] },
    ],
  },
  {
    band: '80/75 m',
    span: 0.5,
    segments: [
      { lo: 3.525, hi: 3.6, modes: 'CW · T', classes: ['T', 'G', 'E'] },
      { lo: 3.6, hi: 3.8, modes: 'CW/RTTY · G', classes: ['G', 'E'] },
      { lo: 3.8, hi: 4.0, modes: 'SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '60 m',
    span: 0.073,
    segments: [
      { lo: 5.3305, hi: 5.4035, modes: '5 ch · USB', classes: ['T', 'G', 'E'] },
    ],
  },
  {
    band: '40 m',
    span: 0.3,
    segments: [
      { lo: 7.025, hi: 7.125, modes: 'CW · T', classes: ['T', 'G', 'E'] },
      { lo: 7.125, hi: 7.175, modes: 'CW/RTTY · G', classes: ['G', 'E'] },
      { lo: 7.175, hi: 7.3, modes: 'SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '30 m',
    span: 0.05,
    segments: [
      { lo: 10.1, hi: 10.15, modes: 'CW/RTTY · G · 200 W', classes: ['G', 'E'] },
    ],
  },
  {
    band: '20 m',
    span: 0.35,
    segments: [
      { lo: 14.025, hi: 14.15, modes: 'CW · T', classes: ['T', 'G', 'E'] },
      { lo: 14.15, hi: 14.225, modes: 'CW/RTTY · G', classes: ['G', 'E'] },
      { lo: 14.225, hi: 14.35, modes: 'SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '17 m',
    span: 0.1,
    segments: [
      { lo: 18.068, hi: 18.168, modes: 'CW/SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '15 m',
    span: 0.45,
    segments: [
      { lo: 21.025, hi: 21.2, modes: 'CW · T', classes: ['T', 'G', 'E'] },
      { lo: 21.2, hi: 21.275, modes: 'CW/RTTY · G', classes: ['G', 'E'] },
      { lo: 21.275, hi: 21.45, modes: 'SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '12 m',
    span: 0.1,
    segments: [
      { lo: 24.89, hi: 24.99, modes: 'CW/SSB · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '10 m',
    span: 1.7,
    segments: [
      { lo: 28.0, hi: 28.3, modes: 'CW/RTTY · T', classes: ['T', 'G', 'E'] },
      { lo: 28.3, hi: 28.5, modes: 'SSB · T', classes: ['T', 'G', 'E'] },
      { lo: 28.5, hi: 29.7, modes: 'All · G', classes: ['G', 'E'] },
    ],
  },
  {
    band: '6 m',
    span: 4.0,
    segments: [
      { lo: 50.0, hi: 54.0, modes: 'All modes · T', classes: ['T', 'G', 'E'] },
    ],
  },
  {
    band: '2 m',
    span: 4.0,
    segments: [
      { lo: 144.0, hi: 148.0, modes: 'All modes · T', classes: ['T', 'G', 'E'] },
    ],
  },
  {
    band: '70 cm',
    span: 30.0,
    segments: [
      { lo: 420.0, hi: 450.0, modes: 'All modes · T', classes: ['T', 'G', 'E'] },
    ],
  },
]

export const BAND_PLAN_LEGEND: { key: BandClass | 'X'; label: string }[] = [
  { key: 'T', label: 'T = Technician' },
  { key: 'G', label: 'G = General' },
  { key: 'E', label: 'E = Extra' },
  { key: 'X', label: 'X = Not available at this level' },
]

export const BAND_PLAN_NOTES = [
  'US/ARRL band plan. This chart is a simplified view — full FCC Part 97 allocations include more detail.',
  'All amateur operators: 60 m is 5 discrete channels with 100 W ERP and USB only.',
]

/** 过滤态说明行（冻结：ALL / TECHNICIAN；GENERAL、EXTRA 为同构扩展） */
export const FILTER_LINES: Record<string, string> = {
  ALL: 'Full US amateur allocations, all classes. Your license determines what you can use.',
  TECHNICIAN:
    'Highlighted = where you can operate today. White segments open up at General — Extra unlocks everything.',
  GENERAL:
    'Highlighted = General privileges. The Extra-only slivers are mostly 160 m and low-band CW edges.',
  EXTRA: 'Every band and every segment. You hold the full US amateur allocations.',
}

/* ---------- 深挖卡（6 张，f18/f19 冻结文案） ---------- */
export interface DeepDive {
  title: string
  body: string
  href: string
}

export const DEEP_DIVES: DeepDive[] = [
  {
    title: '2 Meters — Your First Band',
    body: 'The band every new ham starts on: local repeaters, simplex calling, and nets.',
    href: '/ham-radio/frequencies/2-meter/',
  },
  {
    title: '70 Centimeters — All the Room You Need',
    body: 'Wide, quiet, and packed with repeaters — 70 cm rewards a capable handheld.',
    href: '/ham-radio/frequencies/70-centimeter/',
  },
  {
    title: '10 Meters — The Band That Travels',
    body: 'Technician voice window 28.300–28.500 MHz. When 10 opens, the world is on SSB.',
    href: '/ham-radio/frequencies/10-meter/',
  },
  {
    title: '60 Meters — Five Channels, No More',
    body: 'A shared sliver — five USB channels at 100 W ERP. Operate with care and listen first.',
    href: '/ham-radio/frequencies/60-meter/',
  },
  {
    title: '6 Meters — The Magic Band',
    body: 'Every class, every mode. Sporadic-E openings in summer turn 6 m into DX highway.',
    href: '/ham-radio/frequencies/6-meter/',
  },
  {
    title: 'HF CW Windows for Technicians',
    body: '80/40/20/15 m CW windows — where a straight key and 100 watts still reach across oceans.',
    href: '/ham-radio/frequencies/',
  },
]

/* ---------- 2 m / 70 cm 段表 ---------- */
export const TWO_METER_ROWS = [
  { range: '144.000 – 144.100 MHz', use: 'CW — weak signal', license: 'All classes' },
  { range: '144.100 – 144.200 MHz', use: 'CW / SSB — weak signal', license: 'All classes' },
  { range: '146.400 – 146.585 MHz', use: 'Simplex', license: 'All classes' },
  { range: '146.520 MHz', use: 'FM calling channel', license: 'All classes' },
  { range: '146.610 – 146.970 MHz', use: 'Repeater outputs (−600)', license: 'All classes' },
  { range: '147.000 – 147.390 MHz', use: 'Repeater outputs (+600)', license: 'All classes' },
  { range: '148.000 MHz', use: 'Band edge — nothing above', license: '—' },
]

export const SEVENTY_CM_ROWS = [
  { range: '420.000 – 426.000 MHz', use: 'ATV and weak signal', license: 'All classes' },
  { range: '432.000 – 433.000 MHz', use: 'CW / SSB — weak signal', license: 'All classes' },
  { range: '440.000 – 445.000 MHz', use: 'Repeater inputs (+5.0)', license: 'All classes' },
  { range: '445.000 – 450.000 MHz', use: 'Repeater outputs (+5.0)', license: 'All classes' },
  { range: '446.000 MHz', use: 'FM calling channel', license: 'All classes' },
]

/* ---------- 10 m / 6 m / 60 m 段表（R8.11 深挖页三页） ----------
 * 数值口径：ham-bands.ts SEGMENTS/ACTIVE（R8.4 冻结）+ frequency-data-v1.md
 * （t_ffdf405c：6 m FM 呼叫 52.525、10 m FT8 28.074 Tech 可用、6 m CW 50.0–50.1）；
 * 60 m 信道表=47 CFR §97.303(h)/ARRL 60 m 信道表（抑制载频=USB 指示频率，
 * 信道中心=载频+1.5 kHz，CW/数字须置于信道中心）。
 */
export const TEN_METER_ROWS = [
  { range: '28.000 – 28.300 MHz', use: 'CW, RTTY and data — Technician segment', license: 'Technician and up' },
  { range: '28.074 MHz', use: 'FT8 calling frequency', license: 'Technician and up' },
  { range: '28.300 – 28.500 MHz', use: 'SSB voice — Technician window', license: 'Technician and up' },
  { range: '28.400 MHz', use: 'SSB calling frequency', license: 'All classes' },
  { range: '28.500 – 29.700 MHz', use: 'SSB, FM, digital — full band', license: 'General and up' },
  { range: '29.600 MHz', use: 'FM calling channel', license: 'General and up' },
]

export const SIX_METER_ROWS = [
  { range: '50.000 – 50.100 MHz', use: 'CW only — weak signal', license: 'All classes' },
  { range: '50.100 – 54.000 MHz', use: 'SSB, FM, digital', license: 'All classes' },
  { range: '52.525 MHz', use: 'Primary FM simplex calling', license: 'All classes' },
]

export const SIXTY_METER_CHANNELS = [
  { ch: 'CH 1', dial: '5330.5 kHz', center: '5332.0 kHz' },
  { ch: 'CH 2', dial: '5346.5 kHz', center: '5348.0 kHz' },
  { ch: 'CH 3', dial: '5357.0 kHz', center: '5358.5 kHz' },
  { ch: 'CH 4', dial: '5371.5 kHz', center: '5373.0 kHz' },
  { ch: 'CH 5', dial: '5403.5 kHz', center: '5405.0 kHz' },
]

/* ---------- 钱包卡（GO DEEPER，f15/f20 冻结） ---------- */
export const WALLET_PREVIEW = [
  '2 m — 144–148 MHz — all modes',
  '70 cm — 420–450 MHz — all modes',
  '10 m voice — 28.300–28.500 MHz',
  'HF CW — 80/40/20/15 m windows',
]

export const WALLET_GATE = {
  eyebrow: 'PRINTABLE WALLET CARD',
  title: 'Print takes Basic',
  sentence:
    'Basic prints your card as a clean wallet-size PDF — front and back, US Letter and A4.',
  cta: 'Upgrade to Basic',
  signin: 'Have Basic already? Sign in',
}
