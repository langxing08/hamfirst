/**
 * R8.7 任务 4 —— 同步中心骨架（四服务：LoTW/QRZ/eQSL/ClubLog——PRD §3.2/§5 冻结口径，
 * 与 migration 0003 sync_state CHECK 同源；任务卡「HRD/CloudLog」为笔误，以 PRD 为准）
 * 状态机：pending → sent → confirmed｜duplicate｜failed(重试中)（指数退避/熔断=真实现期，行结构已备）
 * 真实 OAuth/适配器后置与登录同期（R11 凭据期）：dev 无凭据=mock 适配器可全流程自测；
 * staging/prod（或有真实凭据行）=501 NOT_READY。凭据=credentials 表 AES-256-GCM 密文，
 * 主密钥 SYNC_MASTER_KEY（Workers Secret，不入库不入代码）；staging/prod 缺主密钥=501。
 */

import { Env, err, json } from "../common";
import { gateRead, gateWriteFeature } from "./entries";

export const SYNC_SERVICES = ["lotw", "qrz", "eqsl", "clublog"] as const;
export type SyncService = (typeof SYNC_SERVICES)[number];

const RUN_BATCH = 100;

function isService(s: string): s is SyncService {
  return (SYNC_SERVICES as readonly string[]).includes(s);
}

// ---------------- GET /api/logbook/sync/overview（状态看板数据管线） ----------------

export async function handleSyncOverview(request: Request, env: Env): Promise<Response> {
  const g = await gateRead(request, env);
  if (g instanceof Response) return g;
  const uid = g.user.id;

  const [counts, creds, recent] = await Promise.all([
    env.DB.prepare("SELECT service, status, COUNT(*) AS c FROM sync_state WHERE user_id = ? GROUP BY service, status")
      .bind(uid).all<{ service: string; status: string; c: number }>(),
    env.DB.prepare("SELECT service, updated_at FROM credentials WHERE user_id = ?").bind(uid)
      .all<{ service: string; updated_at: string }>(),
    env.DB.prepare(
      `SELECT s.service, s.status, s.last_attempt_at, s.confirmed_at, s.retry_count, s.remote_ref,
              q.callsign, q.qso_date, q.time_on, q.band, q.mode
         FROM sync_state s JOIN qsos q ON q.id = s.qso_id
        WHERE s.user_id = ? ORDER BY s.id DESC LIMIT 20`,
    ).bind(uid).all<Record<string, unknown>>(),
  ]);

  const credMap = new Map((creds.results ?? []).map((r) => [r.service, r.updated_at]));
  const STATUSES = ["pending", "sent", "confirmed", "duplicate", "failed"] as const;
  const services = SYNC_SERVICES.map((service) => {
    const counts0: Record<string, number> = {};
    for (const s of STATUSES) counts0[s] = 0;
    for (const row of counts.results ?? []) {
      if (row.service === service) counts0[row.status] = row.c;
    }
    return {
      service,
      credential_configured: credMap.has(service),
      credential_updated_at: credMap.get(service) ?? null,
      /** 真实适配器 R11 接入前：对外恒 false（骨架期 UI 据此显示「未开通」） */
      integration_ready: false,
      counts: counts0,
    };
  });

  return json(200, { services, recent: recent.results ?? [] });
}

// ---------------- POST /api/logbook/sync/queue {service}（待同步排队） ----------------

export async function handleSyncQueue(request: Request, env: Env): Promise<Response> {
  const g = await gateWriteFeature(request, env, "sync_services");
  if (g instanceof Response) return g;
  let body: { service?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const service = typeof body.service === "string" ? body.service : "";
  if (!isService(service)) return err(400, "VALIDATION_FAILED");

  const res = await env.DB.prepare(
    `INSERT INTO sync_state (user_id, qso_id, service, status)
     SELECT ?1, q.id, ?2, 'pending' FROM qsos q
      WHERE q.user_id = ?1
        AND NOT EXISTS (SELECT 1 FROM sync_state s WHERE s.qso_id = q.id AND s.service = ?2 AND s.user_id = ?1)`,
  )
    .bind(g.user.id, service)
    .run();
  return json(200, { ok: true, service, queued: res.meta?.changes ?? 0 });
}

// ---------------- POST /api/logbook/sync/run/:service（状态机驱动） ----------------

export async function handleSyncRun(request: Request, env: Env, serviceRaw: string): Promise<Response> {
  if (!isService(serviceRaw)) return err(404, "NOT_FOUND");
  const g = await gateWriteFeature(request, env, "sync_services");
  if (g instanceof Response) return g;
  const service = serviceRaw;
  const uid = g.user.id;
  const now = new Date().toISOString();

  // 真实适配器后置（与登录同期换 env 即启用）；当前一律骨架：
  //   dev=mock 适配器（上传→sent，回读→confirmed，可全流程自测）；staging/prod=501
  if ((env.ENV_NAME ?? "dev") !== "dev") {
    return err(501, "NOT_READY");
  }

  // 先回读后上行：本次 run 只确认「上一轮已 sent」的行，新 sent 不立刻 confirmed（状态机可观测）
  const down = await env.DB.prepare(
    `UPDATE sync_state SET status='confirmed', last_attempt_at=?4, confirmed_at=?4
      WHERE id IN (SELECT id FROM sync_state WHERE user_id=?1 AND service=?2 AND status='sent' LIMIT ?3)`,
  )
    .bind(uid, service, RUN_BATCH, now)
    .run();
  const up = await env.DB.prepare(
    `UPDATE sync_state SET status='sent', last_attempt_at=?4, remote_ref='mock-'||qso_id
      WHERE id IN (SELECT id FROM sync_state WHERE user_id=?1 AND service=?2 AND status='pending' LIMIT ?3)`,
  )
    .bind(uid, service, RUN_BATCH, now)
    .run();

  return json(200, {
    ok: true,
    service,
    mode: "mock",
    processed: { sent: up.meta?.changes ?? 0, confirmed: down.meta?.changes ?? 0 },
  });
}

// ---------------- 凭据（credentials 表 AES-256-GCM 密文存取；明文永不回落） ----------------

async function deriveKey(env: Env): Promise<CryptoKey | null> {
  // 主密钥缺位：dev 允许本地派生桩（自测用；.dev.vars 可显式给 SYNC_MASTER_KEY）；
  // staging/prod 缺位=501（真实凭据存储红线：不用回退密钥碰真实用户凭据）
  const material = env.SYNC_MASTER_KEY ?? ((env.ENV_NAME ?? "dev") === "dev" ? `dev-only:${env.RATELIMIT_SALT ?? "nosalt"}` : null);
  if (!material) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

const b64 = (b: Uint8Array): string => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};

export async function handleSyncCredPut(request: Request, env: Env, serviceRaw: string): Promise<Response> {
  if (!isService(serviceRaw)) return err(404, "NOT_FOUND");
  const g = await gateWriteFeature(request, env, "sync_services");
  if (g instanceof Response) return g;
  let body: { secret?: unknown; meta?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const secret = typeof body.secret === "string" ? body.secret : "";
  if (!secret || secret.length > 4096) return err(400, "VALIDATION_FAILED");
  const meta = typeof body.meta === "string" ? body.meta.slice(0, 500) : null;

  const key = await deriveKey(env);
  if (!key) return err(501, "NOT_READY");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(secret)),
  );
  const ciphertext = `${b64(iv)}.${b64(ct)}`;

  await env.DB.prepare(
    `INSERT INTO credentials (user_id, service, secret_ciphertext, meta) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, service) DO UPDATE SET secret_ciphertext = excluded.secret_ciphertext,
       meta = excluded.meta, updated_at = datetime('now')`,
  )
    .bind(g.user.id, serviceRaw, ciphertext, meta)
    .run();
  return json(200, { ok: true, service: serviceRaw, configured: true });
}

export async function handleSyncCredDelete(request: Request, env: Env, serviceRaw: string): Promise<Response> {
  if (!isService(serviceRaw)) return err(404, "NOT_FOUND");
  const g = await gateWriteFeature(request, env, "sync_services");
  if (g instanceof Response) return g;
  await env.DB.prepare("DELETE FROM credentials WHERE user_id = ? AND service = ?")
    .bind(g.user.id, serviceRaw)
    .run();
  return json(200, { ok: true, service: serviceRaw, configured: false });
}
