/**
 * 日志工作台本地日志存储（R8.8）
 * ------------------------------------------------------------
 * 纪律：本地日志=localStorage 优先（任务卡）；云端同步按钮（BASIC
 * 徽标）登录后出现——真实连接后置（R8.7 API 联调在阶段五）。
 * 额度静默：满额判定只驱动升级卡，任何文案不得出现条数数字。
 */

export type QsoMode = 'SSB' | 'CW' | 'FT8' | 'FM'

export type QsoSource = 'QUICK' | 'MANUAL' | 'VOICE' | 'IMPORT'

export interface QsoEntry {
  id: string
  /** 'YYYY-MM-DD'（UTC） */
  dateUtc: string
  /** 'HH:MM'（UTC） */
  timeUtc: string
  call: string
  /** 用户输入原文，如 '7.200' */
  freqMhz: string
  band: string
  mode: QsoMode
  /** FT8 等无信号报告模式用 '—' */
  rstSent: string
  rstRcvd: string
  grid?: string
  powerW?: string
  comments?: string
  potaRef?: string
  source: QsoSource
}

/** 免费本地日志上限（PRD §3.1 已批口径）。仅作逻辑阈值，禁止上屏。 */
export const LOCAL_LOG_CAP = 50

const KEY = 'hamfirst.logbook.v1'

/* ---------- 基础工具 ---------- */

export function utcNow(): { dateUtc: string; timeUtc: string } {
  const iso = new Date().toISOString()
  return { dateUtc: iso.slice(0, 10), timeUtc: iso.slice(11, 16) }
}

/** 业余波段推导（MHz → 波段名；未命知返回 ''） */
export function bandFromFreq(mhz: number): string {
  const table: [number, number, string][] = [
    [1.8, 2.0, '160m'],
    [3.5, 4.0, '80m'],
    [5.3305, 5.4035, '60m'],
    [7.0, 7.3, '40m'],
    [10.1, 10.15, '30m'],
    [14.0, 14.35, '20m'],
    [18.068, 18.168, '17m'],
    [21.0, 21.45, '15m'],
    [24.89, 24.99, '12m'],
    [28.0, 29.7, '10m'],
    [50.0, 54.0, '6m'],
    [144.0, 148.0, '2m'],
    [420.0, 450.0, '70cm'],
  ]
  for (const [lo, hi, band] of table) {
    if (mhz >= lo && mhz <= hi) return band
  }
  return ''
}

let seq = 0
export function newId(): string {
  seq += 1
  return `q${Date.now().toString(36)}-${seq}`
}

/* ---------- localStorage 存取 ---------- */

export function loadEntries(): QsoEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as QsoEntry[]
    if (!Array.isArray(parsed)) return []
    return parsed
  } catch {
    return []
  }
}

export function saveEntries(entries: QsoEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries))
  } catch {
    /* 隐私模式等写入失败：静默，界面照常展示当前会话数据 */
  }
}

/** 追加一条（新的在前）。已满时返回 null（满额卡由界面层接管）。 */
export function addEntry(entry: QsoEntry, entries: QsoEntry[]): QsoEntry[] | null {
  if (entries.length >= LOCAL_LOG_CAP) return null
  return [entry, ...entries]
}

export function isFull(entries: QsoEntry[]): boolean {
  return entries.length >= LOCAL_LOG_CAP
}

/** 导入去重口径（冻结文案）：matched on call, date, time and band */
export function isDuplicate(a: QsoEntry, b: QsoEntry): boolean {
  return a.call === b.call && a.dateUtc === b.dateUtc && a.timeUtc === b.timeUtc && a.band === b.band
}

/* ---------- 表单校验（文本输入 + 格式校验，厂规：不用原生 date/time 控件） ---------- */

export function validDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s)
}

export function validTime(s: string): boolean {
  return /^\d{2}:\d{2}$/.test(s) && Number(s.slice(0, 2)) < 24 && Number(s.slice(3)) < 60
}

export function validCall(s: string): boolean {
  return /^[A-Z0-9]{3,}$/.test(s.trim().toUpperCase())
}

export function validFreq(s: string): number | null {
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0 || n > 30000) return null
  return n
}

/* ---------- ADIF 3.1.4 导入 / 导出 ---------- */

function adifField(name: string, value: string): string {
  const v = value === '—' || value == null ? '' : value
  return v ? `<${name}:${v.length}>${v}` : ''
}

/** 导出为标准 ADIF 3.1.4 文本 */
export function entriesToAdif(entries: QsoEntry[]): string {
  const header = 'HamFirst local logbook export\n<ADIF_VER:5>3.1.4\n<PROGRAMID:7>HAMFIRST\n<EOH>\n'
  const records = entries
    .map((e) => {
      const f = [
        adifField('CALL', e.call),
        adifField('QSO_DATE', e.dateUtc.replace(/-/g, '')),
        adifField('TIME_ON', e.timeUtc.replace(':', '')),
        adifField('BAND', e.band),
        adifField('FREQ', e.freqMhz),
        adifField('MODE', e.mode),
        adifField('RST_SENT', e.rstSent),
        adifField('RST_RCVD', e.rstRcvd),
        adifField('GRIDSQUARE', e.grid ?? ''),
        adifField('TX_PWR', e.powerW ?? ''),
        adifField('COMMENT', e.comments ?? ''),
      ]
        .filter(Boolean)
        .join(' ')
      return `${f} <EOR>`
    })
    .join('\n')
  return `${header}${records}\n`
}

/** 触发浏览器下载（就地下载，不跳页——冻结跳转注释 §3） */
export function downloadAdif(entries: QsoEntry[]): void {
  const blob = new Blob([entriesToAdif(entries)], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'hamfirst-logbook.adi'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** 解析 ADIF 文本（大小写不敏感字段名；容错空行/头部） */
export function parseAdif(text: string): QsoEntry[] {
  const out: QsoEntry[] = []
  const records = text.split(/<eor>/i)
  for (const rec of records) {
    const fields = new Map<string, string>()
    const re = /<([a-z_]+):(\d+)(?::[a-z])?>([^<]*)/gi
    let m: RegExpExecArray | null
    while ((m = re.exec(rec)) !== null) {
      const name = m[1].toUpperCase()
      const len = Number(m[2])
      const raw = m[3]
      fields.set(name, raw.slice(0, len) || raw.trim())
    }
    const call = (fields.get('CALL') ?? '').trim().toUpperCase()
    const date = (fields.get('QSO_DATE') ?? '').replace(/-/g, '')
    const time = (fields.get('TIME_ON') ?? '').replace(':', '')
    if (!call || !/^\d{8}$/.test(date)) continue
    const freq = fields.get('FREQ') ?? ''
    const freqNum = Number(freq)
    out.push({
      id: newId(),
      dateUtc: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
      timeUtc: /^\d{4}$/.test(time) ? `${time.slice(0, 2)}:${time.slice(2)}` : '00:00',
      call,
      freqMhz: freq,
      band: fields.get('BAND') ?? bandFromFreq(freqNum),
      mode: ((fields.get('MODE') ?? 'SSB').toUpperCase() as QsoMode) || 'SSB',
      rstSent: fields.get('RST_SENT') || '—',
      rstRcvd: fields.get('RST_RCVD') || '—',
      grid: fields.get('GRIDSQUARE') || undefined,
      powerW: fields.get('TX_PWR') || undefined,
      comments: fields.get('COMMENT') || undefined,
      source: 'IMPORT',
    })
  }
  return out
}
