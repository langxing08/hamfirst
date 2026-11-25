/** PayPal Subscriptions 接入（R11.1，整体替换已废弃的 Waffo 骨架 src/billing/waffo.ts）
 *  - OAuth2 client_credentials 取 token；endpoint 按 PAYPAL_MODE 切：sandbox=api-m.sandbox.paypal.com / live=api-m.paypal.com；
 *    PAYPAL_API_BASE 可覆盖（本地自测 mock，同 SWPC_BASE 纪律）
 *  - checkout：POST /v1/billing/subscriptions（plan_id 按 tier/cycle 从 env 取；custom_id=用户 id 供事件回传定位）
 *  - webhook：POST /v1/notifications/verify-webhook-signature（PayPal 证书签名体系，非 HMAC；需 PAYPAL_WEBHOOK_ID）
 *    事件：BILLING.SUBSCRIPTION.ACTIVATED / CANCELLED / EXPIRED / SUSPENDED + PAYMENT.SALE.COMPLETED（+ .REFUNDED）
 *    落地口径（与 R8.5 相同红线）：
 *      ACTIVATED / SALE → 升档/续期（users.plan 同步，entitlements 即时生效）
 *      CANCELLED / EXPIRED / REFUNDED → 立即降档 free + 90 天导出窗（§10.2）
 *      SUSPENDED → past_due（宽限至 period_end；PayPal 后续 CANCELLED/激活事件接管终态）
 *  - cancel：POST /v1/billing/subscriptions/{id}/cancel（reason USER_REQUESTED）→ 本地即时降档口径不变
 *  - 退款 quote：费率按 env REFUND_FEE_PERCENT/REFUND_FEE_FIXED（老板 2026-11-04 终裁 3.49%+$0.49，缺省回落 pricing.ts）
 *  - mock 纪律：缺 PAYPAL_CLIENT_ID/SECRET（webhook 另需 PAYPAL_WEBHOOK_ID）→ 501 NOT_READY；dev 缺凭据=mock 收银台
 *  - 幂等：webhook_events 按 PayPal 事件 id（WH-xxx）去重，重复投递 200 {duplicate:true}
 *  - 本端点无 CSRF（跨源回调），安全完全由 PayPal 证书签名验证承担。
 */

import { Env, err, json } from "../common";
import { getEntitlements } from "./entitlements";
import {
  REFUND_WINDOW_DAYS,
  REFUND_FEE_PERCENT_DEFAULT,
  REFUND_FEE_FIXED_DEFAULT,
  PaidTier,
  BillingCycle,
  isPaidTier,
  isBillingCycle,
} from "./pricing";

// ---------- 基础：endpoint / token / 凭据判定 ----------

export function paypalBase(env: Env): string {
  if (env.PAYPAL_API_BASE) return env.PAYPAL_API_BASE;
  return env.PAYPAL_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export function hasPayPalCreds(env: Env): boolean {
  return Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET);
}

export class PayPalError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** OAuth2 client_credentials（每操作取一次；Workers 实例短寿命，不做跨请求缓存） */
export async function getPayPalToken(env: Env): Promise<string> {
  const basic = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`);
  const resp = await fetch(`${paypalBase(env)}/v1/oauth2/token`, {
    method: "POST",
    headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!resp.ok) throw new PayPalError(resp.status, "paypal token failed");
  const data = (await resp.json()) as { access_token?: string };
  if (!data.access_token) throw new PayPalError(502, "paypal token malformed");
  return data.access_token;
}

// ---------- plan_id ↔ tier/cycle 映射（scripts/paypal-setup.mjs 产出后回填 env） ----------

export function planIdFor(env: Env, tier: PaidTier, cycle: BillingCycle): string | undefined {
  return (
    (tier === "basic" ? (cycle === "monthly" ? env.PAYPAL_PLAN_BASIC_MONTHLY : env.PAYPAL_PLAN_BASIC_YEARLY)
                      : (cycle === "monthly" ? env.PAYPAL_PLAN_PRO_MONTHLY : env.PAYPAL_PLAN_PRO_YEARLY)) || undefined
  );
}

/** 四档 plan_id 是否全部回填（R17.7：billingProviderReady 用；任一缺失=该通道 checkout 必 501，不猜） */
export function paypalPlansConfigured(env: Env): boolean {
  return (["basic", "pro"] as const).every((tier) =>
    (["monthly", "yearly"] as const).every((cycle) => Boolean(planIdFor(env, tier, cycle))));
}

export function tierCycleFromPlanId(env: Env, planId: string): { tier: PaidTier; cycle: BillingCycle } | null {
  for (const tier of ["basic", "pro"] as const) {
    for (const cycle of ["monthly", "yearly"] as const) {
      if (planIdFor(env, tier, cycle) === planId) return { tier, cycle };
    }
  }
  return null;
}

// ---------- checkout：创建订阅 → approval link ----------

export async function createPayPalSubscription(
  env: Env,
  opts: { tier: PaidTier; cycle: BillingCycle; userId: number; return_url: string; cancel_url: string },
): Promise<{ approvalUrl: string; subscriptionId: string }> {
  const planId = planIdFor(env, opts.tier, opts.cycle);
  if (!planId) throw new PayPalError(501, "plan id not configured"); // 配置不齐=NOT_READY，不猜
  const token = await getPayPalToken(env);
  const resp = await fetch(`${paypalBase(env)}/v1/billing/subscriptions`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      plan_id: planId,
      custom_id: String(opts.userId), // 事件回传定位用户（webhook 无会话）
      application_context: {
        brand_name: "HamFirst",
        locale: "en-US",
        user_action: "SUBSCRIBE_NOW",
        shipping_preference: "NO_SHIPPING",
        return_url: opts.return_url,
        cancel_url: opts.cancel_url,
      },
    }),
  });
  if (!resp.ok) throw new PayPalError(resp.status, "paypal create subscription failed");
  const data = (await resp.json()) as { id?: string; links?: { href: string; rel: string }[] };
  const approve = data.links?.find((l) => l.rel === "approve");
  if (!data.id || !approve) throw new PayPalError(502, "paypal create subscription malformed");
  return { approvalUrl: approve.href, subscriptionId: data.id };
}

// ---------- 用户侧取消：PayPal API + 本地即时降档 ----------

export async function cancelPayPalSubscription(env: Env, subscriptionId: string): Promise<void> {
  const token = await getPayPalToken(env);
  const resp = await fetch(`${paypalBase(env)}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ reason: "USER_REQUESTED" }), // 不想续费的用户由前端引导走「不自动续订」口径，API 层只承载即刻取消
  });
  if (!resp.ok && resp.status !== 204) throw new PayPalError(resp.status, "paypal cancel failed");
}

// ---------- webhook 验签（PayPal 证书签名体系，非 HMAC） ----------

export async function verifyPayPalSignature(env: Env, headers: Headers, rawBody: string): Promise<boolean> {
  // 头五件套缺一=格式即拒（不发起上游调用）
  const authAlgo = headers.get("paypal-auth-algo");
  const certUrl = headers.get("paypal-cert-url");
  const transmissionId = headers.get("paypal-transmission-id");
  const transmissionSig = headers.get("paypal-transmission-sig");
  const transmissionTime = headers.get("paypal-transmission-time");
  if (!authAlgo || !certUrl || !transmissionId || !transmissionSig || !transmissionTime) return false;
  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return false;
  }
  const token = await getPayPalToken(env);
  const resp = await fetch(`${paypalBase(env)}/v1/notifications/verify-webhook-signature`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSig,
      transmission_time: transmissionTime,
      webhook_id: env.PAYPAL_WEBHOOK_ID,
      webhook_event: event,
    }),
  });
  if (!resp.ok) return false;
  const data = (await resp.json()) as { verification_status?: string };
  return data.verification_status === "SUCCESS";
}

// ---------- 事件归一化 ----------

export type BillingEventType =
  | "ACTIVATED"   // BILLING.SUBSCRIPTION.ACTIVATED → 升档
  | "RENEWED"     // PAYMENT.SALE.COMPLETED → 续期+扣款留痕
  | "CANCELLED"   // BILLING.SUBSCRIPTION.CANCELLED → 立即降档+90 天窗
  | "EXPIRED"     // BILLING.SUBSCRIPTION.EXPIRED → 同 CANCELLED
  | "SUSPENDED"   // BILLING.SUBSCRIPTION.SUSPENDED → past_due 宽限至 period_end
  | "REFUNDED";   // PAYMENT.SALE.REFUNDED（老板侧退款）→ 同 CANCELLED + refunded_at（dev 注入器同型）

export interface BillingEvent {
  id: string;
  type: BillingEventType;
  created_at: string;
  /** 收款通道（R15.1 双通道）：缺省 paypal=存量口径；waffo=本事件来自 /api/webhooks/waffo */
  provider?: "paypal" | "waffo";
  data: {
    sub_id: string;              // PayPal subscription id（D1 provider_sub_id）
    user_id: number | null;      // custom_id 回传
    tier?: PaidTier;
    billing_cycle?: BillingCycle;
    period_end?: string;         // ISO
    amount?: number;             // SALE 扣款额（续期留痕）
  };
}

const SUB_EVENT_MAP: Record<string, BillingEventType> = {
  "BILLING.SUBSCRIPTION.ACTIVATED": "ACTIVATED",
  "BILLING.SUBSCRIPTION.CANCELLED": "CANCELLED",
  "BILLING.SUBSCRIPTION.EXPIRED": "EXPIRED",
  "BILLING.SUBSCRIPTION.SUSPENDED": "SUSPENDED",
};

function cycleDays(cycle: BillingCycle): number {
  return cycle === "yearly" ? 365 : 30;
}

/** PayPal webhook 载荷 → 归一事件；无法识别/缺关键字段 → null（400 口径） */
export function parsePayPalWebhook(env: Env, body: unknown): BillingEvent | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const r = (typeof b.resource === "object" && b.resource !== null ? b.resource : {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !/^[A-Za-z0-9-]{8,128}$/.test(b.id)) return null;
  if (typeof b.event_type !== "string") return null;

  let type: BillingEventType | null = null;
  let subId = "";
  let planId: string | null = null;
  let startTime: string | null = null;
  let nextBilling: string | null = null;
  let amount: number | undefined;

  if (SUB_EVENT_MAP[b.event_type]) {
    type = SUB_EVENT_MAP[b.event_type];
    if (typeof r.id !== "string" || !/^[A-Za-z0-9-]{4,128}$/.test(r.id)) return null;
    subId = r.id;
    if (typeof r.plan_id === "string") planId = r.plan_id;
    if (typeof r.start_time === "string" && !Number.isNaN(Date.parse(r.start_time))) startTime = r.start_time;
    const bi = (typeof r.billing_info === "object" && r.billing_info !== null ? r.billing_info : {}) as Record<string, unknown>;
    if (typeof bi.next_billing_time === "string" && !Number.isNaN(Date.parse(bi.next_billing_time))) nextBilling = bi.next_billing_time;
  } else if (b.event_type === "PAYMENT.SALE.COMPLETED" || b.event_type === "PAYMENT.SALE.REFUNDED") {
    type = b.event_type === "PAYMENT.SALE.COMPLETED" ? "RENEWED" : "REFUNDED";
    if (typeof r.billing_agreement_id !== "string" || !/^[A-Za-z0-9-]{4,128}$/.test(r.billing_agreement_id)) return null;
    subId = r.billing_agreement_id;
    const amt = (typeof r.amount === "object" && r.amount !== null ? r.amount : {}) as Record<string, unknown>;
    if (typeof amt.total === "string") {
      const n = Number(amt.total);
      if (!Number.isNaN(n)) amount = n;
    }
  }
  if (!type) return null;

  let userId: number | null = null;
  if (typeof r.custom_id === "string" && /^\d{1,10}$/.test(r.custom_id)) userId = parseInt(r.custom_id, 10);

  let tier: PaidTier | undefined;
  let cycle: BillingCycle | undefined;
  let periodEnd: string | undefined;
  if (planId) {
    const m = tierCycleFromPlanId(env, planId);
    if (m) { tier = m.tier; cycle = m.cycle; }
  }
  if (type === "ACTIVATED" && cycle) {
    periodEnd = nextBilling ?? (startTime ? new Date(new Date(startTime).getTime() + cycleDays(cycle) * 86400_000).toISOString() : undefined);
  } else if (type === "RENEWED") {
    // P1-1（R17.5）：SALE.COMPLETED 载荷无周期信息，此处不再硬写 +30 天；period_end 留空，
    // 由落库层按订阅行 billing_cycle（月/年）顺延（年付=+365 天）。
  }

  return {
    id: b.id,
    type,
    created_at: typeof b.create_time === "string" ? b.create_time : new Date().toISOString(),
    data: {
      sub_id: subId,
      user_id: userId,
      ...(tier !== undefined ? { tier } : {}),
      ...(cycle !== undefined ? { billing_cycle: cycle } : {}),
      ...(periodEnd !== undefined ? { period_end: periodEnd } : {}),
      ...(amount !== undefined ? { amount } : {}),
    },
  };
}

// ---------- 事件落库（幂等）+ entitlements 同步 ----------

/** 幂等标记 + 业务写合成一次 D1 batch（单事务：任一语句失败整体回滚，provider 重试可重放）。
 *  P1-2（R17.5）前：标记先落、业务分步 → 中途失败后重试撞主键被当 duplicate 吞掉，事件永久丢失。
 *  失败后回查 webhook_events：id 已存在=并发重复投递（duplicate:true 吞掉防重试风暴）；不存在=真失败，向上抛 → 500 → 重试重放。 */
async function commitBillingEvent(env: Env, ev: BillingEvent, stmts: D1PreparedStatement[]): Promise<{ duplicate: boolean }> {
  const marker = env.DB.prepare("INSERT INTO webhook_events (id, event_type) VALUES (?, ?)").bind(ev.id, ev.type);
  try {
    await env.DB.batch([marker, ...stmts]);
    return { duplicate: false };
  } catch (e) {
    const seen = await env.DB.prepare("SELECT id FROM webhook_events WHERE id = ?").bind(ev.id).first<{ id: string }>();
    if (seen) return { duplicate: true };
    throw e;
  }
}

export async function applyBillingEvent(env: Env, ev: BillingEvent): Promise<{ duplicate: boolean }> {
  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];
  if (ev.type === "ACTIVATED") {
    // tier/cycle 优先 plan_id 映射；映射不到时回落既有订阅行（防 plan env 漏配丢事件）
    let { tier, billing_cycle } = ev.data;
    let userId = ev.data.user_id;
    if (!tier || !billing_cycle || userId === null) {
      const row = await env.DB.prepare(
        "SELECT user_id, tier, billing_cycle FROM subscriptions WHERE provider_sub_id = ?",
      ).bind(ev.data.sub_id).first<{ user_id: number; tier: string; billing_cycle: string }>();
      if (row) {
        userId ??= row.user_id;
        tier ??= isPaidTier(row.tier) ? row.tier : undefined;
        billing_cycle ??= isBillingCycle(row.billing_cycle) ? row.billing_cycle : undefined;
      }
    }
    if (!tier || !billing_cycle || userId === null || !ev.data.period_end) return commitBillingEvent(env, ev, []); // 留痕不动作
    // R17.9 用户存在性守卫：subscriptions.user_id 外键 REFERENCES users(id)（0003_reserved_v15.sql:78）——
    // 下单后删号/用户行被清理时，直接 INSERT 撞外键 → 500 → provider 无限重试（staging 沙箱实测 Waffo 重试 4 次）。
    // 与「未知订阅」同口径：留痕、不动作、200（钱在 provider 侧有记录，人工可查 webhook_events 补开）。
    const user = await env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first<{ id: number }>();
    if (!user) return commitBillingEvent(env, ev, []); // 留痕不动作
    stmts.push(
      env.DB.prepare(
        `INSERT INTO subscriptions (user_id, tier, billing_cycle, provider_sub_id, status, auto_renew, period_end, last_charged_at, price_paid, provider)
         VALUES (?, ?, ?, ?, 'active', 1, ?, ?, NULL, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           tier=excluded.tier, billing_cycle=excluded.billing_cycle, provider_sub_id=excluded.provider_sub_id,
           status='active', auto_renew=1, period_end=excluded.period_end,
           last_charged_at=excluded.last_charged_at, price_paid=NULL, canceled_at=NULL, refunded_at=NULL,
           provider=excluded.provider`,
      ).bind(userId, tier, billing_cycle, ev.data.sub_id, ev.data.period_end, now, ev.provider ?? "paypal"),
      env.DB.prepare("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ?").bind(tier, userId),
    );
  } else if (ev.type === "RENEWED") {
    const sub = await env.DB.prepare("SELECT tier, billing_cycle, period_end FROM subscriptions WHERE provider_sub_id = ?")
      .bind(ev.data.sub_id).first<{ tier: string; billing_cycle: string; period_end: string }>();
    if (!sub) return commitBillingEvent(env, ev, []); // 未知订阅：事件已留痕，不重试
    // 周期真值=订阅行 billing_cycle（月=+30 / 年=+365；P1-1 修复：不再被 SALE 事件缩成 +30 天）；事件自带真值优先
    const periodEnd = ev.data.period_end
      ?? new Date(Date.now() + cycleDays(sub.billing_cycle as BillingCycle) * 86400_000).toISOString();
    stmts.push(
      env.DB.prepare(
        `UPDATE subscriptions SET status='active', period_end=?, last_charged_at=?, canceled_at=NULL, refunded_at=NULL
         WHERE provider_sub_id = ?`,
      ).bind(periodEnd, now, ev.data.sub_id),
    );
    if (ev.data.amount !== undefined) {
      stmts.push(env.DB.prepare("UPDATE subscriptions SET price_paid = ? WHERE provider_sub_id = ?")
        .bind(ev.data.amount, ev.data.sub_id));
    }
    if (ev.data.user_id !== null) {
      stmts.push(env.DB.prepare("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ?")
        .bind(sub.tier, ev.data.user_id));
    }
  } else if (ev.type === "CANCELLED" || ev.type === "EXPIRED") {
    // §10.2：取消=立即只读（entitlements 由 canceled_at 推导掉档）+90 天导出窗口
    stmts.push(
      env.DB.prepare(
        `UPDATE subscriptions SET status='canceled', canceled_at=COALESCE(canceled_at, ?) WHERE provider_sub_id = ?`,
      ).bind(now, ev.data.sub_id),
    );
    if (ev.data.user_id !== null) {
      stmts.push(env.DB.prepare("UPDATE users SET plan = 'free', updated_at = datetime('now') WHERE id = ?")
        .bind(ev.data.user_id));
    } else {
      stmts.push(env.DB.prepare(
        `UPDATE users SET plan = 'free', updated_at = datetime('now')
         WHERE id = (SELECT user_id FROM subscriptions WHERE provider_sub_id = ?)`,
      ).bind(ev.data.sub_id));
    }
  } else if (ev.type === "SUSPENDED") {
    // 暂停（多为扣款失败重试期）：past_due 宽限至 period_end，终态由后续 CANCELLED/ACTIVATED 事件接管
    stmts.push(env.DB.prepare("UPDATE subscriptions SET status='past_due' WHERE provider_sub_id = ?").bind(ev.data.sub_id));
  } else if (ev.type === "REFUNDED") {
    stmts.push(
      env.DB.prepare(
        `UPDATE subscriptions SET status='canceled',
           canceled_at=COALESCE(canceled_at, ?), refunded_at=COALESCE(refunded_at, ?)
         WHERE provider_sub_id = ?`,
      ).bind(now, ev.created_at || now, ev.data.sub_id),
    );
    if (ev.data.user_id !== null) {
      stmts.push(env.DB.prepare("UPDATE users SET plan = 'free', updated_at = datetime('now') WHERE id = ?")
        .bind(ev.data.user_id));
    }
  }
  return commitBillingEvent(env, ev, stmts);
}

// ---------- POST /api/webhooks/paypal ----------

export async function handlePayPalWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "POST" } });
  if (!hasPayPalCreds(env) || !env.PAYPAL_WEBHOOK_ID) {
    // R11 凭据未到位：staging/prod 明确 501；dev 由 /api/dev/billing-event 注入自测（不裸开无签 webhook）
    return err(501, "NOT_READY");
  }
  const raw = await request.text();
  if (!(await verifyPayPalSignature(env, request.headers, raw))) {
    return err(403, "SIGNATURE_INVALID");
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const ev = parsePayPalWebhook(env, body);
  if (!ev) return err(400, "VALIDATION_FAILED");
  const { duplicate } = await applyBillingEvent(env, ev);
  return json(200, { ok: true, ...(duplicate ? { duplicate: true } : {}) });
}

// ---------- 退款 7 天窗口（老板 10-25 终裁；费率 env 配置，2026-11-04 终裁 3.49%+$0.49） ----------

export interface RefundQuote {
  eligible: boolean;
  window_days: number;
  days_used: number; // 老板口径：购买/扣款当日计入（floor(elapsed)+1）
  charged_amount: number | null;
  fee: { rate_percent: number; fixed: number; amount: number } | null;
  refund_net: number | null;
  currency: "USD";
}

export function refundFeeConfig(env: Env): { rate_percent: number; fixed: number } {
  const percent = Number(env.REFUND_FEE_PERCENT);
  const fixed = Number(env.REFUND_FEE_FIXED);
  return {
    rate_percent: Number.isFinite(percent) && percent > 0 && percent < 100 ? percent : REFUND_FEE_PERCENT_DEFAULT,
    fixed: Number.isFinite(fixed) && fixed >= 0 ? fixed : REFUND_FEE_FIXED_DEFAULT,
  };
}

export function refundQuote(
  sub: { last_charged_at: string | null; price_paid: number | null; tier: string; billing_cycle: string },
  now: Date,
  fee: { rate_percent: number; fixed: number },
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
  const feeAmount = Math.round((sub.price_paid * (fee.rate_percent / 100) + fee.fixed) * 100) / 100;
  return {
    eligible,
    window_days: REFUND_WINDOW_DAYS,
    days_used: daysUsed,
    charged_amount: sub.price_paid,
    fee: { rate_percent: fee.rate_percent, fixed: fee.fixed, amount: feeAmount },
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
  const q = refundQuote(sub, new Date(), refundFeeConfig(env));
  const ent = await getEntitlements(env, userId);
  return json(200, { ...q, subscription_status: sub.status, access_mode: ent.access_mode, export_until: ent.export_until });
}
