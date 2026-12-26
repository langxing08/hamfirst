/** Waffo Pancake（MoR 卡支付）接入 — R15.1，与 PayPal 并存（PayPal 链路零改动）
 *  权威参考：/root/.hermes/mo/ham/waffo-pancake-sdk-doc.md + node_modules/@waffo/pancake-ts/dist/index.d.ts
 *  - client 封装：merchantId+privateKey（SDK 自动归一 PEM/base64；构造即校验，无效=抛错→502）
 *  - checkout：登录用户走 checkout.authenticated.create（buyerIdentity=用户 id、buyerEmail=账号邮箱预填、
 *    metadata{user_id,tier,billing_cycle} 透传 webhook、successUrl=/account/）→ 返回 checkoutUrl 由前端跳转
 *  - webhook /api/webhooks/waffo：request.text() 原始体 + X-Waffo-Signature 头 client.webhooks.verify 验签
 *    （内嵌 test/prod 公钥；environment 按 ENV_NAME 显式指定，不猜）；事件归一化后复用 PayPal 的
 *    applyBillingEvent 落库（订阅激活/续费→tier；取消=不再续费、已付当期结束前保持付费权益，到期由
 *    entitlements 兜底降档 Free+只读+90 天导出窗——R19.2 老板 2026-11-26 批准口径；退款→立即降档）
 *  - cancel：client.auth.issueSessionToken({storeId, buyerIdentity}) → client.customer(token).cancelSubscription({orderId})
 *    接到现有 /api/billing/cancel 语义（远端取消成功才本地落 canceled；Waffo 侧 active 订阅取消后保留到期末，
 *    返回 status=canceling；周期末以订阅行 period_end=activated/renewed 事件 currentPeriodEnd 为准）
 *  - test 模式（waffo-test-wiring）：PAYMENT_TEST_MERCHANT_ID/PAYMENT_TEST_PRIVATE_KEY 以 secrets 注入生产
 *    Worker（值一律不入仓）= test 模式生效——status keysBound:true + 四档 test SKU product_id（waffo-products.json
 *    test 环境镜像）、checkout 走 Waffo 沙箱收银台（回跳恒 https://hamfirst.com）、webhook 先按 test 密钥验签
 *    （失败回退 live）；live 密钥路径与静默纪律零改动
 *  - 降级纪律（与 PayPal 同型）：缺凭据 → staging/prod 501 NOT_READY、dev 走 mock 收银台
 */

import { WaffoPancake, WaffoPancakeError } from "@waffo/pancake-ts";
import { Env, err, json } from "../common";
import { applyBillingEvent, BillingEvent, BillingEventType } from "./paypal";
import { BillingCycle, isBillingCycle, isPaidTier, PaidTier } from "./pricing";

// ---------- 凭据判定 / client 封装 ----------

export function hasWaffoCreds(env: Env): boolean {
  return Boolean(env.WAFFO_MERCHANT_ID && env.WAFFO_PRIVATE_KEY);
}

export function waffoProductsConfigured(env: Env): boolean {
  return Boolean(
    env.WAFFO_PROD_BASIC_MONTHLY && env.WAFFO_PROD_BASIC_YEARLY &&
    env.WAFFO_PROD_PRO_MONTHLY && env.WAFFO_PROD_PRO_YEARLY,
  );
}

// ---------- test 模式（PAYMENT_TEST_* 绑定；waffo-test-wiring 变更）----------
// 生产 Worker 的 test 模式：PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY 以 wrangler secrets 注入
// hamfirst（--env production，值一律不入仓；操作口径见 wrangler.toml 注释块）。env 类型不声明平台 secrets，
// 按可选属性窄化读取。test 模式生效=沙箱收银台真实可用；live 密钥（WAFFO_MERCHANT_ID/WAFFO_PRIVATE_KEY）
// 路径零改动。

interface PaymentTestEnv {
  PAYMENT_TEST_MERCHANT_ID?: string;
  PAYMENT_TEST_PRIVATE_KEY?: string;
}

/** PAYMENT_TEST_* 两把 test 密钥都已绑定 = test 模式生效（status keysBound / 沙箱 checkout / test 验签的唯一真源） */
export function hasWaffoTestCreds(env: Env): boolean {
  const t = env as PaymentTestEnv;
  return Boolean(t.PAYMENT_TEST_MERCHANT_ID && t.PAYMENT_TEST_PRIVATE_KEY);
}

/** test client：显式 environment=test（沙箱收银台；与 waffoClient 同构，密钥换 test 组；构造即校验，无效=抛错→502） */
export function waffoTestClient(env: Env): WaffoPancake {
  const t = env as PaymentTestEnv;
  return new WaffoPancake({
    merchantId: t.PAYMENT_TEST_MERCHANT_ID!,
    privateKey: t.PAYMENT_TEST_PRIVATE_KEY!,
    environment: "test",
  });
}

/** customer session 必须显式指定环境（SDK 无默认值，猜错会路由到另一环境）；API Key 请求由网关自判 */
export function waffoEnvironment(env: Env): "test" | "prod" {
  return env.ENV_NAME === "production" ? "prod" : "test";
}

/** 构造 client；私钥无效等配置错误 → 抛错（调用方按 502/501 口径处理） */
export function waffoClient(env: Env): WaffoPancake {
  return new WaffoPancake({
    merchantId: env.WAFFO_MERCHANT_ID!,
    privateKey: env.WAFFO_PRIVATE_KEY!,
    // environment 按 ENV_NAME 显式指定不猜：production=prod，dev/staging=test（沙箱）
    environment: env.ENV_NAME === "production" ? "prod" : "test",
  });
}

// ---------- productId ↔ tier/cycle（scripts/waffo-setup.mjs 产出后回填 env vars） ----------

export function waffoProductIdFor(env: Env, tier: PaidTier, cycle: BillingCycle): string | undefined {
  return (
    (tier === "basic"
      ? (cycle === "monthly" ? env.WAFFO_PROD_BASIC_MONTHLY : env.WAFFO_PROD_BASIC_YEARLY)
      : (cycle === "monthly" ? env.WAFFO_PROD_PRO_MONTHLY : env.WAFFO_PROD_PRO_YEARLY)) || undefined
  );
}

// ---------- test 模式商品映射（waffo-products.json environments.test 的仓内类型化镜像）----------
// Workers 运行时读不到仓库文件、tsconfig 未开 resolveJsonModule，故以常量镜像固化；真源=仓库
// waffo-products.json environments.test（HamFirst test 店，恰 4 个激活订阅 SKU：4.9/49/9.9/99 USD 订阅，
// metadata 携带 shipsite_project_id=prj_474dde669daa8ef93d947961 + shipsite_tier_id）。两侧必须同步改动。

/** HamFirst test 店 store_id 镜像（waffo-products.json environments.test.store_id） */
export const WAFFO_TEST_STORE_ID = "STO_3FqprCiCm5qMGZGdSGYqEe";

export type WaffoPayPlanKey = "basic" | "basic-annual" | "pro" | "pro-annual";

/** test SKU product_id（键=/api/pay/status plans 键，与 /pricing CTA 四档契约一致） */
export const WAFFO_TEST_PRODUCTS: Record<WaffoPayPlanKey, string> = {
  "basic": "PROD_474jQIO7bnpJZVmRRXUsBM",
  "basic-annual": "PROD_1v6V8boz4R7zfyChqpIpSt",
  "pro": "PROD_2jR7Q9CQoe8qEpsRcVYHxx",
  "pro-annual": "PROD_7luD977OpJ0WhH6GaXOS3L",
};

/** tier/cycle → test SKU product_id（四档恒齐，恒非空） */
export function waffoTestProductIdFor(tier: PaidTier, cycle: BillingCycle): string {
  return WAFFO_TEST_PRODUCTS[cycle === "monthly" ? (tier === "basic" ? "basic" : "pro") : (tier === "basic" ? "basic-annual" : "pro-annual")];
}

/** 产品命名约定（waffo-setup.mjs 建店口径）：含 tier 词（basic/pro）+ 周期词（monthly/yearly） */
export function tierCycleFromProductName(name: string): { tier?: PaidTier; cycle?: BillingCycle } | null {
  const t = /basic/i.test(name) ? "basic" : /pro(?!p)/i.test(name) ? "pro" : null;
  const c = /yearly|annual/i.test(name) ? "yearly" : /monthly|month/i.test(name) ? "monthly" : null;
  // tier 与 cycle 各自独立解析（"HamFirst Pro" 无周期词时仍能出 tier，周期交给 billingPeriod 兜底）
  if (!t && !c) return null;
  return { tier: t ?? undefined, cycle: c ?? undefined };
}

// ---------- checkout：authenticated session → checkoutUrl ----------

/** Waffo successUrl 正式域（Change 终值）：production 的收银台回跳一律回 https://hamfirst.com（回跳仅 UX，
 *  权益唯一事实源=验签 webhook；严禁 preview/workers.dev 域混入）。其余环境维持请求 origin
 *  （staging E2E 回 staging 域自测、dev mock 收银台不触网；tests/waffo.test.ts 按此断言，勿改口径）。 */
export const WAFFO_SUCCESS_ORIGIN_PROD = "https://hamfirst.com"; // test 模式回跳/成功跳转同恒此域（checkout.ts test 分支复用）

function waffoSuccessOrigin(env: Env, requestOrigin: string): string {
  return env.ENV_NAME === "production" ? WAFFO_SUCCESS_ORIGIN_PROD : requestOrigin;
}

/** Waffo webhook 回调 URL（平台在 Waffo 后台注册的唯一正式地址）。Worker 侧验签密钥全部来自
 *  env=平台 siteSetup 绑定注入（WAFFO_MERCHANT_ID/WAFFO_PRIVATE_KEY），代码零硬编码密钥。 */
export const WAFFO_WEBHOOK_URL = "https://hamfirst.com/api/webhooks/waffo";

export async function createWaffoCheckout(
  env: Env,
  opts: { tier: PaidTier; cycle: BillingCycle; userId: number; email: string | null; origin: string },
): Promise<{ checkoutUrl: string; sessionId: string }> {
  const productId = waffoProductIdFor(env, opts.tier, opts.cycle);
  if (!productId) throw new WaffoPancakeError(501, [{ message: "waffo product id not configured", layer: "sdk" }]);
  const client = waffoClient(env);
  const result = await client.checkout.authenticated.create({
    ...(env.WAFFO_STORE_ID ? { storeId: env.WAFFO_STORE_ID } : {}),
    productId,
    currency: "USD",
    buyerIdentity: String(opts.userId), // 稳定标识=站内用户 id（换邮箱不脱钩订单/试用）
    ...(opts.email ? { buyerEmail: opts.email } : {}),
    successUrl: `${waffoSuccessOrigin(env, opts.origin)}/account/`,
    orderMerchantExternalId: `hf-${opts.userId}-${opts.tier}-${opts.cycle}-${Date.now()}`.slice(0, 128),
    // webhook 事件回传（metadata 透传到 event.data）：tier/cycle 与 user_id 双保险（另有 merchantProvidedBuyerIdentity）
    metadata: { user_id: String(opts.userId), tier: opts.tier, billing_cycle: opts.cycle },
  });
  if (!result.checkoutUrl) throw new WaffoPancakeError(502, [{ message: "waffo checkout malformed", layer: "sdk" }]);
  return { checkoutUrl: result.checkoutUrl, sessionId: result.sessionId };
}

// ---------- test 模式 checkout：PAYMENT_TEST_* + test SKU → 沙箱收银台 ----------

/** test 模式 authenticated checkout（生产 Worker test 模式专用）：显式 test 店 + test SKU product_id，
 *  回跳恒正式域（successUrl 由调用方传 https://hamfirst.com/… 常量；禁 preview/workers.dev）。
 *  metadata/buyerIdentity 口径与 live 完全一致（webhook 归一化不区分模式，落库同链路）。 */
export async function createWaffoTestCheckout(
  env: Env,
  opts: { tier: PaidTier; cycle: BillingCycle; userId: number; email: string | null; successUrl: string },
): Promise<{ checkoutUrl: string; sessionId: string }> {
  const client = waffoTestClient(env);
  const result = await client.checkout.authenticated.create({
    storeId: WAFFO_TEST_STORE_ID,
    productId: waffoTestProductIdFor(opts.tier, opts.cycle),
    currency: "USD",
    buyerIdentity: String(opts.userId), // 稳定标识=站内用户 id（换邮箱不脱钩订单/试用）
    ...(opts.email ? { buyerEmail: opts.email } : {}),
    successUrl: opts.successUrl,
    orderMerchantExternalId: `hf-${opts.userId}-${opts.tier}-${opts.cycle}-${Date.now()}`.slice(0, 128),
    metadata: { user_id: String(opts.userId), tier: opts.tier, billing_cycle: opts.cycle },
  });
  if (!result.checkoutUrl) throw new WaffoPancakeError(502, [{ message: "waffo test checkout malformed", layer: "sdk" }]);
  return { checkoutUrl: result.checkoutUrl, sessionId: result.sessionId };
}

// ---------- 用户侧取消：issue session token → customer.cancelSubscription ----------

export async function cancelWaffoSubscription(env: Env, userId: number, orderId: string): Promise<void> {
  // test 模式（PAYMENT_TEST_* 绑定）：test 订单在 test 店/test 环境，取消必须走 test client
  //（否则 live 凭据缺位=waffoClient 构造即抛 502，沙箱订阅无法取消，409 门控会锁死重复测试）
  const testMode = hasWaffoTestCreds(env);
  const client = testMode ? waffoTestClient(env) : waffoClient(env);
  const storeId = testMode ? WAFFO_TEST_STORE_ID : env.WAFFO_STORE_ID;
  const { token } = await client.auth.issueSessionToken({
    ...(storeId ? { storeId } : {}),
    buyerIdentity: String(userId), // 取自本地会话，绝不取请求参数（谁控制 buyerIdentity 谁就是该客户）
  });
  await client.customer(token, { environment: testMode ? "test" : waffoEnvironment(env) }).cancelSubscription({ orderId });
}

// ---------- webhook 事件归一化（Waffo → BillingEvent，复用 applyBillingEvent 落库） ----------

/** 事件类型映射表（单测驱动源）；known-ignored=平台事件但本地无动作（payment_succeeded 等纯支付通知） */
const WAFFO_EVENT_MAP: Record<string, BillingEventType | "IGNORE"> = {
  "subscription.activated": "ACTIVATED",            // 首次付款成功 → 升档
  "subscription.renewed": "RENEWED",                // 周期滚动 → 续期
  "subscription.recovered": "RENEWED",              // past_due 恢复 → 续期恢复
  "subscription.canceling": "CANCELLED",            // 买家发起取消（周期末止）→ 只标记 canceled+canceled_at，保留 period_end 与付费权益（R19.2）
  "subscription.canceled": "CANCELLED",             // 订阅终局（≈周期末）→ 带真实 currentPeriodEnd 则更新 period_end，再走 entitlements 兜底降档
  "subscription.past_due": "SUSPENDED",             // 续费扣款失败 → past_due 宽限至 period_end
  "subscription.uncanceled": "UNCANCELED",          // 撤回取消 → 恢复 active、清 canceled_at（period_end 保留，不续期不扣款）
  "subscription.plan_changed": "ACTIVATED",         // 换档生效（组内升级/降级/周期切换）→ 按 ACTIVATED 口径刷 tier
  "refund.succeeded": "REFUNDED",                   // 退款完成 → 立即降档 + refunded_at（钱已退回，不看 period_end）
  "subscription.payment_succeeded": "IGNORE",       // 纯支付通知（无周期/状态）→ 续期以 renewed 为准，防双顺延
  "subscription.plan_change_scheduled": "IGNORE",   // 换档预约（下周期生效）→ 等 plan_changed
  "subscription.plan_change_failed": "IGNORE",      // 换档失败，现档不动
  "refund.failed": "IGNORE",                        // 退款失败，本地状态不动（留痕）
  "order.completed": "IGNORE",                      // 一次性订单（本站无一次性产品）
};

function cycleDays(cycle: BillingCycle): number {
  return cycle === "yearly" ? 365 : 30;
}

/** currentPeriodEnd 为 ISO 日期（如 2026-05-01）时取当日末，避免 period_end>now 判定在到期日当天提前掉档 */
function normalizePeriodEnd(raw: string | undefined, fallbackDays: number | null): string | undefined {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T23:59:59.999Z`;
  if (raw && !Number.isNaN(Date.parse(raw))) return new Date(raw).toISOString();
  if (fallbackDays !== null) return new Date(Date.now() + fallbackDays * 86400_000).toISOString();
  return undefined;
}

export interface WaffoNormalized {
  apply: BillingEvent | null; // null=已知事件但无动作（200 上报）
  known: boolean;             // false=无法识别的事件类型（400 口径）
}

/** Waffo webhook 事件 → 归一事件（纯函数，无 DB；user_id 仅从事件自带标识解析，兜底查询由 handler 做） */
export function normalizeWaffoEvent(ev: {
  id: string;
  timestamp?: string;
  eventType: string;
  data: {
    orderId?: string;
    buyerEmail?: string;
    merchantProvidedBuyerIdentity?: string;
    orderMetadata?: Record<string, string>;
    productName?: string;
    billingPeriod?: string;
    currentPeriodEnd?: string;
    chargedAmount?: string;
    listPrice?: { total?: string };
    amount?: string;
    total?: string;
  };
}): WaffoNormalized {
  const mapped = WAFFO_EVENT_MAP[ev.eventType];
  if (mapped === undefined) return { apply: null, known: false };
  if (mapped === "IGNORE") return { apply: null, known: true };

  const d = ev.data ?? {};
  if (typeof ev.id !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(ev.id)) return { apply: null, known: false }; // 真实 id=ORD_/PAY_ 前缀含下划线（E2E 2026-11-17 实抓）
  if (typeof d.orderId !== "string" || !/^[A-Za-z0-9_-]{4,128}$/.test(d.orderId)) return { apply: null, known: false };

  // user_id：checkout 传入的 buyerIdentity（站内用户 id）优先，metadata 兜底
  let userId: number | null = null;
  const ident = d.merchantProvidedBuyerIdentity ?? d.orderMetadata?.user_id;
  if (typeof ident === "string" && /^\d{1,10}$/.test(ident)) userId = parseInt(ident, 10);

  // tier/cycle：metadata（checkout 真源）→ 产品命名 → 事件 billingPeriod 字段（tier/cycle 各自独立解析）
  const mdTier = d.orderMetadata?.tier;
  const mdCycle = d.orderMetadata?.billing_cycle;
  let tier: PaidTier | undefined = isPaidTier(mdTier) ? mdTier : undefined;
  let cycle: BillingCycle | undefined = isBillingCycle(mdCycle) ? mdCycle : undefined;
  if (typeof d.productName === "string") {
    const byName = tierCycleFromProductName(d.productName);
    tier ??= byName?.tier;
    cycle ??= byName?.cycle;
  }
  cycle ??= d.billingPeriod === "yearly" || d.billingPeriod === "monthly" ? (d.billingPeriod as BillingCycle) : undefined;

  const type = mapped as BillingEventType;
  // ACTIVATED/plan_changed 需 tier+cycle 才能落档；RENEWED/取消族/撤回取消只按既有订阅行处理
  const needTier = type === "ACTIVATED";
  if (needTier && (!tier || !cycle)) return { apply: null, known: true }; // 无法定位档位：留痕不动作（不 400，防重试风暴）

  let periodEnd: string | undefined;
  if (type === "ACTIVATED") periodEnd = normalizePeriodEnd(d.currentPeriodEnd, cycleDays(cycle!));
  else if (type === "RENEWED" || type === "UNCANCELED") periodEnd = normalizePeriodEnd(d.currentPeriodEnd, null); // 有真值用真值，缺省由落库层处理（RENEWED 按订阅行周期顺延；UNCANCELED 保留订阅行）
  else if (type === "CANCELLED") periodEnd = normalizePeriodEnd(d.currentPeriodEnd, null); // R19.2：canceling/canceled 带 currentPeriodEnd=已付当期末真值；缺省按订阅行/扣款时间兜底

  let amount: number | undefined;
  const amtRaw = d.chargedAmount ?? d.listPrice?.total ?? d.amount ?? d.total; // 真实 payload：activated 只有 amount/total，renewed/payment 事件才有 chargedAmount/listPrice（E2E 2026-11-17 实抓）
  if (typeof amtRaw === "string") {
    const n = Number(amtRaw);
    if (!Number.isNaN(n)) amount = n;
  }

  return {
    apply: {
      id: `waffo:${ev.id}:${ev.eventType}:${typeof ev.timestamp === "string" ? ev.timestamp : ""}`, // 幂等去重键：Waffo 订单族事件的 id=orderId（activated/canceling/renewed 同 id，E2E 2026-11-17 实抓），必须复合 eventType+timestamp 区分；重试投递负载逐字相同=同键去重
      type,
      created_at: typeof ev.timestamp === "string" && !Number.isNaN(Date.parse(ev.timestamp))
        ? ev.timestamp
        : new Date().toISOString(),
      provider: "waffo",
      data: {
        sub_id: d.orderId, // Waffo 订单号（ORD_xxx）= subscriptions.provider_sub_id
        user_id: userId,
        ...(tier !== undefined ? { tier } : {}),
        ...(cycle !== undefined ? { billing_cycle: cycle } : {}),
        ...(periodEnd !== undefined ? { period_end: periodEnd } : {}),
        ...(amount !== undefined ? { amount } : {}),
      },
    },
    known: true,
  };
}

// ---------- POST /api/webhooks/waffo ----------

export async function handleWaffoWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "POST" } });
  if (!hasWaffoTestCreds(env) && !hasWaffoCreds(env)) {
    // 凭据未到位（test 与 live 均未绑）：staging/prod 明确 501；dev 由 /api/dev/billing-event 注入自测（不裸开无签 webhook）
    return err(501, "NOT_READY");
  }
  // 纪律：原始体验签（request.text()，绝不可先 .json()）
  const raw = await request.text();
  const sig = request.headers.get("x-waffo-signature");
  // 验签序（同一正式回调 URL 先后服务 test/live 两侧事件）：PAYMENT_TEST_* 绑定=test 模式生效 → 先按 test 密钥
  // 验签（environment=test），失败回退 live 密钥验签（live 接线后其事件不因 test 验签失败被拒）；仅绑 live
  // 凭据时行为与原实现逐字一致（单次 live 验签）。全部失败=缺头/坏签/重放（SDK 默认 45 分钟容差）一律拒。
  let event: ReturnType<WaffoPancake["webhooks"]["verify"]> | null = null;
  if (hasWaffoTestCreds(env)) {
    try {
      event = waffoTestClient(env).webhooks.verify(raw, sig, { environment: "test" });
    } catch {
      // 非 test 签名：回退 live 验签
    }
  }
  if (event === null && hasWaffoCreds(env)) {
    try {
      event = waffoClient(env).webhooks.verify(raw, sig, { environment: waffoEnvironment(env) });
    } catch {
      // 落空 → 下方 403
    }
  }
  if (event === null) return err(403, "SIGNATURE_INVALID");

  const { apply, known } = normalizeWaffoEvent(event as Parameters<typeof normalizeWaffoEvent>[0]);
  if (!known) return err(400, "VALIDATION_FAILED");

  if (apply) {
    // user_id 兜底：按 buyerEmail 反查（首启事件若 identity/metadata 双缺）
    if (apply.data.user_id === null && typeof (event.data as { buyerEmail?: string }).buyerEmail === "string") {
      const email = (event.data as { buyerEmail?: string }).buyerEmail;
      const row = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
        .bind(email).first<{ id: number }>();
      if (row) apply.data.user_id = row.id;
    }
    const { duplicate } = await applyBillingEvent(env, apply);
    return json(200, { ok: true, ...(duplicate ? { duplicate: true } : {}) });
  }
  return json(200, { ok: true, ignored: true });
}
