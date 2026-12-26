/** /api/pay/* —— 收款直达链路（结账链路 Change）：/pricing「Choose Basic / Choose Pro」CTA 的后端实现。
 *  复用 src/billing/* 真源：pricing.ts（价格唯一真源 4.9/49/9.9/99）、waffo-pancake.ts（client/产品映射/环境判定）、
 *  entitlements.ts（webhook 落库后 getEntitlements/can 统一 gating；配额计数不下发前端）。
 *
 *  路由（src/index.ts 注册）：
 *  - GET /api/pay/status —— keysBound（Waffo keys+四产品 id 绑定真值，不认 dev mock 兜底）+ basic/basic-annual/
 *    pro/pro-annual 四档商品映射（价格与 /pricing 页同源，分文不差）
 *  - GET /api/pay/checkout?plan=…[&email=] —— 建 Waffo checkout session 并 302 跳 Waffo 托管收银台：
 *      · 已登录：buyerIdentity=站内用户 id（webhook merchantProvidedBuyerIdentity/orderMetadata 回传定位）
 *      · 未登录 + 合法 ?email=：购买邮箱兜底——按邮箱 find-or-create 站内用户行（google_sub='guest:<email>'，
 *        同 dev 桩形态），checkout 仍走 authenticated.create（buyerIdentity=该行 id）→ webhook 落库即
 *        「按购买邮箱绑定」权益（subscriptions.user_id 外键由此满足）
 *      · 未登录且无 email：Google 登录优先（302 /api/auth/google/start?next=…，登录后自动继续本次购买）；
 *        接不通（staging/prod 凭据未配）→ 302 /pricing?email_needed=1 购买邮箱收集兜底（权益绑购买邮箱），绝无 501 死路
 *      · P0-2 门控与 POST /api/billing/checkout 真收款路径同口径：已有 active/past_due 订阅 → 409
 *        ALREADY_SUBSCRIBED + manage 入口（防孤儿订阅双向扣款；换档/换周期先取消或到期）
 *  - GET /api/pay/return —— successUrl 常量落点。UX-only 重定向（已登录→/account/、游客→/pricing），零 DB 写：
 *    权益唯一事实源=验签 webhook（/api/webhooks/waffo → applyBillingEvent），回跳参数不可信（防伪造升档）
 *  - GET /api/pay/portal —— 订阅管理入口：已登录 302 /account/（取消/周期信息所在）；未登录 401+登录 cta
 *
 *  test 模式（waffo-test-wiring）：PAYMENT_TEST_* secrets 绑定到生产 Worker 即生效——status 返回
 *  keysBound:true + test_mode:true + 四档 test SKU product_id（waffo-products.json test 环境镜像，恒非 null）；
 *  checkout（含未登录 ?email= 游客）302 到 Waffo 沙箱收银台（test 密钥 + test SKU，回跳恒 PAY_RETURN_URL，
 *  302 带 X-Payment-Mode: test）。PAYMENT_TEST_* 未绑定时 live 路径与原实现逐字一致。
 *
 *  successUrl 恒为 https://hamfirst.com/api/pay/return（Change 终值，禁 preview.dev 域）。
 *  红线：不动 package.json deploy=exit 1 与 wrangler.toml 占位 id；production 的 WAFFO_* vars 由
 *  scripts/waffo-setup.mjs 回填块在 KYB 过审后注入，届时 keysBound 自动转 true（代码零改动）。
 */

import { Env, err, json, methodNotAllowed } from "../common";
import { getSessionUser, googleLoginAvailable } from "../auth";
import { BillingCycle, PaidTier, priceOf } from "../billing/pricing";
import {
  WAFFO_WEBHOOK_URL,
  createWaffoTestCheckout,
  hasWaffoCreds,
  hasWaffoTestCreds,
  waffoClient,
  waffoEnvironment,
  waffoProductIdFor,
  waffoProductsConfigured,
  waffoTestProductIdFor,
} from "../billing/waffo-pancake";
import { WaffoPancakeError } from "@waffo/pancake-ts";

/** 支付回跳常量（Change 终值）：一律回正式域 /api/pay/return；回跳仅 UX，权益走验签 webhook */
const PAY_RETURN_URL = "https://hamfirst.com/api/pay/return";

/** plan 参数 ↔ tier/cycle 唯一映射（四档键名即 /pricing CTA 契约；价格真源=pricing.ts，此处不抄数字） */
const PAY_PLANS: Record<string, { tier: PaidTier; cycle: BillingCycle }> = {
  basic: { tier: "basic", cycle: "monthly" },
  "basic-annual": { tier: "basic", cycle: "yearly" },
  pro: { tier: "pro", cycle: "monthly" },
  "pro-annual": { tier: "pro", cycle: "yearly" },
};

/** live 侧 Waffo keys + 四档产品 id 绑定真值（诚实口径：不认 dev mock 兜底；未绑定=不可真实收款 → 501）。
 *  test 模式（PAYMENT_TEST_* 绑定）单独判定，不与本函数混用（handlePayStatus/handlePayCheckout 已分流）。 */
function waffoKeysBound(env: Env): boolean {
  return hasWaffoCreds(env) && waffoProductsConfigured(env);
}

/** GET /api/pay/status —— 公开只读（同 /api/billing/methods：无会话/无 CSRF；no-store）
 *  test 模式（PAYMENT_TEST_* 绑定）：keysBound:true（test 密钥 + 四档 test SKU 恒齐）+ test_mode:true
 *  （前端横幅标识）+ 四 product_id 取 waffo-products.json test 环境镜像（恒非 null）。 */
export async function handlePayStatus(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed(["GET", "HEAD"]);
  const testMode = hasWaffoTestCreds(env); // PAYMENT_TEST_* 绑定 = test 模式生效（沙箱收银台）
  const plan = (key: string) => {
    const { tier, cycle } = PAY_PLANS[key];
    return {
      tier,
      billing_cycle: cycle,
      price: priceOf(tier, cycle), // 数字与 /pricing 页同源（4.9/49/9.9/99），分文不差
      currency: "USD",
      product_id: testMode ? waffoTestProductIdFor(tier, cycle) : (waffoProductIdFor(env, tier, cycle) ?? null),
      checkout_url: `/api/pay/checkout?plan=${key}`,
    };
  };
  return json(
    200,
    {
      ok: true,
      keysBound: testMode || waffoKeysBound(env),
      environment: testMode ? "test" : waffoEnvironment(env), // test/prod 路由目标（复核 keys 绑定环境用）
      test_mode: testMode, // 测试模式标识（前端横幅；true=流量走 Waffo 沙箱收银台）
      success_url: PAY_RETURN_URL,
      webhook_url: WAFFO_WEBHOOK_URL, // Waffo 后台注册的唯一回调地址（正式域；验签密钥=平台 siteSetup 绑定注入，代码零硬编码）
      plans: {
        basic: plan("basic"),
        "basic-annual": plan("basic-annual"),
        pro: plan("pro"),
        "pro-annual": plan("pro-annual"),
      },
    },
    { "Cache-Control": "no-store" },
  );
}

/** 购买邮箱兜底：按邮箱取站内用户 id；无行则建 guest 行（google_sub='guest:<email>'，同 dev 桩形态）。
 *  订阅行 user_id 外键 REFERENCES users(id)（R17.9），先落行 webhook ACTIVATED 才能落库 → 非登录购买
 *  按购买邮箱绑定权益。同邮箱并发下单：DO NOTHING + 回读同 id，天然幂等。 */
async function userIdForPurchaseEmail(env: Env, email: string): Promise<number | null> {
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: number }>();
  if (existing) return existing.id; // 已有账号（含真 Google 账号）：购买直接绑定该账号
  await env.DB.prepare(
    `INSERT INTO users (google_sub, email, name) VALUES (?, ?, NULL)
     ON CONFLICT(google_sub) DO NOTHING`,
  )
    .bind(`guest:${email}`, email)
    .run();
  const row = await env.DB
    .prepare("SELECT id FROM users WHERE google_sub = ?")
    .bind(`guest:${email}`)
    .first<{ id: number }>();
  return row?.id ?? null;
}

/** GET /api/pay/checkout?plan=…[&email=] —— 四档建 Waffo checkout session，302 跳 Waffo 托管收银台 */
export async function handlePayCheckout(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const testMode = hasWaffoTestCreds(env); // PAYMENT_TEST_* 绑定 = test 模式：走沙箱收银台（test 密钥 + test SKU）
  if (!testMode && !waffoKeysBound(env)) return err(501, "NOT_READY"); // keys/产品未绑定：明确不可用，不猜不 mock

  const url = new URL(request.url);
  const picked = PAY_PLANS[url.searchParams.get("plan") ?? ""];
  if (!picked) return err(400, "VALIDATION_FAILED");
  const { tier, cycle } = picked;

  // ---- 买家定位：会话 → 购买邮箱兜底 → 登录重定向（带 next 回跳，不静默弹回） ----
  const user = await getSessionUser(request, env);
  let userId: number;
  let email: string;
  if (user) {
    userId = user.id;
    email = user.email; // 登录态忽略 ?email=：一律绑定会话账号
  } else {
    const rawEmail = (url.searchParams.get("email") ?? "").trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) && rawEmail.length <= 254) {
      const guestId = await userIdForPurchaseEmail(env, rawEmail);
      if (guestId === null) return err(500, "INTERNAL");
      userId = guestId;
      email = rawEmail;
    } else if (googleLoginAvailable(env)) {
      // Google 登录优先：302 登录，next 回跳本端点（登录后自动继续本次购买；dev mock consent 同链路）
      const next = encodeURIComponent(`${url.pathname}${url.search}`);
      return new Response(null, {
        status: 302,
        headers: { Location: `/api/auth/google/start?next=${next}`, "Cache-Control": "no-store" },
      });
    } else {
      // Google 接不通（staging/prod 凭据未配）：购买邮箱收集兜底落点——前端表单收集后带 ?email= 回本端点，
      // 权益绑购买邮箱（guest:<email> 账号行），全链路无 501 死路
      return new Response(null, {
        status: 302,
        headers: {
          Location: `/pricing?plan=${encodeURIComponent(url.searchParams.get("plan") ?? "")}&email_needed=1`,
          "Cache-Control": "no-store",
        },
      });
    }
  }

  // ---- P0-2 重复订阅门控（与 POST /api/billing/checkout 真收款路径同口径）----
  const cur = await env.DB.prepare("SELECT status FROM subscriptions WHERE user_id = ?")
    .bind(userId)
    .first<{ status: string }>();
  if (cur && (cur.status === "active" || cur.status === "past_due")) {
    return err(409, "ALREADY_SUBSCRIBED", { cta: { kind: "manage", url: "/account/" } });
  }

  // ---- Waffo checkout：successUrl 恒为 PAY_RETURN_URL；buyerIdentity/metadata 供 webhook 定位与落档 ----
  // test 模式：PAYMENT_TEST_* client + test 店/test SKU（waffo-products.json test 环境镜像），回跳同恒 PAY_RETURN_URL
  const productId = testMode ? waffoTestProductIdFor(tier, cycle) : waffoProductIdFor(env, tier, cycle);
  if (!productId) return err(501, "NOT_READY"); // 双保险（test 四档恒齐；live 由 waffoKeysBound 覆盖）
  try {
    const result = testMode
      ? await createWaffoTestCheckout(env, { tier, cycle, userId, email, successUrl: PAY_RETURN_URL })
      : await waffoClient(env).checkout.authenticated.create({
          ...(env.WAFFO_STORE_ID ? { storeId: env.WAFFO_STORE_ID } : {}),
          productId,
          currency: "USD",
          buyerIdentity: String(userId),
          buyerEmail: email,
          successUrl: PAY_RETURN_URL,
          orderMerchantExternalId: `hf-${userId}-${tier}-${cycle}-${Date.now()}`.slice(0, 128),
          metadata: { user_id: String(userId), tier, billing_cycle: cycle }, // webhook 归一化回传 tier/cycle/user_id
        });
    if (!result.checkoutUrl) return err(502, "INTERNAL");
    return new Response(null, {
      status: 302,
      headers: {
        Location: result.checkoutUrl,
        "Cache-Control": "no-store",
        ...(testMode ? { "X-Payment-Mode": "test" } : {}), // 测试模式标识（复核证据；前端横幅以 /api/pay/status test_mode 为准）
      },
    });
  } catch (e) {
    if (e instanceof WaffoPancakeError && e.status === 501) return err(501, "NOT_READY");
    console.error("pay checkout failed", e);
    return err(502, "INTERNAL"); // 私钥无效/上游失败：凭据已配但不通=502，本地不猜状态
  }
}

/** GET /api/pay/return —— Waffo 支付回跳（successUrl 常量落点）。UX-only：零 DB 写、零状态推断——
 *  权益唯一事实源=验签 webhook（/api/webhooks/waffo → applyBillingEvent），回跳参数不可信（防伪造升档）。
 *  已登录 → /account/?payment=return；未登录（多为购买邮箱购买）→ /pricing?payment=return。 */
export async function handlePayReturn(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed(["GET", "HEAD"]);
  const loggedIn = (await getSessionUser(request, env)) !== null;
  return new Response(null, {
    status: 302,
    headers: {
      Location: loggedIn ? "/account/?payment=return" : "/pricing?payment=return",
      "Cache-Control": "no-store",
    },
  });
}

/** GET /api/pay/portal —— 订阅管理入口：已登录 302 /account/（取消/周期/退款入口所在页）；未登录 401+登录 cta */
export async function handlePayPortal(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const user = await getSessionUser(request, env);
  if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  return new Response(null, { status: 302, headers: { Location: "/account/", "Cache-Control": "no-store" } });
}
