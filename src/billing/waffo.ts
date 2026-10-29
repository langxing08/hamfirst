/** Waffo MoR 接入骨架（R8.5 任务 3）
 *  - POST /api/webhooks/waffo：HMAC-SHA256 验签（头 Waffo-Signature: t=<ts>,v1=<hex>）
 *  - 事件 created/renewed/canceled/refunded → subscriptions/users.plan 同步 → entitlements 即时生效
 *  - 幂等：webhook_events 表按 event id 去重，重复投递 200 {duplicate:true}
 *  - mock 纪律：staging/prod 无 WAFFO_WEBHOOK_SECRET=501；有 secret 一律强制验签。
 *    本地自测验签用 .dev.vars 测试值（非真实凭据）。
 *  - 本端点无 CSRF（跨源回调），安全完全由签名承担。
 */

import { Env, err, json } from "../common";
import { getEntitlements } from "./entitlements";
import {
  REFUND_WINDOW_DAYS,
  WAFFO_FEE_FIXED,
  WAFFO_FEE_RATE,
  isPaidTier,
  isBillingCycle,
} from "./pricing";

// ---------- 验签 ----------

async function hmacSha256Hex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyWaffoSignature(
  rawBody: string,
  header: string | null,
  secret: string,
): Promise<boolean> {
  if (!header) return false;
  // 格式：t=<unix_ts>,v1=<hmac_hex(ts + "." + body)>
  const m = header.match(/^t=(\d{1,12}),v1=([0-9a-f]{64})$/);
  if (!m) return false;
  const ts = parseInt(m[1], 10);
  if (Math.abs(Date.now() / 1000 - ts) > 300) return false; // 5 分钟时钟偏移窗
  const expect = await hmacSha256Hex(secret, `${m[1]}.${rawBody}`);
  return timingSafeEq(expect, m[2]);
}

// ---------- 事件载荷 ----------

export interface WaffoEvent {
  id: string;
  type: "subscription.created" | "subscription.renewed" | "subscription.canceled" | "subscription.refunded";
  created_at: string;
  data: {
    waffo_sub_id: string;
    user_id: number;
    tier?: string;
    billing_cycle?: string;
    period_end?: string; // ISO
    auto_renew?: boolean;
    refunded_at?: string;
  };
}

const EVENT_TYPES = new Set(["subscription.created", "subscription.renewed", "subscription.canceled", "subscription.refunded"]);

function parseEvent(body: unknown): WaffoEvent | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const d = (typeof b.data === "object" && b.data !== null ? b.data : {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(b.id)) return null;
  if (typeof b.type !== "string" || !EVENT_TYPES.has(b.type)) return null;
  if (typeof d.waffo_sub_id !== "string" || !/^[A-Za-z0-9_-]{4,128}$/.test(d.waffo_sub_id)) return null;
  if (typeof d.user_id !== "number" || !Number.isInteger(d.user_id)) return null;
  if (d.tier !== undefined && !isPaidTier(d.tier)) return null;
  if (d.billing_cycle !== undefined && !isBillingCycle(d.billing_cycle)) return null;
  if (d.period_end !== undefined && (typeof d.period_end !== "string" || Number.isNaN(Date.parse(d.period_end)))) return null;
  return {
    id: b.id,
    type: b.type as WaffoEvent["type"],
    created_at: typeof b.created_at === "string" ? b.created_at : new Date().toISOString(),
    data: {
      waffo_sub_id: d.waffo_sub_id,
      user_id: d.user_id,
      ...(d.tier !== undefined ? { tier: d.tier as string } : {}),
      ...(d.billing_cycle !== undefined ? { billing_cycle: d.billing_cycle as string } : {}),
      ...(d.period_end !== undefined ? { period_end: d.period_end } : {}),
      ...(d.auto_renew !== undefined ? { auto_renew: d.auto_renew === true } : {}),
      ...(typeof d.refunded_at === "string" ? { refunded_at: d.refunded_at } : {}),
    },
  };
}

// ---------- 事件落库（幂等）+ entitlements 同步 ----------

export async function applyWaffoEvent(env: Env, ev: WaffoEvent): Promise<{ duplicate: boolean }> {
  try {
    await env.DB.prepare("INSERT INTO webhook_events (id, event_type) VALUES (?, ?)")
      .bind(ev.id, ev.type)
      .run();
  } catch {
    // 主键冲突=重复投递，直接吞掉（200 上报，防 Waffo 重试风暴）
    return { duplicate: true };
  }

  const now = new Date().toISOString();
  if (ev.type === "subscription.created") {
    if (!ev.data.tier || !ev.data.billing_cycle || !ev.data.period_end) return { duplicate: false };
    const periodEnd = ev.data.period_end;
    await env.DB.prepare(
      `INSERT INTO subscriptions (user_id, tier, billing_cycle, waffo_sub_id, status, auto_renew, period_end, last_charged_at, price_paid)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?, NULL)
       ON CONFLICT(user_id) DO UPDATE SET
         tier=excluded.tier, billing_cycle=excluded.billing_cycle, waffo_sub_id=excluded.waffo_sub_id,
         status='active', auto_renew=excluded.auto_renew, period_end=excluded.period_end,
         last_charged_at=excluded.last_charged_at, price_paid=NULL, canceled_at=NULL, refunded_at=NULL`,
    )
      .bind(ev.data.user_id, ev.data.tier, ev.data.billing_cycle, ev.data.waffo_sub_id,
        ev.data.auto_renew === false ? 0 : 1, periodEnd, now)
      .run();
    await env.DB.prepare("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(ev.data.tier, ev.data.user_id)
      .run();
  } else if (ev.type === "subscription.renewed") {
    if (!ev.data.period_end) return { duplicate: false };
    const sub = await env.DB.prepare("SELECT tier FROM subscriptions WHERE waffo_sub_id = ?")
      .bind(ev.data.waffo_sub_id).first<{ tier: string }>();
    if (!sub) return { duplicate: false }; // 未知订阅：事件已留痕（webhook_events），不重试
    await env.DB.prepare(
      `UPDATE subscriptions SET status='active', period_end=?, last_charged_at=?, canceled_at=NULL, refunded_at=NULL
       WHERE waffo_sub_id = ?`,
    ).bind(ev.data.period_end, now, ev.data.waffo_sub_id).run();
    await env.DB.prepare("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(sub.tier, ev.data.user_id)
      .run();
  } else if (ev.type === "subscription.canceled") {
    // §10.2：取消=立即只读（entitlements 由 canceled_at 推导掉档）+90 天导出窗口
    await env.DB.prepare(
      `UPDATE subscriptions SET status='canceled', canceled_at=COALESCE(canceled_at, ?) WHERE waffo_sub_id = ?`,
    ).bind(now, ev.data.waffo_sub_id).run();
    await env.DB.prepare("UPDATE users SET plan = 'free', updated_at = datetime('now') WHERE id = ?")
      .bind(ev.data.user_id)
      .run();
  } else if (ev.type === "subscription.refunded") {
    await env.DB.prepare(
      `UPDATE subscriptions SET status='canceled',
         canceled_at=COALESCE(canceled_at, ?), refunded_at=COALESCE(refunded_at, ?)
       WHERE waffo_sub_id = ?`,
    ).bind(now, ev.data.refunded_at ?? now, ev.data.waffo_sub_id).run();
    await env.DB.prepare("UPDATE users SET plan = 'free', updated_at = datetime('now') WHERE id = ?")
      .bind(ev.data.user_id)
      .run();
  }
  return { duplicate: false };
}

// ---------- POST /api/webhooks/waffo ----------

export async function handleWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "POST" } });
  const secret = env.WAFFO_WEBHOOK_SECRET;
  if (!secret) {
    // R11 前凭据未到位：staging/prod 明确 501；dev 由 /api/dev/* 注入自测（不裸开无签 webhook）
    return err(501, "NOT_READY");
  }
  const raw = await request.text();
  if (!(await verifyWaffoSignature(raw, request.headers.get("Waffo-Signature"), secret))) {
    return err(403, "SIGNATURE_INVALID");
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const ev = parseEvent(body);
  if (!ev) return err(400, "VALIDATION_FAILED");
  const { duplicate } = await applyWaffoEvent(env, ev);
  return json(200, { ok: true, ...(duplicate ? { duplicate: true } : {}) });
}

// ---------- 退款 7 天窗口（老板 10-25 终裁：7 天无理由，扣已产生手续费 §9） ----------

export interface RefundQuote {
  eligible: boolean;
  window_days: number;
  days_used: number; // 老板口径：购买/扣款当日计入（floor(elapsed)+1）
  charged_amount: number | null;
  fee: { rate_percent: 3.9; fixed: 0.5; amount: number } | null;
  refund_net: number | null;
  currency: "USD";
}

export function refundQuote(
  sub: { last_charged_at: string | null; price_paid: number | null; tier: string; billing_cycle: string },
  now: Date,
): RefundQuote {
  const empty: RefundQuote = {
    eligible: false, window_days: REFUND_WINDOW_DAYS, days_used: 0,
    charged_amount: null, fee: null, refund_net: null, currency: "USD",
  };
  if (!sub.last_charged_at || sub.price_paid === null) return empty;
  const elapsedMs = now.getTime() - new Date(sub.last_charged_at).getTime();
  if (elapsedMs < 0) return empty;
  const elapsedDays = Math.floor(elapsedMs / 86400_000);
  const daysUsed = elapsedDays + 1; // 扣款当日计入
  const eligible = elapsedDays < REFUND_WINDOW_DAYS; // 窗口按已过完整天数计（第 7 天末关闭）
  const feeAmount = Math.round((sub.price_paid * WAFFO_FEE_RATE + WAFFO_FEE_FIXED) * 100) / 100;
  return {
    eligible,
    window_days: REFUND_WINDOW_DAYS,
    days_used: daysUsed,
    charged_amount: sub.price_paid,
    fee: { rate_percent: 3.9, fixed: 0.5, amount: feeAmount },
    refund_net: Math.round((sub.price_paid - feeAmount) * 100) / 100,
    currency: "USD",
  };
}

/** GET /api/billing/refund-quote（登录）——自助取消/退款页数据源 */
export async function handleRefundQuote(request: Request, env: Env, userId: number): Promise<Response> {
  if (request.method !== "GET") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "GET" } });
  const sub = await env.DB.prepare(
    "SELECT last_charged_at, price_paid, tier, billing_cycle, status FROM subscriptions WHERE user_id = ?",
  ).bind(userId).first<{ last_charged_at: string | null; price_paid: number | null; tier: string; billing_cycle: string; status: string }>();
  if (!sub || !sub.last_charged_at || sub.price_paid === null) return err(404, "NOT_FOUND");
  const q = refundQuote(sub, new Date());
  const ent = await getEntitlements(env, userId);
  return json(200, { ...q, subscription_status: sub.status, access_mode: ent.access_mode, export_until: ent.export_until });
}
