/** PayPal checkout（R11.1，替换 Waffo 骨架）——真凭据（PAYPAL_CLIENT_ID/SECRET + plan_id）到位=只改 env 不改码
 *  - POST /api/billing/checkout（登录+CSRF）：入参 tier/billing_cycle 以服务端 pricing.ts 为唯一真源校验
 *  - 有 PayPal 凭据 → POST /v1/billing/subscriptions 创建订阅，返回 approval link（checkout_url 形状不变，前端零改）
 *  - 缺凭据且 ENV_NAME=dev → mock 收银台（同 Worker 页面），确认即走真实 applyBillingEvent(ACTIVATED)
 *  - 缺凭据且 staging/prod → 501 NOT_READY（上线前置=R11 凭据+plan_id 回填）
 *  - test 模式（waffo-test-wiring）：PAYMENT_TEST_* secrets 绑定 → provider=waffo 走 Waffo 沙箱收银台
 *    （test 密钥 + test SKU，回跳恒 https://hamfirst.com/account/），响应带 test_mode:true 供前端横幅；
 *    PayPal 与 live Waffo 路径零改动
 */

import { Env, err, json, randomToken } from "../common";
import { applyBillingEvent, BillingEvent, createPayPalSubscription, hasPayPalCreds, PayPalError } from "./paypal";
import {
  WAFFO_SUCCESS_ORIGIN_PROD,
  createWaffoCheckout,
  createWaffoTestCheckout,
  hasWaffoCreds,
  hasWaffoTestCreds,
} from "./waffo-pancake";
import { billingProviderReady } from "./ready";
import { WaffoPancakeError } from "@waffo/pancake-ts";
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

/** POST /api/billing/checkout {tier, billing_cycle?, provider?, auto_renew?}
 *  provider：'paypal'（缺省，存量口径）| 'waffo'（R15.1 卡支付/MoR）——前端双按钮各传各的，金额口径同一 pricing.ts */
export async function handleCheckout(request: Request, env: Env, userId: number): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const tier = body.tier;
  const cycle = body.billing_cycle ?? DEFAULT_BILLING_CYCLE;
  const autoRenew = body.auto_renew !== false; // mock 留痕口径保留（PayPal 订阅天然自动续订，真模式不消费此字段）
  const provider = body.provider ?? "paypal";
  if (provider !== "paypal" && provider !== "waffo") return err(400, "VALIDATION_FAILED");
  if (!isPaidTier(tier)) return err(400, "VALIDATION_FAILED");
  if (!isBillingCycle(cycle)) return err(400, "VALIDATION_FAILED");

  // ---- P0-2 重复订阅门控（R17.5）：真收款路径（PayPal/Waffo 任一有凭据）下，已有 active/past_due 订阅的用户
  //      拒绝开新 checkout（409 ALREADY_SUBSCRIBED + manage 入口，契约 §8）。不拦的后果：新 ACTIVATED 走
  //      ON CONFLICT(user_id) DO UPDATE 把行指向新订阅，旧订阅在 PayPal/Waffo 侧继续扣款且本地失去引用（孤儿）。
  //      跨通道同样拦（PayPal 订阅中再点 Waffo 卡支付）。换档/换周期不走新 checkout：先 /api/billing/cancel（或到期）再订。
  //      门控范围=真收款环境：staging/prod 一律拦；dev 仅当所选 provider 配了真凭据（dev mock 收银台不拦：无真实扣款，
  //      且 dev 自测常无 DB 绑定）。
  const realMoney = (env.ENV_NAME ?? "dev") !== "dev" || (provider === "waffo" ? hasWaffoCreds(env) : hasPayPalCreds(env));
  if (realMoney) {
    const cur = await env.DB.prepare("SELECT status FROM subscriptions WHERE user_id = ?")
      .bind(userId).first<{ status: string }>();
    if (cur && (cur.status === "active" || cur.status === "past_due")) {
      return err(409, "ALREADY_SUBSCRIBED", { cta: { kind: "manage", url: "/account/" } });
    }
  }

  // ---- 通道可用性（R17.7）：判据唯一真源 billingProviderReady（与 GET /api/billing/methods 共用）。
  //      不 ready=非 dev 缺凭据，或凭据在但产品/plan vars 未回填 → 501 NOT_READY，不猜 ----
  if (!billingProviderReady(env, provider)) return err(501, "NOT_READY");

  if (provider === "waffo") {
    // ---- test 模式（PAYMENT_TEST_* 绑定，waffo-test-wiring）：test 密钥 + test SKU → Waffo 沙箱收银台 ----
    // 真实 test session（非 mock），回跳恒正式域（WAFFO_SUCCESS_ORIGIN_PROD，禁 preview/workers.dev）；
    // test_mode 标识供前端横幅；billingProviderReady 已按 test 模式放行（live 判据不适用）。
    if (hasWaffoTestCreds(env)) {
      const u = await env.DB.prepare("SELECT email FROM users WHERE id = ?")
        .bind(userId).first<{ email: string | null }>();
      try {
        const { checkoutUrl, sessionId } = await createWaffoTestCheckout(env, {
          tier, cycle, userId, email: u?.email ?? null,
          successUrl: `${WAFFO_SUCCESS_ORIGIN_PROD}/account/`,
        });
        return json(200, { checkout_url: checkoutUrl, mock: false, session_id: sessionId, test_mode: true, environment: "test" });
      } catch (e) {
        if (e instanceof WaffoPancakeError && e.status === 501) return err(501, "NOT_READY");
        return err(502, "INTERNAL"); // 私钥无效/上游失败：凭据已配但不通=502，本地不猜状态
      }
    }
    // ---- Waffo Pancake（R15.1）live：登录用户 authenticated checkout，返回 checkoutUrl 由前端跳转（原路径零改动）----
    if (hasWaffoCreds(env)) {
      const origin = new URL(request.url).origin;
      const u = await env.DB.prepare("SELECT email FROM users WHERE id = ?")
        .bind(userId).first<{ email: string | null }>();
      try {
        const { checkoutUrl, sessionId } = await createWaffoCheckout(env, {
          tier, cycle, userId, email: u?.email ?? null, origin,
        });
        return json(200, { checkout_url: checkoutUrl, mock: false, session_id: sessionId });
      } catch (e) {
        if (e instanceof WaffoPancakeError && e.status === 501) return err(501, "NOT_READY");
        return err(502, "INTERNAL"); // 私钥无效/上游失败：凭据已配但不通=502，本地不猜状态
      }
    }
    // 缺凭据：已由 billingProviderReady 放行=必为 dev → 落 mock 收银台（下方公共路径）；非 dev 在上方已 501
  } else if (hasPayPalCreds(env)) {
    // ---- 真模式（PayPal Subscriptions；plan_id 未回填已在上方由 billingProviderReady 拦为 501）----
    const origin = new URL(request.url).origin;
    try {
      const { approvalUrl, subscriptionId } = await createPayPalSubscription(env, {
        tier, cycle, userId,
        return_url: `${origin}/account?billing=return`,
        cancel_url: `${origin}/account?billing=cancel`,
      });
      return json(200, { checkout_url: approvalUrl, mock: false, subscription_id: subscriptionId });
    } catch (e) {
      if (e instanceof PayPalError && e.status === 501) return err(501, "NOT_READY");
      return err(502, "INTERNAL");
    }
  }

  // ---- mock 模式：仅 dev（非 dev 缺凭据已在上方由 billingProviderReady 拦为 501）----
  const price = priceOf(tier, cycle);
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

/** POST /api/billing/mock/checkout/confirm?token= —— 确认支付：按真实事件口径走 applyBillingEvent(ACTIVATED) */
export async function handleMockCheckoutConfirm(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const raw = token ? await env.WL_KV.get(`${MOCK_KV_PREFIX}${token}`) : null;
  if (!raw) return err(404, "NOT_FOUND");
  const c = JSON.parse(raw) as MockCheckout;
  await env.WL_KV.delete(`${MOCK_KV_PREFIX}${token}`); // 一次性票据

  const periodDays = c.billing_cycle === "yearly" ? 365 : 30;
  const ev: BillingEvent = {
    id: `mock-${randomToken().slice(0, 24)}`,
    type: "ACTIVATED",
    created_at: new Date().toISOString(),
    data: {
      sub_id: `mock_sub_${randomToken().slice(0, 16)}`,
      user_id: c.user_id,
      tier: c.tier,
      billing_cycle: c.billing_cycle,
      period_end: new Date(Date.now() + periodDays * 86400_000).toISOString(),
    },
  };
  // mock 确认页扣款价留痕（refund-quote 依赖 price_paid/last_charged_at）
  await applyBillingEvent(env, ev);
  await env.DB.prepare(
    "UPDATE subscriptions SET price_paid = ? WHERE provider_sub_id = ?",
  ).bind(c.price, ev.data.sub_id).run();

  const next = safeNext(request);
  return new Response(null, { status: 302, headers: { Location: next } });
}

/** POST /api/dev/billing-event —— dev 注入器（自测用：RENEWED/CANCELLED/EXPIRED/SUSPENDED/REFUNDED 全链路不经验签直入 apply）
 *  定位订阅：sub_id 或 user_id 任一 */
export async function handleDevBillingEvent(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const type = body.type;
  const known = ["ACTIVATED", "RENEWED", "CANCELLED", "EXPIRED", "SUSPENDED", "REFUNDED", "UNCANCELED"];
  if (typeof type !== "string" || !known.includes(type)) return err(400, "VALIDATION_FAILED");
  const bySub = typeof body.sub_id === "string" ? body.sub_id : "";
  const byUser = typeof body.user_id === "number" ? body.user_id : 0;
  if (!bySub && !byUser) return err(400, "VALIDATION_FAILED");
  const sub = bySub
    ? await env.DB.prepare("SELECT user_id, tier, billing_cycle, provider_sub_id FROM subscriptions WHERE provider_sub_id = ?")
        .bind(bySub).first<{ user_id: number; tier: string; billing_cycle: string; provider_sub_id: string }>()
    : await env.DB.prepare("SELECT user_id, tier, billing_cycle, provider_sub_id FROM subscriptions WHERE user_id = ?")
        .bind(byUser).first<{ user_id: number; tier: string; billing_cycle: string; provider_sub_id: string }>();
  if (!sub) return err(404, "NOT_FOUND");
  // R19.2：period_end 候选只给 ACTIVATED/RENEWED；取消族的周期末由 applyBillingEvent 按订阅行/扣款时间解析
  //（若在此硬塞 now+周期，会把取消的 period_end 顺延一整个周期）
  const periodDays = sub.billing_cycle === "yearly" ? 365 : 30;
  const ev: BillingEvent = {
    id: typeof body.id === "string" && /^[A-Za-z0-9-]{8,128}$/.test(body.id)
      ? body.id
      : `dev-${randomToken().slice(0, 24)}`,
    type: type as BillingEvent["type"],
    created_at: new Date().toISOString(),
    data: {
      sub_id: sub.provider_sub_id,
      user_id: sub.user_id,
      tier: sub.tier as PaidTier,
      billing_cycle: sub.billing_cycle as BillingCycle,
      ...(type === "ACTIVATED" || type === "RENEWED"
        ? { period_end: new Date(Date.now() + periodDays * 86400_000).toISOString() }
        : {}),
    },
  };
  const { duplicate } = await applyBillingEvent(env, ev);
  return json(200, { ok: true, event_id: ev.id, ...(duplicate ? { duplicate: true } : {}) });
}
