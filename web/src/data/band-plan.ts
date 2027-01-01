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
      { lo: 5.332, hi: 5.405, modes: '4 ch · USB · 100 W', classes: ['T', 'G', 'E'] },
      { lo: 5.3515, hi: 5.3665, modes: 'Slice · G · 9.15 W', classes: ['G', 'E'] },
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
  '60 m (rules effective 2026-02-13): four channels — 5332/5348/5373/5405 kHz, secondary, 100 W ERP — plus a 5351.5–5366.5 kHz slice for General and up, 2.8 kHz max, 9.15 W ERP.',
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
    title: '60 Meters — Four Channels, Plus a Slice',
    body: 'A shared sliver — four USB channels at 100 W ERP and a 5351.5–5366.5 kHz slice at 9.15 W ERP for General and up. Rules effective 2026-02-13 — operate with care and listen first.',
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
  { ch: 'CH 3', dial: '5371.5 kHz', center: '5373.0 kHz' },
  { ch: 'CH 4', dial: '5403.5 kHz', center: '5405.0 kHz' },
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

/* ---------- ARRL 业余频段全表（/ham-radio/band-plan/ 直答表） ----------
 * 口径对齐上方 BAND_PLAN / ham-bands.ts 冻结数据：160 m 至 23 cm 全部 16 个 US
 * 业余频段的波段范围 + 三档 license class 权限要点（简化口径，FCC Part 97 完整
 * 分配含更多细节；页面表格下注释行已说明）。
 */
export interface ArrlBandRow {
  band: string
  range: string
  tech: string
  general: string
  extra: string
}

export const ARRL_BAND_TABLE: ArrlBandRow[] = [
  { band: '160 m', range: '1.800 – 2.000 MHz', tech: '—', general: 'CW edge', extra: 'All modes' },
  {
    band: '80/75 m',
    range: '3.500 – 4.000 MHz',
    tech: 'CW/data 3.525–3.600 · 200 W',
    general: '3.500 – 3.800',
    extra: '3.800 – 4.000',
  },
  {
    band: '60 m',
    range: '5.332 – 5.405 MHz',
    tech: '4 channels · 100 W ERP · USB',
    general: '+ 5351.5–5366.5 kHz slice · 9.15 W ERP',
    extra: 'Same as General',
  },
  {
    band: '40 m',
    range: '7.000 – 7.300 MHz',
    tech: 'CW/data 7.025–7.125 · 200 W',
    general: '7.125 – 7.175',
    extra: '7.175 – 7.300',
  },
  {
    band: '30 m',
    range: '10.100 – 10.150 MHz',
    tech: '—',
    general: 'CW/RTTY/data · 200 W',
    extra: 'CW/RTTY/data · 200 W',
  },
  {
    band: '20 m',
    range: '14.000 – 14.350 MHz',
    tech: 'CW/data 14.025–14.150 · 200 W',
    general: '14.150 – 14.225',
    extra: '14.225 – 14.350',
  },
  {
    band: '17 m',
    range: '18.068 – 18.168 MHz',
    tech: '—',
    general: 'All modes (WARC)',
    extra: 'All modes (WARC)',
  },
  {
    band: '15 m',
    range: '21.000 – 21.450 MHz',
    tech: 'CW/data 21.025–21.200 · 200 W',
    general: '21.200 – 21.275',
    extra: '21.275 – 21.450',
  },
  {
    band: '12 m',
    range: '24.890 – 24.990 MHz',
    tech: '—',
    general: 'All modes (WARC)',
    extra: 'All modes (WARC)',
  },
  {
    band: '10 m',
    range: '28.000 – 29.700 MHz',
    tech: '28.000 – 28.500 · 200 W',
    general: 'Full band · 1,500 W',
    extra: 'Full band · 1,500 W',
  },
  { band: '6 m', range: '50.000 – 54.000 MHz', tech: 'All modes', general: 'All modes', extra: 'All modes' },
  {
    band: '2 m',
    range: '144.000 – 148.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '1.25 m',
    range: '222.000 – 225.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '70 cm',
    range: '420.000 – 450.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '33 cm',
    range: '902.000 – 928.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '23 cm',
    range: '1240.000 – 1300.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
]

/* ---------- 各频段直答段落（ham radio bands 逐段直答） ----------
 * 与 ARRL_BAND_TABLE 同口径，页面按序渲染为「一段一答」。
 */
export interface BandAnswer {
  band: string
  range: string
  answer: string
}

export const BAND_ANSWERS: BandAnswer[] = [
  {
    band: '160 meters',
    range: '1.800 – 2.000 MHz',
    answer:
      'The 160 meter band is "topband" — the lowest amateur HF slice, a nighttime band for regional and DX work. Extras run all modes, Generals keep to CW, Technicians sit this one out.',
  },
  {
    band: '80/75 meters',
    range: '3.500 – 4.000 MHz',
    answer:
      'The 80/75 meter band is the local nighttime workhorse. Technicians hold 3.525–3.600 MHz for CW and data at 200 W, Generals take phone up to 3.8 MHz, and Extras hold the top edge to 4.0 MHz.',
  },
  {
    band: '60 meters',
    range: '5.332 – 5.405 MHz',
    answer:
      'The 60 meter band is four fixed channels — 5332, 5348, 5373 and 5405 kHz, secondary, 100 W ERP — plus a 5351.5–5366.5 kHz continuous slice for General and up at 2.8 kHz max bandwidth and 9.15 W ERP. Listen first; you share the channels with government users. (Rules effective 2026-02-13.)',
  },
  {
    band: '40 meters',
    range: '7.000 – 7.300 MHz',
    answer:
      'The 40 meter band runs around the clock — regional by day, worldwide by night. Technicians hold 7.025–7.125 MHz for CW and data; General and up take CW, data and phone through 7.3 MHz.',
  },
  {
    band: '30 meters',
    range: '10.100 – 10.150 MHz',
    answer:
      'The 30 meter band is a narrow CW, RTTY and data slice for General and up — no voice, 200 W cap. Quiet and efficient, it is a favorite for FT8 and low-power DX.',
  },
  {
    band: '20 meters',
    range: '14.000 – 14.350 MHz',
    answer:
      'The 20 meter band is the worldwide HF workhorse — open day and night. Technicians hold 14.025–14.150 MHz for CW and data; General and up take phone in the upper half.',
  },
  {
    band: '17 meters',
    range: '18.068 – 18.168 MHz',
    answer:
      'The 17 meter band is a WARC band — all modes for General and up, closed to Technician. Sunspot-friendly and less crowded than 20 meters.',
  },
  {
    band: '15 meters',
    range: '21.000 – 21.450 MHz',
    answer:
      'The 15 meter band is the daytime DX band. Technicians hold 21.025–21.200 MHz for CW and data; General and up take phone above 21.2 MHz.',
  },
  {
    band: '12 meters',
    range: '24.890 – 24.990 MHz',
    answer:
      'The 12 meter band is the other WARC slice — a 100 kHz window for General and up, all modes, that opens wide when the sunspot cycle peaks.',
  },
  {
    band: '10 meters',
    range: '28.000 – 29.700 MHz',
    answer:
      'The 10 meter band is the Technician gateway to HF: 28.000–28.500 MHz at 200 W, including SSB voice on 28.300–28.500. When 10 opens, that window reaches the world — General and up get the full band.',
  },
  {
    band: '6 meters',
    range: '50.000 – 54.000 MHz',
    answer:
      'The 6 meter band is the "magic band" — every class, every mode. Most days it acts local; in summer sporadic-E openings it turns into a DX highway.',
  },
  {
    band: '2 meters',
    range: '144.000 – 148.000 MHz',
    answer:
      'The 2 meter band is where most hams live day to day — repeaters, simplex and nets, every class, all modes. The 146.520 MHz calling frequency is the default first stop.',
  },
  {
    band: '1.25 meters',
    range: '222.000 – 225.000 MHz',
    answer:
      'The 1.25 meter band sits between 2 m and 70 cm — every class, all modes, popular for repeaters and weak-signal work where gear is scarcer.',
  },
  {
    band: '70 centimeters',
    range: '420.000 – 450.000 MHz',
    answer:
      'The 70 centimeter band is the wide UHF workhorse — every class, all modes, packed with repeaters (inputs +5.0 MHz above outputs) plus ATV and weak-signal corners.',
  },
  {
    band: '33 centimeters',
    range: '902.000 – 928.000 MHz',
    answer:
      'The 33 centimeter band is open to every class — experimental UHF territory shared with ISM devices.',
  },
  {
    band: '23 centimeters',
    range: '1240.000 – 1300.000 MHz',
    answer:
      'The 23 centimeter band tops the amateur allocation — every class, all modes, popular for ATV, satellites and microwave experimenting.',
  },
]

/* ---------- 页尾 FAQ（JSON-LD 单源：faqJsonLd 直接取本数据，不手抄） ----------
 * href/hrefLabel 仅渲染态补充内链（指向 /study/* 指南页），不进 JSON-LD 文本。
 */
export interface BandFaq {
  q: string
  a: string
  href?: string
  hrefLabel?: string
}

export const BAND_FAQS: BandFaq[] = [
  {
    q: 'Which ham band is best?',
    a: 'There is no single best band. 2 meters is best for local repeaters and everyday chat, 20 meters is the workhorse for worldwide HF, and 10 meters turns into a DX band whenever the sun cooperates. Most hams settle on two or three favorites — the band deep dives below cover each one.',
  },
  {
    q: 'What frequencies can a Technician use?',
    a: 'Technicians get every band from 6 meters up — 6 m, 2 m, 1.25 m, 70 cm, 33 cm and 23 cm, all modes — plus 28.000–28.500 MHz on 10 m including SSB voice, CW and data windows on 80, 40, 20 and 15 meters, and the four 60 m channels at 100 W ERP.',
  },
  {
    q: 'What is the difference between the band plan and my license privileges?',
    a: 'Your license privileges are law: the FCC Part 97 allocations that say which frequencies each class may transmit on. The band plan is a voluntary map of customs inside those allocations — where modes and activities traditionally live. You must stay inside your privileges; the band plan keeps the bands orderly.',
  },
  {
    q: 'Which band should a new ham start on?',
    a: '2 meters. A handheld on the 146.520 MHz national calling frequency reaches local repeaters and simplex from day one — no HF antenna farm required.',
  },
  {
    q: 'Do higher license classes unlock every band?',
    a: 'General unlocks the HF phone bands — most of 80, 40, 20, 15, 17, 12 and 30 meters. Extra adds the top CW slivers, including most of 160 meters and the lowest band edges. Every class already holds 6 m and everything above it.',
  },
  {
    q: 'Do I need a license to transmit on these ham radio bands?',
    a: 'Yes — transmitting on any US amateur band requires a license. The Technician exam is the entry point, and each higher class opens more of the chart above.',
    href: '/study/ham-radio-license-test/',
    hrefLabel: 'Related: ham radio license test guide',
  },
  {
    q: 'How do I get access to more of the chart?',
    a: 'Pass the next license level. Technician unlocks everything from 6 m up plus the HF CW windows, General opens the HF phone bands, and Extra clears the rest — most operators start with Technician and upgrade.',
    href: '/study/how-to-get-a-ham-radio-license/',
    hrefLabel: 'Related: how to get a ham radio license',
  },
]
