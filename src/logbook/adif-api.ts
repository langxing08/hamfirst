/**
 * R8.7 任务 2 —— ADIF 导入导出 API 层（解析/序列化纯函数在 adif.ts）
 * 红线：
 *  - 导出（AC3/§10.2）：全档免费不限订阅状态；取消后 readonly 开放至 export_until（90 天），过期 403 EXPORT_WINDOW_CLOSED
 *  - 导入（云端入库=Pro 工作台一环，PRD §3.1 10-27 批「ADIF 导入=Pro」；本地免费层导入归客户端后续做）
 * 两步导入：?preview=1 只算不动库（去重预览：callsign+datetime+band）；不带 preview 落库（跳过重复）。
 */

import { Env, err, json } from "../common";
import { can } from "../billing/entitlements";
import { gateRead, gateWriteFeature } from "./entries";
import {
  QsoEntry, rowToEntry, parseAdif, exportAdif, adifRecordToEntry, dedupeKey,
} from "./adif";

const MAX_BODY_CHARS = 2_000_000; // 2MB ADIF 文本
const MAX_RECORDS = 5000;

const SELECT_COLS =
  "id, station_callsign, callsign, qso_date, time_on, time_off, band, freq, mode, rst_sent, rst_rcvd, " +
  "gridsquare, my_gridsquare, tx_pwr, comments, pota_ref, source, client_uid, extra, created_at, updated_at";

// ---------------- GET /api/logbook/adif/export ----------------

export async function handleAdifExport(request: Request, env: Env): Promise<Response> {
  const g = await gateRead(request, env);
  if (g instanceof Response) return g;
  // AC3：数据出口不设付费墙；readonly 模式只看 90 天窗口
  const c = can(g.ent, "adif_export");
  if (!c.allowed) {
    return err(403, "EXPORT_WINDOW_CLOSED");
  }
  const rows = await env.DB.prepare(
    `SELECT ${SELECT_COLS} FROM qsos WHERE user_id = ? ORDER BY qso_date ASC, time_on ASC, id ASC`,
  ).bind(g.user.id).all<Record<string, unknown>>();
  const entries = (rows.results ?? []).map(rowToEntry);
  const body = exportAdif(entries, env.VERSION ?? "dev-local");
  const fname = `hamfirst-logbook-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.adi`;
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${fname}"`,
      "x-adif-count": String(entries.length),
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// ---------------- POST /api/logbook/adif/import（preview / commit） ----------------

interface ImportOutcome {
  ok: boolean;
  preview: boolean;
  records_total: number;
  valid: number;
  new: number;
  duplicates: number;
  invalid: number;
  imported?: number;
  sample_new?: Array<Pick<QsoEntry, "callsign" | "qso_date" | "time_on" | "band" | "mode">>;
  sample_duplicates?: string[];
  sample_errors?: Array<{ index: number; missing: string[] }>;
}

async function runImport(request: Request, env: Env, preview: boolean, userId: number): Promise<Response> {
  const ctype = (request.headers.get("content-type") ?? "").toLowerCase();
  let text = "";
  if (ctype.includes("application/json")) {
    try {
      const b = (await request.json()) as { adif?: unknown };
      if (typeof b.adif === "string") text = b.adif;
    } catch {
      /* fallthrough */
    }
  } else {
    text = await request.text();
  }
  if (!text.trim()) return err(400, "VALIDATION_FAILED");
  if (text.length > MAX_BODY_CHARS) return err(413, "VALIDATION_FAILED");

  const parsed = parseAdif(text);
  if (parsed.records.length > MAX_RECORDS) {
    return json(400, { error: { code: "VALIDATION_FAILED", message: "Invalid request body.", hint: `单次上限 ${MAX_RECORDS} 条` } });
  }

  // 解析+归一
  const candidates: Array<Omit<QsoEntry, "id">> = [];
  const invalid: Array<{ index: number; missing: string[] }> = [];
  parsed.records.forEach((rec, i) => {
    const r = adifRecordToEntry(rec);
    if (r.ok && r.entry) candidates.push(r.entry);
    else invalid.push({ index: i + 1, missing: r.errors ?? ["PARSE"] });
  });

  // 库内判重（五元组；与 qsos 唯一索引同源）+ 文件内自判重
  const existingRows = await env.DB.prepare(
    "SELECT callsign, qso_date, time_on, band FROM qsos WHERE user_id = ?",
  ).bind(userId).all<{ callsign: string; qso_date: string; time_on: string; band: string }>();
  const existingKeys = new Set((existingRows.results ?? []).map((r) => dedupeKey(r)));

  const seen = new Set<string>();
  const fresh: Array<Omit<QsoEntry, "id">> = [];
  let duplicates = 0;
  const dupSamples: string[] = [];
  for (const e of candidates) {
    const k = dedupeKey(e);
    if (existingKeys.has(k) || seen.has(k)) {
      duplicates++;
      if (dupSamples.length < 5) dupSamples.push(k);
      continue;
    }
    seen.add(k);
    fresh.push(e);
  }

  const out: ImportOutcome = {
    ok: true,
    preview,
    records_total: parsed.records.length,
    valid: candidates.length,
    new: fresh.length,
    duplicates,
    invalid: invalid.length,
    sample_new: fresh.slice(0, 3).map((e) => ({ callsign: e.callsign, qso_date: e.qso_date, time_on: e.time_on, band: e.band, mode: e.mode })),
    sample_duplicates: dupSamples,
    sample_errors: invalid.slice(0, 5),
  };

  if (preview) return json(200, out);

  // 落库（分批；冲突跳过=幂等）
  let imported = 0;
  for (let i = 0; i < fresh.length; i += 20) {
    const chunk = fresh.slice(i, i + 20);
    const stmts = chunk.map((e) =>
      env.DB.prepare(
        `INSERT OR IGNORE INTO qsos (user_id, station_callsign, callsign, qso_date, time_on, time_off, band, freq, mode,
           rst_sent, rst_rcvd, gridsquare, my_gridsquare, tx_pwr, comments, pota_ref, source, client_uid, extra)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'import', NULL, ?)`,
      ).bind(
        userId, e.station_callsign, e.callsign, e.qso_date, e.time_on, e.time_off, e.band, e.freq,
        e.mode, e.rst_sent, e.rst_rcvd, e.gridsquare, e.my_gridsquare, e.tx_pwr, e.comments, e.pota_ref,
        e.extra ? JSON.stringify(e.extra) : null,
      ),
    );
    const results = await env.DB.batch(stmts);
    for (const r of results) imported += r.meta?.changes ?? 0;
  }
  out.imported = imported;
  return json(200, out);
}

export async function handleAdifImport(request: Request, env: Env): Promise<Response> {
  const g = await gateWriteFeature(request, env, "logbook_workbench");
  if (g instanceof Response) return g;
  const url = new URL(request.url);
  const preview = ["1", "true"].includes((url.searchParams.get("preview") ?? "").toLowerCase());
  return runImport(request, env, preview, g.user.id);
}
