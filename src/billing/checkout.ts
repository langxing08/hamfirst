/** Waffo checkout 骨架（R8.5）——真凭据（WAFFO_API_KEY）到位=只改 env 不改码
 *  - POST /api/billing/checkout（登录+CSRF）：入参 tier/billing_cycle/auto_renew 以服务端 pricing.ts 为唯一真源校验；
 *    勾选框留痕 auto_renew 入库（老板 10-25：默认勾选、醒目可改，PRD §3.5）
 *  - 无 WAFFO_API_KEY 且 ENV_NAME=dev → mock 收银台（同 Worker 页面），确认即走真实 applyWaffoEvent(created)
 *  - staging/prod 无 key=501（上线前置=R11 凭据）
 *  - 真 key 路径=POST {WAFFO_API_BASE}/checkouts（R11 实测对账，本阶段骨架不猜响应外的字段）
 */

import { Env, err, getCookie, json, randomToken } from "../common";
import { applyWaffoEvent, WaffoEvent } from "./waffo";
import {
  DEFAULT_BILLING_CYCLE,
  PaidTier,
  BillingCycle,
  isBillingCycle,
  isPaidTier,
  priceOf,
} from "./pricing";

const MOCK_KV_PREFIX = "mockco:";
const MOCK_TTL_SEC = 900;

interface MockCheckout {
  user_id: number;
  tier: PaidTier;
  billing_cycle: BillingCycle;
  auto_renew: boolean;
  price: number;
}

function safeNext(request: Request): string {
  // 登录/收银台回跳仅允许站内路径（防 open redirect）
  const url = new URL(request.url);
  const next = url.searchParams.get("next");
  if (next && /^\/[^/]/.test(next)) return next;
  return "/";
}

/** POST /api/billing/checkout {tier, billing_cycle?, auto_renew?} */
export async function handleCheckout(request: Request, env: Env, userId: number): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const tier = body.tier;
  const cycle = body.billing_cycle ?? DEFAULT_BILLING_CYCLE;
  const autoRenew = body.auto_renew !== false; // 默认自动续订（老板 10-25 终裁）
  if (!isPaidTier(tier)) return err(400, "VALIDATION_FAILED");
  if (!isBillingCycle(cycle)) return err(400, "VALIDATION_FAILED");
  const price = priceOf(tier, cycle);

  if (env.WAFFO_API_KEY) {
    // ---- 真模式（R11 凭据到位后启用；产品 ID/通道参数届时随 key 一并配置）----
    const base = env.WAFFO_API_BASE ?? "https://api.waffo.example";
    const resp = await fetch(`${base}/checkouts`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.WAFFO_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ tier, billing_cycle: cycle, auto_renew: autoRenew, user_id: userId, amount: price, currency: "USD" }),
    });
    if (!resp.ok) return err(502, "INTERNAL");
    const data = (await resp.json()) as { checkout_url?: string };
    if (!data.checkout_url) return err(502, "INTERNAL");
    return json(200, { checkout_url: data.checkout_url, mock: false });
  }

  // ---- mock 模式：仅 dev ----
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(501, "NOT_READY");
  const token = randomToken();
  const rec: MockCheckout = { user_id: userId, tier, billing_cycle: cycle, auto_renew: autoRenew, price };
  await env.WL_KV.put(`${MOCK_KV_PREFIX}${token}`, JSON.stringify(rec), { expirationTtl: MOCK_TTL_SEC });
  return json(200, { checkout_url: `/api/billing/mock/checkout?token=${token}`, mock: true, expires_in: MOCK_TTL_SEC });
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** GET /api/billing/mock/checkout?token= —— mock 收银台页（dev only；纯默认样式，零色值——配色纪律） */
export async function handleMockCheckoutPage(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const rec = token ? await env.WL_KV.get(`${MOCK_KV_PREFIX}${token}`) : null;
  if (!rec) return err(404, "NOT_FOUND");
  const c = JSON.parse(rec) as MockCheckout;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Mock checkout (dev)</title></head>
<body><h1>Mock checkout — dev only</h1>
<p>Tier: <strong>${esc(c.tier)}</strong> · Cycle: <strong>${esc(c.billing_cycle)}</strong> · Price: <strong>$${c.price}</strong> (USD)</p>
<p>Auto-renew: <strong>${c.auto_renew ? "on" : "off"}</strong> (recorded per checkout, PRD &sect;3.5)</p>
<form method="POST" action="/api/billing/mock/checkout/confirm?token=${encodeURIComponent(token)}">
  <button type="submit">Confirm payment (mock)</button>
</form></body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}

/** POST /api/billing/mock/checkout/confirm?token= —— 确认支付：按真实事件口径走 applyWaffoEvent(created) */
export async function handleMockCheckoutConfirm(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const raw = token ? await env.WL_KV.get(`${MOCK_KV_PREFIX}${token}`) : null;
  if (!raw) return err(404, "NOT_FOUND");
  const c = JSON.parse(raw) as MockCheckout;
  await env.WL_KV.delete(`${MOCK_KV_PREFIX}${token}`); // 一次性票据

  const periodDays = c.billing_cycle === "yearly" ? 365 : 30;
  const ev: WaffoEvent = {
    id: `mock-${randomToken().slice(0, 24)}`,
    type: "subscription.created",
    created_at: new Date().toISOString(),
    data: {
      waffo_sub_id: `waffo_mock_${randomToken().slice(0, 16)}`,
      user_id: c.user_id,
      tier: c.tier,
      billing_cycle: c.billing_cycle,
      period_end: new Date(Date.now() + periodDays * 86400_000).toISOString(),
      auto_renew: c.auto_renew,
    },
  };
  // mock 确认页扣款价留痕（refund-quote 依赖 price_paid/last_charged_at）
  await applyWaffoEvent(env, ev);
  await env.DB.prepare(
    "UPDATE subscriptions SET price_paid = ? WHERE waffo_sub_id = ?",
  ).bind(c.price, ev.data.waffo_sub_id).run();

  const next = safeNext(request);
  return new Response(null, { status: 302, headers: { Location: next } });
}

/** POST /api/dev/waffo-event —— dev 注入器（自测用：renewed/canceled/refunded 全链路不经签名直入 apply）
 *  定位订阅：waffo_sub_id 或 user_id 任一 */
export async function handleDevWaffoEvent(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const type = body.type;
  if (typeof type !== "string") return err(400, "VALIDATION_FAILED");
  const bySub = typeof body.waffo_sub_id === "string" ? body.waffo_sub_id : "";
  const byUser = typeof body.user_id === "number" ? body.user_id : 0;
  if (!bySub && !byUser) return err(400, "VALIDATION_FAILED");
  const sub = bySub
    ? await env.DB.prepare("SELECT user_id, tier, billing_cycle, waffo_sub_id FROM subscriptions WHERE waffo_sub_id = ?")
        .bind(bySub).first<{ user_id: number; tier: string; billing_cycle: string; waffo_sub_id: string }>()
    : await env.DB.prepare("SELECT user_id, tier, billing_cycle, waffo_sub_id FROM subscriptions WHERE user_id = ?")
        .bind(byUser).first<{ user_id: number; tier: string; billing_cycle: string; waffo_sub_id: string }>();
  if (!sub) return err(404, "NOT_FOUND");
  const periodDays = sub.billing_cycle === "yearly" ? 365 : 30;
  const ev: WaffoEvent = {
    id: typeof body.id === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(body.id)
      ? body.id
      : `dev-${randomToken().slice(0, 24)}`,
    type: type as WaffoEvent["type"],
    created_at: new Date().toISOString(),
    data: {
      waffo_sub_id: sub.waffo_sub_id,
      user_id: sub.user_id,
      tier: sub.tier,
      billing_cycle: sub.billing_cycle,
      period_end: new Date(Date.now() + periodDays * 86400_000).toISOString(),
    },
  };
  const { duplicate } = await applyWaffoEvent(env, ev);
  return json(200, { ok: true, event_id: ev.id, ...(duplicate ? { duplicate: true } : {}) });
}
