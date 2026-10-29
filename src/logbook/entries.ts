/**
 * R8.7 任务 1 —— 日志 entries CRUD + 分页 + 搜索（API 层）
 * 门控口径（PRD §2.5/§3.1 + R8.5 冻结 entitlements）：
 *   - 读（list/get/stats）：登录即可（取消后的只读模式=可看不可写，§10.2）
 *   - 云端写入/改/删（含 ADIF 导入）：Pro 位 logbook_workbench；free=本地 localStorage 钩子（客户端，不经本 API）
 *   - 免费本地 50 条上限=客户端实现（PRD §3.1 10-27 批），服务端不计数不下发（额度静默）
 * 幂等：client_uid 或 (callsign,qso_date,time_on,band) 唯一冲突 → 200 duplicate:true 返回既有条目
 */

import { Env, err, json, csrfOk } from "../common";
import { SessionUser, getSessionUser } from "../auth";
import { Entitlements, can, getEntitlements } from "../billing/entitlements";
import { Feature } from "../billing/entitlements";
import { QsoEntry, rowToEntry, validateEntryInput, dedupeKey, freqFromBand } from "./adif";

export const LOGIN_CTA = { cta: { kind: "login" as const, url: "/api/auth/google/start" } };
export const UPGRADE_CTA = { cta: { kind: "upgrade" as const, url: "/#pricing" } };

export interface GateOk {
  user: SessionUser;
  ent: Entitlements;
}

/** mutating 写入门：CSRF → 登录 → Pro 权益位（tier=升级引导；readonly=只读模式拒写） */
export async function gateWriteFeature(
  request: Request,
  env: Env,
  feature: Feature,
): Promise<GateOk | Response> {
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  const user = await getSessionUser(request, env);
  if (!user) return err(401, "LOGIN_REQUIRED", LOGIN_CTA);
  const ent = await getEntitlements(env, user.id);
  // 只读模式（取消/退款后）先于档位判定：写入一律 READ_ONLY（§10.2 可看不可写；与契约 §8 收敛同码）
  if (ent.access_mode === "readonly") return err(403, "READ_ONLY");
  const c = can(ent, feature);
  if (!c.allowed) return err(403, "UPGRADE_REQUIRED", UPGRADE_CTA);
  return { user, ent };
}

/** 读门：登录即可（含 readonly——可看不可写） */
export async function gateRead(request: Request, env: Env): Promise<GateOk | Response> {
  const user = await getSessionUser(request, env);
  if (!user) return err(401, "LOGIN_REQUIRED", LOGIN_CTA);
  const ent = await getEntitlements(env, user.id);
  return { user, ent };
}

const SELECT_COLS =
  "id, station_callsign, callsign, qso_date, time_on, time_off, band, freq, mode, rst_sent, rst_rcvd, " +
  "gridsquare, my_gridsquare, tx_pwr, comments, pota_ref, source, client_uid, extra, created_at, updated_at";

// ---------------- GET /api/logbook/entries（list+搜索+分页） ----------------

export async function handleEntriesList(request: Request, env: Env): Promise<Response> {
  const g = await gateRead(request, env);
  if (g instanceof Response) return g;
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 40);
  const band = url.searchParams.get("band");
  const mode = url.searchParams.get("mode");
  let limit = parseInt(url.searchParams.get("limit") ?? "20", 10);
  let offset = parseInt(url.searchParams.get("offset") ?? "0", 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  if (limit > 100) limit = 100;
  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  const where: string[] = ["user_id = ?1"];
  const binds: unknown[] = [g.user.id];
  let bi = 1;
  if (q) {
    where.push(`(callsign LIKE ?${++bi} OR IFNULL(comments,'') LIKE ?${bi} OR IFNULL(gridsquare,'') LIKE ?${bi})`);
    binds.push(`%${q.toUpperCase()}%`);
  }
  if (band) {
    where.push(`band = ?${++bi}`);
    binds.push(band);
  }
  if (mode) {
    where.push(`mode = ?${++bi}`);
    binds.push(mode.toUpperCase());
  }
  const whereSql = where.join(" AND ");

  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM qsos WHERE ${whereSql}`)
    .bind(...binds)
    .first<{ c: number }>();
  const rows = await env.DB.prepare(
    `SELECT ${SELECT_COLS} FROM qsos WHERE ${whereSql} ORDER BY qso_date DESC, time_on DESC, id DESC LIMIT ?${++bi} OFFSET ?${++bi}`,
  )
    .bind(...binds, limit, offset)
    .all<Record<string, unknown>>();

  return json(200, {
    items: (rows.results ?? []).map(rowToEntry),
    total: totalRow?.c ?? 0,
    limit,
    offset,
  });
}

// ---------------- POST /api/logbook/entries ----------------

export async function handleEntryCreate(request: Request, env: Env): Promise<Response> {
  const g = await gateWriteFeature(request, env, "logbook_workbench");
  if (g instanceof Response) return g;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const sourceRaw = typeof body.source === "string" ? body.source : "manual";
  const source = ["manual", "quick", "voice", "import"].includes(sourceRaw) ? (sourceRaw as string) : null;
  if (!source) return err(400, "VALIDATION_FAILED");

  const v = validateEntryInput(body, { partial: false });
  if (!v.ok) return json(400, { error: { code: "VALIDATION_FAILED", message: "Invalid request body.", fields: v.errors } });
  const e = v.values as Required<Pick<QsoEntry, "callsign" | "qso_date" | "time_on" | "mode" | "band">> & QsoEntry;

  try {
    const res = await env.DB.prepare(
      `INSERT INTO qsos (user_id, station_callsign, callsign, qso_date, time_on, time_off, band, freq, mode,
         rst_sent, rst_rcvd, gridsquare, my_gridsquare, tx_pwr, comments, pota_ref, source, client_uid, extra)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19)`,
    )
      .bind(
        g.user.id, e.station_callsign ?? null, e.callsign, e.qso_date, e.time_on, e.time_off ?? null,
        e.band, e.freq ?? null, e.mode, e.rst_sent ?? null, e.rst_rcvd ?? null, e.gridsquare ?? null,
        e.my_gridsquare ?? null, e.tx_pwr ?? null, e.comments ?? null, e.pota_ref ?? null,
        source, e.client_uid ?? null, e.extra ? JSON.stringify(e.extra) : null,
      )
      .run();
    const id = res.meta?.last_row_id as number | undefined;
    const row = id
      ? await env.DB.prepare(`SELECT ${SELECT_COLS} FROM qsos WHERE id = ?`).bind(id).first<Record<string, unknown>>()
      : null;
    return json(201, { ok: true, entry: row ? rowToEntry(row) : null });
  } catch (dbe) {
    const msg = String(dbe);
    if (msg.includes("UNIQUE constraint failed")) {
      // 幂等：client_uid 或五元组冲突 → 返回既有条目 duplicate:true（不重复入库）
      const existing = e.client_uid
        ? await env.DB.prepare(`SELECT ${SELECT_COLS} FROM qsos WHERE user_id = ? AND client_uid = ?`)
            .bind(g.user.id, e.client_uid).first<Record<string, unknown>>()
        : await env.DB.prepare(
            `SELECT ${SELECT_COLS} FROM qsos WHERE user_id = ? AND callsign = ? AND qso_date = ? AND time_on = ? AND band = ?`,
          )
            .bind(g.user.id, e.callsign, e.qso_date, e.time_on, e.band).first<Record<string, unknown>>();
      if (existing) return json(200, { ok: true, duplicate: true, entry: rowToEntry(existing) });
    }
    console.error("entry create", dbe);
    return err(500, "INTERNAL");
  }
}

// ---------------- GET/PATCH/DELETE /api/logbook/entries/:id ----------------

export async function handleEntryGet(request: Request, env: Env, idRaw: string): Promise<Response> {
  const g = await gateRead(request, env);
  if (g instanceof Response) return g;
  const row = await env.DB.prepare(`SELECT ${SELECT_COLS} FROM qsos WHERE id = ? AND user_id = ?`)
    .bind(Number(idRaw), g.user.id).first<Record<string, unknown>>();
  if (!row) return err(404, "NOT_FOUND");
  return json(200, { entry: rowToEntry(row) });
}

export async function handleEntryPatch(request: Request, env: Env, idRaw: string): Promise<Response> {
  const g = await gateWriteFeature(request, env, "logbook_workbench");
  if (g instanceof Response) return g;
  const id = Number(idRaw);
  const row = await env.DB.prepare(`SELECT ${SELECT_COLS} FROM qsos WHERE id = ? AND user_id = ?`)
    .bind(id, g.user.id).first<Record<string, unknown>>();
  if (!row) return err(404, "NOT_FOUND");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const v = validateEntryInput(body, { partial: true });
  if (!v.ok) return json(400, { error: { code: "VALIDATION_FAILED", message: "Invalid request body.", fields: v.errors } });
  const cur = rowToEntry(row);
  const merged: QsoEntry = { ...cur, ...v.values } as QsoEntry;
  // band/freq 联动：单改其一时补全另一侧口径不变（freq 显式给了就尊重，band 缺则重推）
  if (v.values.freq !== undefined && v.values.band === undefined) {
    const b = merged.freq !== null ? merged.freq : freqFromBand(merged.band);
    merged.freq = b ?? null;
  }

  try {
    await env.DB.prepare(
      `UPDATE qsos SET station_callsign=?1, callsign=?2, qso_date=?3, time_on=?4, time_off=?5, band=?6, freq=?7,
         mode=?8, rst_sent=?9, rst_rcvd=?10, gridsquare=?11, my_gridsquare=?12, tx_pwr=?13, comments=?14,
         pota_ref=?15, extra=?16, updated_at=datetime('now') WHERE id=?17`,
    )
      .bind(
        merged.station_callsign, merged.callsign, merged.qso_date, merged.time_on, merged.time_off,
        merged.band, merged.freq, merged.mode, merged.rst_sent, merged.rst_rcvd, merged.gridsquare,
        merged.my_gridsquare, merged.tx_pwr, merged.comments, merged.pota_ref,
        merged.extra ? JSON.stringify(merged.extra) : null, id,
      )
      .run();
  } catch (dbe) {
    const msg = String(dbe);
    if (msg.includes("UNIQUE constraint failed")) {
      return json(409, { error: { code: "VALIDATION_FAILED", message: "Invalid request body.", fields: [{ field: "callsign/qso_date/time_on/band", reason: "与另一条云端日志判重" }] } });
    }
    console.error("entry patch", dbe);
    return err(500, "INTERNAL");
  }
  const fresh = await env.DB.prepare(`SELECT ${SELECT_COLS} FROM qsos WHERE id = ?`).bind(id).first<Record<string, unknown>>();
  return json(200, { ok: true, entry: fresh ? rowToEntry(fresh) : null });
}

export async function handleEntryDelete(request: Request, env: Env, idRaw: string): Promise<Response> {
  const g = await gateWriteFeature(request, env, "logbook_workbench");
  if (g instanceof Response) return g;
  const res = await env.DB.prepare("DELETE FROM qsos WHERE id = ? AND user_id = ?")
    .bind(Number(idRaw), g.user.id).run();
  if ((res.meta?.changes ?? 0) === 0) return err(404, "NOT_FOUND");
  await env.DB.prepare("DELETE FROM sync_state WHERE qso_id = ? AND user_id = ?").bind(Number(idRaw), g.user.id).run();
  return json(200, { ok: true });
}
