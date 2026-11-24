/**
 * 日志工作台冻结样例数据（R8.8）
 * ------------------------------------------------------------
 * 真源：moying-logbook-workbench-design-package-v1.md §1-§7（9 组态冻结文案）
 * 全部呼号为虚构。仅 ?demo= 参数时种子化 localStorage；真实首访=空态。
 * 统计/奖状数字为冻结 mock（本地计算管线随 R8.7 API 接入替换）。
 */
import { newId, type QsoEntry } from '../lib/logbook'
import { COMING_SOON } from './pricing'

/** lb2-1 冻结 6 行样例（RECENT QSOS 表） */
export const SAMPLE_QSOS: Omit<QsoEntry, 'id'>[] = [
  {
    dateUtc: '2026-10-28',
    timeUtc: '21:04',
    call: 'K2ABC',
    freqMhz: '7.200',
    band: '40m',
    mode: 'SSB',
    rstSent: '59',
    rstRcvd: '57',
    source: 'QUICK',
  },
  {
    dateUtc: '2026-10-28',
    timeUtc: '20:47',
    call: 'VE3XYZ',
    freqMhz: '14.074',
    band: '20m',
    mode: 'FT8',
    rstSent: '—',
    rstRcvd: '—',
    source: 'QUICK',
  },
  {
    dateUtc: '2026-10-27',
    timeUtc: '23:12',
    call: 'G4ABC',
    freqMhz: '3.560',
    band: '80m',
    mode: 'CW',
    rstSent: '599',
    rstRcvd: '579',
    source: 'MANUAL',
  },
  {
    dateUtc: '2026-10-27',
    timeUtc: '02:15',
    call: 'JA1NST',
    freqMhz: '21.300',
    band: '15m',
    mode: 'SSB',
    rstSent: '57',
    rstRcvd: '59',
    source: 'VOICE',
  },
  {
    dateUtc: '2026-10-26',
    timeUtc: '18:33',
    call: 'K0POTA',
    freqMhz: '7.032',
    band: '40m',
    mode: 'CW',
    rstSent: '599',
    rstRcvd: '599',
    source: 'QUICK',
  },
  {
    dateUtc: '2026-10-25',
    timeUtc: '14:02',
    call: 'N6BD',
    freqMhz: '50.313',
    band: '6m',
    mode: 'FT8',
    rstSent: '—',
    rstRcvd: '—',
    source: 'IMPORT',
  },
]

export function sampleEntries(): QsoEntry[] {
  return SAMPLE_QSOS.map((q) => ({ ...q, id: newId() }))
}

/** 满额演示：冻结 6 行 + 生成行补满（不落在任何界面文案里） */
export function fullEntries(): QsoEntry[] {
  const prefixes = ['W1', 'K2', 'N3', 'W4', 'K5', 'N6', 'W7', 'K8', 'N9', 'W0']
  const suffixes = ['ABC', 'XYZ', 'QRS', 'DEF', 'POTA', 'NST', 'BD', 'RST', 'HAM', 'OP']
  const freqs: [string, string, QsoEntry['mode']][] = [
    ['7.200', '40m', 'SSB'],
    ['14.074', '20m', 'FT8'],
    ['3.560', '80m', 'CW'],
    ['21.300', '15m', 'SSB'],
    ['50.313', '6m', 'FT8'],
    ['144.200', '2m', 'SSB'],
  ]
  const rows: QsoEntry[] = sampleEntries()
  for (let i = 0; rows.length < 50; i += 1) {
    const [freqMhz, band, mode] = freqs[i % freqs.length]
    rows.push({
      id: newId(),
      dateUtc: `2026-10-${String(28 - (i % 24)).padStart(2, '0')}`,
      timeUtc: `${String(1 + (i % 23)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`,
      call: `${prefixes[i % 10]}${suffixes[(i * 3) % 10]}`,
      freqMhz,
      band,
      mode,
      rstSent: mode === 'FT8' ? '—' : '59',
      rstRcvd: mode === 'FT8' ? '—' : '57',
      source: 'IMPORT',
    })
  }
  return rows
}

/** lb2-7/8 同步中心四服务卡（冻结计数与状态） */
export interface SyncService {
  /** 逐字：LoTW / QRZ / eQSL / ClubLog（terminology v1） */
  name: string
  status: 'connected' | 'off'
  counts?: { confirmed: number; sent: number; pending: number }
  lastSync?: string
}

export const SYNC_SERVICES: SyncService[] = [
  { name: 'LoTW', status: 'connected', counts: { confirmed: 148, sent: 12, pending: 3 }, lastSync: 'LAST SYNC 21:02 UTC' },
  { name: 'QRZ', status: 'connected', counts: { confirmed: 96, sent: 8, pending: 0 }, lastSync: 'LAST SYNC 20:44 UTC' },
  { name: 'eQSL', status: 'off' },
  { name: 'ClubLog', status: 'connected', counts: { confirmed: 61, sent: 0, pending: 0 }, lastSync: 'LAST SYNC 19:30 UTC' },
]

/** lb2-9/10 统计三联（冻结数字） */
export const STATS_MOCK = {
  cqZonesWorked: 9,
  /** 热力网格 12×6=72（0-4 阶） */
  heat: [
    0, 1, 2, 1, 0, 3, 2, 1, 0, 1, 2, 1,
    1, 0, 2, 3, 1, 2, 0, 1, 1, 0, 2, 1,
    2, 1, 0, 1, 3, 2, 1, 0, 1, 2, 1, 0,
    1, 2, 3, 1, 0, 2, 1, 1, 0, 3, 1, 2,
    0, 1, 1, 2, 0, 1, 2, 1, 0, 1, 3, 2,
    1, 0, 1, 2, 1, 3, 0, 1, 2, 1, 0, 1,
  ],
  bands: [
    { band: '20m', count: 148 },
    { band: '40m', count: 96 },
    { band: '2m', count: 61 },
    { band: '17m', count: 44 },
    { band: '10m', count: 30 },
  ],
  bandMax: 148,
  dxccConfirmed: 43,
}

/** lb2-11/12 奖状架三行（冻结分子分母） */
export const AWARDS_MOCK = [
  { name: 'DXCC', done: 43, total: 100, line: 'ENTITIES CONFIRMED' },
  { name: 'WAS', done: 23, total: 50, line: 'STATES WORKED' },
  { name: 'POTA', done: 6, total: 20, line: 'PARKS ACTIVATED' },
]

/**
 * 云日志说明（统计页+奖状页共用）。
 * R17.6：首句为冻结文案逐字保留；原 cta「SEE THE CLOUD LOGBOOK」→ /pricing/ 指向未上线功能，
 * 已下线改 Notify me，尾缀 coming soon 引用单一真源。
 */
export const CLOUD_ENTRY_COPY = {
  body: `The local logbook keeps the list. Maps, bands and DXCC progress come with the cloud logbook — ${COMING_SOON}.`,
}

/** First-30-Days 周里程碑与任务（lb2-13/14 冻结 + PRD §3.3 Week1 清单级） */
export interface First30Week {
  key: 'day0' | 'w1' | 'w2' | 'w3' | 'w4'
  label: string
  title: string
  status: 'done' | 'current' | 'todo'
  tasks: { text: string; defaultDone: boolean; link?: { href: string; label: string } }[]
}

export const FIRST30_WEEKS: First30Week[] = [
  { key: 'day0', label: 'DAY 0', title: 'WAIT FOR YOUR CALL', status: 'done', tasks: [] },
  {
    key: 'w1',
    label: 'WEEK 1',
    title: 'LISTEN',
    status: 'done',
    tasks: [
      { text: '', defaultDone: true, link: { href: 'https://www.repeaterbook.com/', label: 'Find a repeater near you' } },
      { text: 'Find a club or an Elmer near you', defaultDone: true },
      { text: 'Set a budget for your first radio', defaultDone: true },
    ],
  },
  {
    key: 'w2',
    label: 'WEEK 2',
    title: 'SPEAK',
    status: 'current',
    tasks: [
      { text: 'Read the 10-second first-transmission script out loud, twice', defaultDone: true },
      { text: 'Key up on a local repeater and say your call once, slow', defaultDone: true },
      { text: "Log today's contact in one line", defaultDone: false },
    ],
  },
  { key: 'w3', label: 'WEEK 3', title: 'LOG', status: 'todo', tasks: [] },
  { key: 'w4', label: 'WEEK 4', title: 'JOIN THE SYSTEM', status: 'todo', tasks: [] },
]
