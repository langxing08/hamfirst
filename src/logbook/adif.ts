/**
 * R8.7 任务 2 —— ADIF 3.1.4 双向（纯函数，无 IO；单测进 tests/logbook.test.ts）
 * 真源：PRD moce-prd-ham-v0.4.md §3.1（导入含去重预览；导出=数据出口 AC3 口径）+ ADIF 3.1.4 规格
 * 纪律：解析宽松（大小写/无长度标签/无头文件都吃），导出严格（标准长度前缀+类型标注）。
 * 四服务同步的 service 枚举真源=PRD §3.2/§5：lotw/qrz/eqsl/clublog（migration 0003 CHECK 同源）。
 */

// ---------------- 波段表（ADIF 3.1.4 业余波段 + 代表频率 MHz） ----------------

/** [band, low MHz, high MHz, 代表频率 MHz] —— 判段与导出补频的同一张表 */
export const BAND_RANGES: ReadonlyArray<readonly [string, number, number, number]> = [
  ["2190m", 0.1357, 0.1378, 0.136],
  ["630m", 0.472, 0.479, 0.475],
  ["160m", 1.8, 2.0, 1.9],
  ["80m", 3.5, 4.0, 3.6],
  ["60m", 5.06, 5.45, 5.357],
  ["40m", 7.0, 7.3, 7.1],
  ["30m", 10.0, 10.15, 10.1],
  ["20m", 14.0, 14.35, 14.074],
  ["17m", 18.068, 18.168, 18.1],
  ["15m", 21.0, 21.45, 21.1],
  ["12m", 24.89, 24.99, 24.95],
  ["10m", 28.0, 29.7, 28.4],
  ["6m", 50.0, 54.0, 52.0],
  ["4m", 70.0, 71.0, 70.2],
  ["2m", 144.0, 148.0, 145.5],
  ["1.25m", 222.0, 225.0, 223.5],
  ["70cm", 420.0, 450.0, 435.0],
  ["33cm", 902.0, 928.0, 915.0],
  ["23cm", 1240.0, 1300.0, 1270.0],
  ["13cm", 2300.0, 2450.0, 2400.0],
  ["5cm", 5650.0, 5925.0, 5800.0],
];

export const VALID_BANDS: ReadonlySet<string> = new Set(BAND_RANGES.map((b) => b[0]));

/** 频率（MHz）→ 波段；跨段/未知返回 null */
export function bandFromFreq(mhz: number): string | null {
  if (!Number.isFinite(mhz) || mhz <= 0 || mhz > 300000) return null;
  for (const [band, lo, hi] of BAND_RANGES) {
    if (mhz >= lo && mhz <= hi) return band;
  }
  return null;
}

/** 波段名归一（"20M"/"20"→"20m"）；非法返回 null */
export function normalizeBand(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (VALID_BANDS.has(s)) return s;
  const withM = s.endsWith("m") ? s : `${s}m`;
  return VALID_BANDS.has(withM) ? withM : null;
}

/** 波段 → 代表频率 MHz（导出补频用；只在 freq 缺位时使用） */
export function freqFromBand(band: string): number | null {
  const e = BAND_RANGES.find((b) => b[0] === band);
  return e ? e[3] : null;
}

// ---------------- 条目模型（API JSON 形状 = qsos 列形状） ----------------

export type QsoSource = "manual" | "quick" | "voice" | "import";

export interface QsoEntry {
  id?: number;
  station_callsign: string | null;
  callsign: string;
  qso_date: string; // YYYYMMDD
  time_on: string; // HHMMSS
  time_off: string | null;
  band: string;
  freq: number | null; // MHz（ADIF 口径）
  mode: string;
  rst_sent: string | null;
  rst_rcvd: string | null;
  gridsquare: string | null;
  my_gridsquare: string | null;
  tx_pwr: number | null;
  comments: string | null;
  pota_ref: string | null;
  source?: QsoSource;
  client_uid?: string | null;
  extra?: Record<string, string>;
}

export interface EntryValidationError {
  field: string;
  reason: string;
}

/** DB 行 → API JSON（extra 列安全解析） */
export function rowToEntry(row: Record<string, unknown>): QsoEntry {
  let extra: Record<string, string> | null = null;
  if (typeof row.extra === "string" && row.extra) {
    try {
      const p = JSON.parse(row.extra) as unknown;
      if (p && typeof p === "object" && !Array.isArray(p)) {
        extra = {};
        for (const [k, v] of Object.entries(p as Record<string, unknown>)) {
          if (typeof v === "string") (extra as Record<string, string>)[k] = v;
        }
      }
    } catch {
      extra = null;
    }
  }
  const e: QsoEntry = {
    id: row.id as number,
    station_callsign: (row.station_callsign as string) ?? null,
    callsign: row.callsign as string,
    qso_date: row.qso_date as string,
    time_on: row.time_on as string,
    time_off: (row.time_off as string) ?? null,
    band: row.band as string,
    freq: row.freq === null || row.freq === undefined ? null : (row.freq as number),
    mode: row.mode as string,
    rst_sent: (row.rst_sent as string) ?? null,
    rst_rcvd: (row.rst_rcvd as string) ?? null,
    gridsquare: (row.gridsquare as string) ?? null,
    my_gridsquare: (row.my_gridsquare as string) ?? null,
    tx_pwr: row.tx_pwr === null || row.tx_pwr === undefined ? null : (row.tx_pwr as number),
    comments: (row.comments as string) ?? null,
    pota_ref: (row.pota_ref as string) ?? null,
    source: row.source as QsoSource,
    client_uid: (row.client_uid as string) ?? null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  } as QsoEntry & { created_at: string; updated_at: string };
  if (extra) e.extra = extra;
  return e;
}

// ---------------- 输入校验（create 全量 / patch 增量共用） ----------------

const RE_CALLSIGN = /^[A-Z0-9/]{3,14}$/;
const RE_GRID = /^[A-Ra-r]{2}[0-9]{2}([A-Za-z]{2}([0-9]{2})?)?$/;
const RE_MODE = /^[A-Z0-9]{1,10}$/;
const RE_POTA = /^[A-Za-z0-9-]{3,20}$/;

export function isValidQsoDate(d: string): boolean {
  if (!/^\d{8}$/.test(d)) return false;
  const y = +d.slice(0, 4), mo = +d.slice(4, 6), da = +d.slice(6, 8);
  if (y < 1900 || mo < 1 || mo > 12 || da < 1 || da > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, da));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === da;
}

/** HHMM 或 HHMMSS → HHMMSS；非法（时>23/分秒>59）null */
export function normalizeTime(t: string): string | null {
  const s = t.trim();
  const m = /^(\d{2})(\d{2})(\d{2})?$/.exec(s);
  if (!m) return null;
  const hh = +m[1], mm = +m[2], ss = m[3] === undefined ? 0 : +m[3];
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return s.length === 4 ? `${s}00` : s;
}

/**
 * 校验并归一一条日志输入。partial=false（POST 全量）：callsign/qso_date/time_on/mode 必填，
 * band/freq 至少其一；partial=true（PATCH）：只校验出现的字段。
 */
export function validateEntryInput(
  body: Record<string, unknown>,
  opts: { partial: boolean },
): { ok: true; values: Partial<QsoEntry> } | { ok: false; errors: EntryValidationError[] } {
  const errors: EntryValidationError[] = [];
  const v: Partial<QsoEntry> = {};
  const has = (k: string): boolean => Object.prototype.hasOwnProperty.call(body, k) && body[k] !== null && body[k] !== undefined;

  const str = (k: string): string | null => (has(k) && typeof body[k] === "string" ? (body[k] as string).trim() : null);

  if (!opts.partial || has("callsign")) {
    const cs = (str("callsign") ?? "").toUpperCase();
    if (!RE_CALLSIGN.test(cs)) errors.push({ field: "callsign", reason: "3-14 chars A-Z 0-9 /" });
    else v.callsign = cs;
  }
  if (!opts.partial || has("station_callsign")) {
    const sc = str("station_callsign");
    if (sc === null || sc === "") v.station_callsign = null;
    else {
      const up = sc.toUpperCase();
      if (!RE_CALLSIGN.test(up)) errors.push({ field: "station_callsign", reason: "3-14 chars A-Z 0-9 /" });
      else v.station_callsign = up;
    }
  }
  if (!opts.partial || has("qso_date")) {
    const d = str("qso_date") ?? "";
    if (!isValidQsoDate(d)) errors.push({ field: "qso_date", reason: "YYYYMMDD" });
    else v.qso_date = d;
  }
  if (!opts.partial || has("time_on")) {
    const t = normalizeTime(str("time_on") ?? "");
    if (!t) errors.push({ field: "time_on", reason: "HHMM or HHMMSS" });
    else v.time_on = t;
  }
  if (has("time_off")) {
    if (str("time_off") === "") v.time_off = null;
    else {
      const t = normalizeTime(str("time_off") ?? "");
      if (!t) errors.push({ field: "time_off", reason: "HHMM or HHMMSS" });
      else v.time_off = t;
    }
  }
  if (!opts.partial || has("mode")) {
    const m = (str("mode") ?? "").toUpperCase();
    if (!RE_MODE.test(m)) errors.push({ field: "mode", reason: "1-10 chars A-Z 0-9" });
    else v.mode = m;
  }
  if (has("rst_sent")) {
    const r = str("rst_sent") ?? "";
    if (r === "") v.rst_sent = null;
    else if (r.length > 10) errors.push({ field: "rst_sent", reason: "max 10 chars" });
    else v.rst_sent = r;
  }
  if (has("rst_rcvd")) {
    const r = str("rst_rcvd") ?? "";
    if (r === "") v.rst_rcvd = null;
    else if (r.length > 10) errors.push({ field: "rst_rcvd", reason: "max 10 chars" });
    else v.rst_rcvd = r;
  }
  if (has("gridsquare")) {
    const g = str("gridsquare") ?? "";
    if (g === "") v.gridsquare = null;
    else if (!RE_GRID.test(g)) errors.push({ field: "gridsquare", reason: "Maidenhead 4/6/8 字符" });
    else v.gridsquare = g.toUpperCase();
  }
  if (has("my_gridsquare")) {
    const g = str("my_gridsquare") ?? "";
    if (g === "") v.my_gridsquare = null;
    else if (!RE_GRID.test(g)) errors.push({ field: "my_gridsquare", reason: "Maidenhead 4/6/8 字符" });
    else v.my_gridsquare = g.toUpperCase();
  }
  if (has("tx_pwr")) {
    const raw = body.tx_pwr;
    if (raw === "" || raw === null) v.tx_pwr = null;
    else {
      const p = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(p) || p < 0 || p > 1000000) errors.push({ field: "tx_pwr", reason: "0-1000000 W" });
      else v.tx_pwr = p;
    }
  }
  if (has("comments")) {
    const c = str("comments") ?? "";
    if (c === "") v.comments = null;
    else if (c.length > 500) errors.push({ field: "comments", reason: "max 500 chars" });
    else v.comments = c;
  }
  if (has("pota_ref")) {
    const p = str("pota_ref") ?? "";
    if (p === "") v.pota_ref = null;
    else if (!RE_POTA.test(p)) errors.push({ field: "pota_ref", reason: "如 US-1234" });
    else v.pota_ref = p.toUpperCase();
  }

  // band / freq：至少其一（POST）；band 可由 freq 推导，反之 freq 可由 band 补
  const bandIn = has("band") ? normalizeBand(str("band") ?? "") : undefined;
  if (has("band") && bandIn === null) errors.push({ field: "band", reason: "未知波段" });
  let freq: number | undefined;
  if (has("freq")) {
    const raw = body.freq;
    if (raw === "" || raw === null) freq = undefined;
    else {
      const f = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(f) || f <= 0 || f > 300000) errors.push({ field: "freq", reason: "MHz 0-300000" });
      else freq = f;
    }
  }
  if (!opts.partial) {
    if (bandIn === undefined && freq === undefined) {
      errors.push({ field: "band", reason: "band 与 freq 至少其一" });
    } else if (bandIn === undefined && freq !== undefined) {
      const derived = bandFromFreq(freq);
      if (!derived) errors.push({ field: "band", reason: "频率不在业余波段内且未给 band" });
      else v.band = derived;
    } else {
      v.band = bandIn as string;
    }
    v.freq = freq ?? null;
  } else {
    if (bandIn) v.band = bandIn;
    if (freq !== undefined) v.freq = freq;
  }

  if (has("client_uid")) {
    const cu = str("client_uid") ?? "";
    if (cu === "") v.client_uid = null;
    else if (!/^[A-Za-z0-9-]{8,64}$/.test(cu)) errors.push({ field: "client_uid", reason: "8-64 chars A-Za-z0-9-" });
    else v.client_uid = cu;
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, values: v };
}

// ---------------- ADIF 解析（宽松） ----------------

export interface ParsedAdif {
  header: Record<string, string>;
  records: Array<Record<string, string>>; // 字段名一律大写
}

const HEADERISH = new Set(["ADIF_VER", "PROGRAMID", "PROGRAMVERSION", "CREATED_TIMESTAMP", "GENERATED_TIMESTAMP"]);

/** 解析 ADIF 文本：吃大小写混写/无长度标签/缺 <EOH> 头/<eor> 大小写变体 */
export function parseAdif(input: string): ParsedAdif {
  const header: Record<string, string> = {};
  const records: Array<Record<string, string>> = [];
  let cur: Record<string, string> | null = null;
  const n = input.length;
  let i = 0;
  while (i < n) {
    const lt = input.indexOf("<", i);
    if (lt < 0) break;
    const gt = input.indexOf(">", lt);
    if (gt < 0) break;
    const tagBody = input.slice(lt + 1, gt);
    const m = /^([A-Za-z0-9_]+)(?::(\d+))?/.exec(tagBody);
    if (!m) {
      i = gt + 1;
      continue;
    }
    const name = m[1].toUpperCase();
    if (name === "EOR" || name === "Eoh") {
      if (cur && Object.keys(cur).length) records.push(cur);
      cur = null;
      i = gt + 1;
      continue;
    }
    if (name === "EOH") {
      if (cur) {
        // 未见 EOH 前已积累的字段其实是首条记录（无头文件）——回退成记录
        if (Object.keys(cur).some((k) => !HEADERISH.has(k))) records.push(cur);
        else Object.assign(header, cur);
        cur = null;
      }
      i = gt + 1;
      continue;
    }
    let value: string;
    if (m[2] !== undefined) {
      const len = parseInt(m[2], 10);
      value = input.substr(gt + 1, len);
      i = gt + 1 + value.length;
    } else {
      // 无长度标签：取到下一个 '<' 或串尾
      const nextLt = input.indexOf("<", gt + 1);
      const end = nextLt < 0 ? n : nextLt;
      value = input.slice(gt + 1, end);
      i = end;
    }
    if (!cur) cur = {};
    cur[name] = value;
    // 头部专用字段且尚未开记录 → 直接归 header（容忍缺 EOH 的纯头段）
    if (HEADERISH.has(name) && records.length === 0 && Object.keys(cur).length === 1) {
      header[name] = value;
      cur = null;
    }
  }
  if (cur && Object.keys(cur).some((k) => !HEADERISH.has(k))) records.push(cur); // 尾记录缺 <Eor>
  return { header, records };
}

// ---------------- ADIF 序列化（严格 3.1.4） ----------------

const numFmt = (x: number): string => {
  const s = String(x);
  return s.length > 12 ? x.toFixed(6) : s;
};

function field(name: string, value: string, type?: "D" | "N"): string {
  if (value === "" || value === null || value === undefined) return "";
  return type ? `<${name}:${value.length}:${type}>${value}` : `<${name}:${value.length}>${value}`;
}

/** qsos 行字段名 → ADIF 字段名（顺序=导出顺序）；额外类型标注 */
const EXPORT_FIELDS: ReadonlyArray<readonly [keyof QsoEntry, string, ("D" | "N") | undefined, "num" | undefined]> = [
  ["station_callsign", "STATION_CALLSIGN", undefined, undefined],
  ["callsign", "CALL", undefined, undefined],
  ["qso_date", "QSO_DATE", "D", undefined],
  ["time_on", "TIME_ON", "N", undefined],
  ["time_off", "TIME_OFF", "N", undefined],
  ["band", "BAND", undefined, undefined],
  ["freq", "FREQ", "N", "num"],
  ["mode", "MODE", undefined, undefined],
  ["rst_sent", "RST_SENT", undefined, undefined],
  ["rst_rcvd", "RST_RCVD", undefined, undefined],
  ["gridsquare", "GRIDSQUARE", undefined, undefined],
  ["my_gridsquare", "MY_GRIDSQUARE", undefined, undefined],
  ["tx_pwr", "TX_PWR", "N", "num"],
  ["pota_ref", "POTA_REF", undefined, undefined],
  ["comments", "COMMENTS", undefined, undefined],
];

/** 核心字段名集合（extra 提取用） */
export const CORE_ADIF_FIELDS: ReadonlySet<string> = new Set([
  "STATION_CALLSIGN", "CALL", "QSO_DATE", "TIME_ON", "TIME_OFF", "BAND", "FREQ", "MODE",
  "RST_SENT", "RST_RCVD", "GRIDSQUARE", "MY_GRIDSQUARE", "TX_PWR", "POTA_REF", "COMMENTS",
  "EOR", "EOH",
]);

/** 单条 entry → ADIF 记录行（不含换行）；extra 字段按字段名序追加在核心字段后 */
export function entryToAdifRecord(e: QsoEntry): string {
  let out = "";
  for (const [key, name, type, num] of EXPORT_FIELDS) {
    const raw = e[key];
    if (raw === null || raw === undefined) continue;
    out += field(name, num ? numFmt(raw as number) : String(raw), type);
  }
  if (e.extra) {
    for (const k of Object.keys(e.extra).sort()) {
      out += field(k.toUpperCase(), e.extra[k]);
    }
  }
  return out + "<EOR>";
}

/** 全量导出文件体（ADIF 3.1.4 头 + 记录） */
export function exportAdif(entries: QsoEntry[], version = "dev-local"): string {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const head =
    `hamfirst logbook export\n` +
    `<ADIF_VER:5>3.1.4\n` +
    `<PROGRAMID:8>hamfirst\n` +
    `<PROGRAMVERSION:${version.length}>${version}\n` +
    `<CREATED_TIMESTAMP:8:D>${today}\n` +
    `<EOH>\n`;
  return head + entries.map((e) => entryToAdifRecord(e)).join("\n") + (entries.length ? "\n" : "");
}

// ---------------- ADIF 记录 → entry（导入用） ----------------

export interface ImportParseResult {
  ok: boolean;
  entry?: Omit<QsoEntry, "id">;
  errors?: string[];
}

/**
 * 单条 ADIF 记录 → 归一 entry。必填 CALL/QSO_DATE/TIME_ON/MODE，band 可由 FREQ 推导；
 * 核心之外的 ADIF 字段（COUNTRY/CONTEST_ID/NAME/APP_*…）进 extra（保留原大写字段名）。
 * country 单独小写存 extra.country，供统计 DXCC 计数。
 */
export function adifRecordToEntry(rec: Record<string, string>): ImportParseResult {
  const errors: string[] = [];
  const callsign = (rec.CALL ?? "").trim().toUpperCase();
  const qsoDate = (rec.QSO_DATE ?? "").replace(/-/g, "").trim();
  const timeOn = normalizeTime((rec.TIME_ON ?? "").trim());
  const mode = (rec.MODE ?? "").trim().toUpperCase();
  if (!RE_CALLSIGN.test(callsign)) errors.push("CALL");
  if (!isValidQsoDate(qsoDate)) errors.push("QSO_DATE");
  if (!timeOn) errors.push("TIME_ON");
  if (!RE_MODE.test(mode)) errors.push("MODE");
  const bandRaw = (rec.BAND ?? "").trim();
  const band = bandRaw ? normalizeBand(bandRaw) : null;
  const freqRaw = rec.FREQ ? Number(rec.FREQ.trim()) : NaN;
  const hasFreq = Number.isFinite(freqRaw) && freqRaw > 0;
  let bandOut: string | null = band;
  let freqOut: number | null = hasFreq ? freqRaw : null;
  if (!bandOut && hasFreq) bandOut = bandFromFreq(freqRaw);
  if (!bandOut) errors.push("BAND");
  if (bandOut && hasFreq) {
    const fb = bandFromFreq(freqRaw);
    if (fb && fb !== bandOut) errors.push("BAND/FREQ_CONFLICT");
  }
  if (errors.length) return { ok: false, errors };

  const e: Omit<QsoEntry, "id"> = {
    station_callsign: (rec.STATION_CALLSIGN ?? "").trim().toUpperCase() || null,
    callsign,
    qso_date: qsoDate,
    time_on: timeOn as string,
    time_off: normalizeTime((rec.TIME_OFF ?? "").trim()),
    band: bandOut as string,
    freq: freqOut,
    mode,
    rst_sent: (rec.RST_SENT ?? "").trim() || null,
    rst_rcvd: (rec.RST_RCVD ?? "").trim() || null,
    gridsquare: (rec.GRIDSQUARE ?? "").trim().toUpperCase() || null,
    my_gridsquare: (rec.MY_GRIDSQUARE ?? "").trim().toUpperCase() || null,
    tx_pwr: Number.isFinite(Number(rec.TX_PWR)) && rec.TX_PWR !== undefined && rec.TX_PWR !== "" ? Number(rec.TX_PWR) : null,
    comments: (rec.COMMENTS ?? "").trim() || null,
    pota_ref: (rec.POTA_REF ?? "").trim().toUpperCase() || null,
    source: "import",
    client_uid: null,
    extra: undefined,
  };

  const extra: Record<string, string> = {};
  for (const k of Object.keys(rec)) {
    if (CORE_ADIF_FIELDS.has(k)) continue;
    const v = rec[k];
    if (typeof v === "string" && v !== "") extra[k.toUpperCase()] = v;
  }
  // COUNTRY 保留原字段名进 extra（统计 DXCC=lower(json_extract(extra,'$.COUNTRY'))，见 stats.ts）
  if (Object.keys(extra).length) e.extra = extra;
  return { ok: true, entry: e };
}

/** 去重键（PRD §3.1：callsign+datetime+band；与 qsos 唯一索引同源） */
export function dedupeKey(e: Pick<QsoEntry, "callsign" | "qso_date" | "time_on" | "band">): string {
  return `${e.callsign}|${e.qso_date}|${e.time_on}|${e.band}`;
}
