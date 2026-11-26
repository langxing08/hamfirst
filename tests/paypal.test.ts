/**
 * R11.1 单测 — PayPal 支付集成（node:test，tsx --test 跑；沿用 R8.5 billing 78 断言风格补 PayPal 版）
 * 覆盖：checkout approval_url / 降级 501 / webhook 证书验签（拒+过）/ ACTIVATED 升档 /
 *       CANCELLED=不再续费（R19.2：已付当期内保留权益；到期由 entitlements 兜底降档 Free+只读+90 天导出窗）/
 *       EXPIRED 终局立即降档 / UNCANCELED 撤回取消 / SUSPENDED past_due / SALE.COMPLETED 续期扣款 /
 *       REFUNDED / 幂等重复投递 / 退款 quote 费率 env 配置（老板 2026-11-04 终裁 3.49%+$0.49）/
 *       用户侧 cancel 真模式（先读订阅详情取周期末真值→远端取消→本地落 canceled；远端失败不动本地）
 * 纪律：不触真实 PayPal——globalThis.fetch 打桩；D1 为内存 Fake，SQL 逐句分派。
 */
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  applyBillingEvent,
  cancelPayPalSubscription,
  createPayPalSubscription,
  handlePayPalWebhook,
  parsePayPalWebhook,
  refundFeeConfig,
  refundQuote,
  resolveCancelPeriodEnd,
  verifyPayPalSignature,
  type BillingEvent,
} from "../src/billing/paypal";
import { handleCheckout } from "../src/billing/checkout";
import { billingProviderReady } from "../src/billing/ready";
import { handleCancel } from "../src/billing/cancel";
import { getEntitlements } from "../src/billing/entitlements";
import type { Env } from "../src/common";

// ---------- 内存 FakeD1（覆盖被测路径的全部 SQL） ----------

interface SubRow {
  user_id: number; tier: string; billing_cycle: string; provider_sub_id: string;
  status: string; auto_renew: number; period_end: string;
  canceled_at: string | null; refunded_at: string | null; last_charged_at: string | null; price_paid: number | null;
  provider?: string; // R15.1 双通道列（INSERT 第 7 参；缺省 paypal）
}

class FakeDB {
  webhookIds = new Set<string>();
  users = new Map<number, { plan: string }>();
  subs = new Map<string, SubRow>();
  subByUser = new Map<number, string>();
  /** R17.5 故障注入：命中的 SQL 在执行时抛错（模拟 D1 中途失败，验证 batch 整体回滚） */
  failOn: RegExp | null = null;

  prepare(sql: string) {
    const s = sql.replace(/\s+/g, " ").trim();
    const mk = (args: unknown[]) => ({
      sql: s, args, // batch() 需要回看语句（D1PreparedStatement 在 fake 里的最小形状）
      run: async () => this.dispatch(s, args),
      first: async () => this.dispatch(s, args),
    });
    return {
      bind: (...args: unknown[]) => mk(args),
      run: mk([]).run,
      first: mk([]).first,
    };
  }

  /** D1 batch 语义：单事务——顺序执行，任一语句抛错整体回滚到快照 */
  async batch(stmts: { sql: string; args: unknown[]; run: () => Promise<unknown> }[]): Promise<unknown[]> {
    const snap = this.snapshot();
    try {
      const out: unknown[] = [];
      for (const st of stmts) out.push(await st.run());
      return out;
    } catch (e) {
      this.restore(snap);
      throw e;
    }
  }

  private snapshot() {
    return {
      webhookIds: new Set(this.webhookIds),
      users: new Map([...this.users].map(([k, v]) => [k, { ...v }])),
      subs: new Map([...this.subs].map(([k, v]) => [k, { ...v }])),
      subByUser: new Map(this.subByUser),
    };
  }

  private restore(s: ReturnType<FakeDB["snapshot"]>) {
    this.webhookIds = s.webhookIds; this.users = s.users; this.subs = s.subs; this.subByUser = s.subByUser;
  }

  private async dispatch(s: string, args: unknown[]): Promise<unknown> {
    if (this.failOn && this.failOn.test(s)) throw new Error(`injected failure: ${s.slice(0, 60)}`);
    if (s.startsWith("INSERT INTO webhook_events")) {
      const id = args[0] as string;
      if (this.webhookIds.has(id)) throw new Error("UNIQUE constraint failed: webhook_events.id");
      this.webhookIds.add(id);
      return { success: true };
    }
    if (s === "SELECT id FROM webhook_events WHERE id = ?") {
      return this.webhookIds.has(args[0] as string) ? { id: args[0] } : null;
    }
    if (s === "SELECT status FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      const row = subId ? this.subs.get(subId) : undefined;
      return row ? { status: row.status } : null;
    }
    if (s === "SELECT id FROM users WHERE id = ?") { // R17.9 用户存在性守卫
      return this.users.has(args[0] as number) ? { id: args[0] } : null;
    }
    if (s.startsWith("INSERT INTO subscriptions")) { // [userId, tier, cycle, subId, periodEnd, now, provider?]
      const [userId, tier, cycle, subId, periodEnd, now, provider] = args as [number, string, string, string, string, string, string?];
      // R17.9：镜像真库外键 subscriptions.user_id REFERENCES users(id)（0003_reserved_v15.sql:78）——用户不在库即抛
      if (!this.users.has(userId)) throw new Error("FOREIGN KEY constraint failed");
      const row: SubRow = {
        user_id: userId, tier, billing_cycle: cycle, provider_sub_id: subId, status: "active", auto_renew: 1,
        period_end: periodEnd, canceled_at: null, refunded_at: null, last_charged_at: now, price_paid: null,
        provider: provider ?? "paypal",
      };
      this.subs.set(subId, row); this.subByUser.set(userId, subId);
      return { success: true };
    }
    if (s === "SELECT user_id, tier, billing_cycle FROM subscriptions WHERE provider_sub_id = ?") {
      return this.subs.get(args[0] as string) ?? null;
    }
    if (s === "SELECT tier, billing_cycle, period_end FROM subscriptions WHERE provider_sub_id = ?") {
      return this.subs.get(args[0] as string) ?? null;
    }
    if (s === "SELECT user_id, tier, billing_cycle, period_end, last_charged_at FROM subscriptions WHERE provider_sub_id = ?") { // R19.2 取消族周期末解析
      return this.subs.get(args[0] as string) ?? null;
    }
    if (s === "SELECT user_id, tier, period_end FROM subscriptions WHERE provider_sub_id = ?") { // R19.2 UNCANCELED
      return this.subs.get(args[0] as string) ?? null;
    }
    if (s.startsWith("UPDATE subscriptions SET status='active', period_end=?")) { // [periodEnd, now, subId]
      const [periodEnd, now, subId] = args as [string, string, string];
      const r = this.subs.get(subId); if (r) { r.status = "active"; r.auto_renew = 1; r.period_end = periodEnd; r.last_charged_at = now; r.canceled_at = null; r.refunded_at = null; }
      return { success: true };
    }
    if (s.startsWith("UPDATE subscriptions SET status='active', auto_renew=1, period_end=?, canceled_at=NULL")) { // [periodEnd, subId]（R19.2 UNCANCELED）
      const [periodEnd, subId] = args as [string, string];
      const r = this.subs.get(subId); if (r) { r.status = "active"; r.auto_renew = 1; r.period_end = periodEnd; r.canceled_at = null; }
      return { success: true };
    }
    if (s.startsWith("UPDATE subscriptions SET price_paid = ?")) { // [price, subId]
      const r = this.subs.get(args[1] as string); if (r) r.price_paid = args[0] as number;
      return { success: true };
    }
    if (s.includes("canceled_at=COALESCE(canceled_at, ?), refunded_at=COALESCE(refunded_at, ?)")) { // [now, refundedAt, subId]
      const [now, refundedAt, subId] = args as [string, string, string];
      const r = this.subs.get(subId); if (r) { r.status = "canceled"; r.auto_renew = 0; r.canceled_at ??= now; r.refunded_at ??= refundedAt; }
      return { success: true };
    }
    if (s.includes("status='canceled', auto_renew=0, period_end=?")) { // [periodEnd, now, subId]（R19.2 CANCELLED/EXPIRED：不动 users.plan）
      const [periodEnd, now, subId] = args as [string, string, string];
      const r = this.subs.get(subId); if (r) { r.status = "canceled"; r.auto_renew = 0; r.period_end = periodEnd; r.canceled_at ??= now; }
      return { success: true };
    }
    if (s.startsWith("UPDATE subscriptions SET status='past_due'")) { // [subId]
      const r = this.subs.get(args[0] as string); if (r) r.status = "past_due";
      return { success: true };
    }
    if (s.startsWith("UPDATE users SET plan = 'free'")) { // [userId]
      if (this.users.has(args[0] as number)) this.users.set(args[0] as number, { plan: "free" }); // R17.9 镜像真库：UPDATE 命中 0 行不写
      return { success: true };
    }
    if (s.startsWith("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ? AND plan <> ?")) { // [plan, userId, plan]（R19.2 缓存自愈）
      const uid = args[1] as number;
      if (this.users.has(uid) && this.users.get(uid)!.plan !== (args[0] as string)) this.users.set(uid, { plan: args[0] as string });
      return { success: true };
    }
    if (s.startsWith("UPDATE users SET plan = ?, updated_at")) { // [plan, userId]
      const uid = args[1] as number;
      if (this.users.has(uid)) this.users.set(uid, { plan: args[0] as string }); // R17.9 镜像真库：UPDATE 命中 0 行不写
      return { success: true };
    }
    if (s === "SELECT tier, billing_cycle, status, period_end, auto_renew, canceled_at, refunded_at FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    if (s === "SELECT provider_sub_id, status, period_end, canceled_at, provider FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    if (s === "SELECT period_end, canceled_at FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    if (s === "SELECT last_charged_at, price_paid, tier, billing_cycle, status FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    throw new Error(`FakeDB: unhandled SQL: ${s}`);
  }
}

// ---------- env / fetch 打桩 ----------

function makeEnv(db: FakeDB, over: Partial<Env> = {}): Env {
  return {
    DB: db as unknown as D1Database,
    WL_KV: (() => {
      const store = new Map<string, string>();
      return {
        async put(k: string, v: string) { store.set(k, v); },
        async get(k: string) { return store.get(k) ?? null; },
        async delete(k: string) { store.delete(k); },
      } as unknown as KVNamespace;
    })(),
    BUCKET: {} as unknown as R2Bucket,
    RATELIMIT_SALT: "test-salt",
    ASSETS: {} as unknown as Fetcher,
    ENV_NAME: "dev",
    PAYPAL_CLIENT_ID: "cid",
    PAYPAL_CLIENT_SECRET: "csecret",
    PAYPAL_WEBHOOK_ID: "WH-TEST",
    PAYPAL_API_BASE: "http://pp.mock",
    PAYPAL_PLAN_BASIC_MONTHLY: "P-BM",
    PAYPAL_PLAN_BASIC_YEARLY: "P-BY",
    PAYPAL_PLAN_PRO_MONTHLY: "P-PM",
    PAYPAL_PLAN_PRO_YEARLY: "P-PY",
    REFUND_FEE_PERCENT: "3.49",
    REFUND_FEE_FIXED: "0.49",
    ...over,
  } as Env;
}

const realFetch = globalThis.fetch;
let calls: { url: string; init?: RequestInit }[] = [];

function stubFetch(handler: (url: string, init?: RequestInit) => { status: number; body: unknown }) {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const { status, body } = handler(url, init);
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

beforeEach(() => { calls = []; });
afterEach(() => { globalThis.fetch = realFetch; });

async function readJson(r: Response): Promise<Record<string, unknown>> {
  return JSON.parse(await r.text()) as Record<string, unknown>;
}

// PayPal 载荷构造
const PP_HEADERS = {
  "paypal-auth-algo": "SHA256withRSA",
  "paypal-cert-url": "https://pp.mock/cert",
  "paypal-transmission-id": "tid-1",
  "paypal-transmission-sig": "sig-1",
  "paypal-transmission-time": "2026-11-04T00:00:00Z",
};

function webhookRequest(body: unknown, headers: Record<string, string> = PP_HEADERS): Request {
  return new Request("https://app.test/api/webhooks/paypal", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function activatedBody(id: string, subId: string, planId: string, userId: number) {
  return {
    id, event_type: "BILLING.SUBSCRIPTION.ACTIVATED", create_time: new Date().toISOString(),
    resource: {
      id: subId, plan_id: planId, custom_id: String(userId), status: "ACTIVE",
      start_time: new Date().toISOString(),
      billing_info: { next_billing_time: new Date(Date.now() + 30 * 86400_000).toISOString() },
    },
  };
}

const okVerify = (url: string) =>
  url.endsWith("/v1/notifications/verify-webhook-signature")
    ? { status: 200, body: { verification_status: "SUCCESS" } }
    : url.endsWith("/v1/oauth2/token") ? { status: 200, body: { access_token: "tok" } }
    : { status: 200, body: {} };

// ---------- 1. checkout ----------

test("checkout 真模式：token+创建订阅 → approval link（checkout_url 形状不变）", async () => {
  const env = makeEnv(new FakeDB());
  stubFetch((url, init) => {
    if (url.endsWith("/v1/oauth2/token")) return { status: 200, body: { access_token: "tok" } };
    if (url.endsWith("/v1/billing/subscriptions")) return {
      status: 201,
      body: { id: "I-ABC123", status: "APPROVAL_PENDING", links: [
        { href: "https://pp.mock/approve", rel: "approve" }, { href: "https://pp.mock/self", rel: "self" },
      ] },
    };
    return { status: 404, body: {} };
  });
  const req = new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://app.test" },
    body: JSON.stringify({ tier: "basic", billing_cycle: "monthly" }),
  });
  const r = await handleCheckout(req, env, 7);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.checkout_url, "https://pp.mock/approve");
  assert.equal(body.mock, false);
  assert.equal(body.subscription_id, "I-ABC123");
  const create = calls.find((c) => c.url.endsWith("/v1/billing/subscriptions"));
  assert.ok(create, "create subscription call made");
  const sent = JSON.parse(String(create?.init?.body));
  assert.equal(sent.plan_id, "P-BM");
  assert.equal(sent.custom_id, "7"); // 事件回传定位用户
  assert.equal(sent.application_context.shipping_preference, "NO_SHIPPING");
});

test("checkout 非法档位/周期 → 400（无上游调用）", async () => {
  const env = makeEnv(new FakeDB());
  stubFetch(() => ({ status: 200, body: {} }));
  const mk = (b: unknown) => new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
  assert.equal((await handleCheckout(mk({ tier: "enterprise" }), env, 7)).status, 400);
  assert.equal((await handleCheckout(mk({ tier: "basic", billing_cycle: "weekly" }), env, 7)).status, 400);
  assert.equal(calls.length, 0);
});

test("checkout 缺凭据：dev=mock 收银台；staging=501 NOT_READY", async () => {
  const noCreds = makeEnv(new FakeDB(), { PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined });
  const mk = () => new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier: "basic" }) });
  const rDev = await handleCheckout(mk(), noCreds, 7);
  const devBody = await readJson(rDev);
  assert.equal(rDev.status, 200);
  assert.equal(devBody.mock, true);
  assert.ok(String(devBody.checkout_url).startsWith("/api/billing/mock/checkout"));

  const staging = makeEnv(new FakeDB(), {
    PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined, ENV_NAME: "staging",
  });
  assert.equal((await handleCheckout(mk(), staging, 7)).status, 501);
});

test("checkout 有凭据但 plan_id 未回填 → 501 NOT_READY（不猜）", async () => {
  const env = makeEnv(new FakeDB(), { PAYPAL_PLAN_PRO_YEARLY: undefined });
  stubFetch((url) => url.endsWith("/v1/oauth2/token") ? { status: 200, body: { access_token: "tok" } } : { status: 200, body: {} });
  const req = new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier: "pro", billing_cycle: "yearly" }) });
  assert.equal((await handleCheckout(req, env, 7)).status, 501);
});

test("R17.7 对照（paypal 真模式）：billingProviderReady ⟺ handleCheckout 不返回 501，四档 × 环境逐一", async () => {
  stubFetch((url) => {
    if (url.endsWith("/v1/oauth2/token")) return { status: 200, body: { access_token: "tok" } };
    if (url.endsWith("/v1/billing/subscriptions")) {
      return { status: 201, body: { id: "I-ABC123", status: "APPROVAL_PENDING", links: [{ href: "https://pp.mock/approve", rel: "approve" }] } };
    }
    return { status: 404, body: {} };
  });
  const plans = ["PAYPAL_PLAN_BASIC_MONTHLY", "PAYPAL_PLAN_BASIC_YEARLY", "PAYPAL_PLAN_PRO_MONTHLY", "PAYPAL_PLAN_PRO_YEARLY"] as const;
  const matrix: { name: string; over: Partial<Env>; expect: boolean }[] = [
    { name: "dev 凭据+plan 齐 → 真模式可用", over: { ENV_NAME: "dev" }, expect: true },
    { name: "staging 凭据+plan 齐 → 可用", over: { ENV_NAME: "staging" }, expect: true },
    { name: "production 凭据+plan 齐 → 可用", over: { ENV_NAME: "production" }, expect: true },
    ...plans.map((p) => ({ name: `staging 缺 ${p}`, over: { ENV_NAME: "staging", [p]: undefined }, expect: false })),
    { name: "dev 凭据在但缺 plan（不靠 dev 兜底）", over: { ENV_NAME: "dev", PAYPAL_PLAN_BASIC_MONTHLY: undefined }, expect: false },
    { name: "staging 无凭据 → 不可用", over: { ENV_NAME: "staging", PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined }, expect: false },
    { name: "dev 无凭据 → mock 可用", over: { ENV_NAME: "dev", PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined }, expect: true },
    { name: "ENV_NAME 缺省 + 无凭据 → mock 可用", over: { ENV_NAME: undefined, PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined }, expect: true },
  ];
  const combos = [["basic", "monthly"], ["basic", "yearly"], ["pro", "monthly"], ["pro", "yearly"]] as const;
  for (const { name, over, expect } of matrix) {
    const env = makeEnv(new FakeDB(), over);
    if (over.ENV_NAME === undefined) delete env.ENV_NAME;
    assert.equal(billingProviderReady(env, "paypal"), expect, name);
    for (const [tier, billing_cycle] of combos) {
      const req = new Request("https://app.test/api/billing/checkout", {
        method: "POST", headers: { "content-type": "application/json", origin: "https://app.test" },
        body: JSON.stringify({ tier, billing_cycle, provider: "paypal" }) });
      const r = await handleCheckout(req, env, 7);
      assert.equal(r.status === 501, !expect, `${name} / ${tier}/${billing_cycle}: checkout=${r.status}`);
    }
  }
});

test("createPayPalSubscription：PayPal 5xx → 抛错（checkout 映射 502）", async () => {
  const env = makeEnv(new FakeDB());
  stubFetch((url) => url.endsWith("/v1/oauth2/token")
    ? { status: 200, body: { access_token: "tok" } }
    : url.endsWith("/v1/billing/subscriptions") ? { status: 500, body: {} } : { status: 200, body: {} });
  const req = new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier: "basic" }) });
  assert.equal((await handleCheckout(req, env, 7)).status, 502);
});

// ---------- 1b. P0-2（R17.5）重复订阅门控 ----------

function checkoutReq(provider?: "paypal" | "waffo") {
  return new Request("https://app.test/api/billing/checkout", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://app.test" },
    body: JSON.stringify({ tier: "pro", billing_cycle: "yearly", ...(provider ? { provider } : {}) }),
  });
}

test("P0-2 checkout 门控：active 订阅再 checkout → 409 ALREADY_SUBSCRIBED + manage 入口，上游零调用", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 7, "I-OLD");
  stubFetch(okVerify);
  const r = await handleCheckout(checkoutReq(), env, 7);
  const body = await readJson(r);
  assert.equal(r.status, 409);
  const e = body.error as { code: string; message: string; action?: { kind: string; url: string } };
  assert.equal(e.code, "ALREADY_SUBSCRIBED");
  assert.match(e.message, /active subscription/i);
  assert.deepEqual(e.action, { kind: "manage", url: "/account/" });
  assert.equal(calls.length, 0, "拒绝发生在任何上游调用之前（不建新订阅）");
});

test("P0-2 checkout 门控：past_due 同拦；canceled（保留期）放行；无订阅放行", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 7, "I-PD");
  db.subs.get("I-PD")!.status = "past_due";
  assert.equal((await handleCheckout(checkoutReq(), env, 7)).status, 409, "past_due 仍是在途订阅，拦");

  seedActiveSub(db, 8, "I-CX");
  db.subs.get("I-CX")!.status = "canceled";
  db.subs.get("I-CX")!.canceled_at = new Date().toISOString();
  stubFetch((url, init) => {
    if (url.endsWith("/v1/oauth2/token")) return { status: 200, body: { access_token: "tok" } };
    if (url.endsWith("/v1/billing/subscriptions")) {
      assert.equal(JSON.parse(String(init?.body)).plan_id, "P-PY");
      return { status: 201, body: { id: "I-NEW", links: [{ href: "https://pp.mock/approve", rel: "approve" }] } };
    }
    return { status: 404, body: {} };
  });
  assert.equal((await handleCheckout(checkoutReq(), env, 8)).status, 200, "已取消=契约允许的恢复路径，放行");
  assert.equal((await handleCheckout(checkoutReq(), env, 9)).status, 200, "无订阅放行");
});

test("P0-2 checkout 门控：跨通道——PayPal 订阅中改点 Waffo 卡支付同样 409；dev mock 路径不拦", async () => {
  const db = new FakeDB();
  seedActiveSub(db, 7, "I-OLD");
  // Waffo 无凭据但 staging → 本应 501；门控在 provider 分支之前 → 409 优先
  const staging = makeEnv(db, { PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined, ENV_NAME: "staging" });
  const r = await handleCheckout(checkoutReq("waffo"), staging, 7);
  assert.equal(r.status, 409);
  assert.equal(((await readJson(r)).error as { code: string }).code, "ALREADY_SUBSCRIBED");
  // dev mock（无凭据、无真钱）不拦：仍返回 mock 收银台
  const dev = makeEnv(db, { PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined });
  const rDev = await handleCheckout(checkoutReq(), dev, 7);
  assert.equal(rDev.status, 200);
  assert.equal((await readJson(rDev)).mock, true);
});

// ---------- 2. webhook 验签 ----------

test("webhook 缺凭据/缺 webhook_id → 501 NOT_READY", async () => {
  const db = new FakeDB();
  assert.equal((await handlePayPalWebhook(webhookRequest({}, {}), makeEnv(db, { PAYPAL_CLIENT_ID: undefined, PAYPAL_CLIENT_SECRET: undefined }))).status, 501);
  assert.equal((await handlePayPalWebhook(webhookRequest({}, {}), makeEnv(db, { PAYPAL_WEBHOOK_ID: undefined }))).status, 501);
  assert.equal(calls.length, 0);
});

test("webhook 无签名头 → 403（不发起上游验证）", async () => {
  stubFetch(okVerify);
  const r = await handlePayPalWebhook(webhookRequest(activatedBody("WH-X1", "I-S1", "P-BM", 7), {}), makeEnv(new FakeDB()));
  const body = await readJson(r);
  assert.equal(r.status, 403);
  assert.equal((body.error as { code: string }).code, "SIGNATURE_INVALID");
  assert.equal(calls.length, 0, "无头即拒，不打 PayPal");
});

test("webhook 验签 FAILURE → 403；非 POST → 405；坏 JSON → 400", async () => {
  stubFetch((url) =>
    url.endsWith("/v1/oauth2/token") ? { status: 200, body: { access_token: "tok" } }
    : { status: 200, body: { verification_status: "FAILURE" } });
  const env = makeEnv(new FakeDB());
  const r = await handlePayPalWebhook(webhookRequest(activatedBody("WH-X2", "I-S1", "P-BM", 7)), env);
  assert.equal(r.status, 403);
  assert.equal(calls.length, 2, "token+verify 各一次");

  const r405 = await handlePayPalWebhook(new Request("https://app.test/api/webhooks/paypal", { method: "GET" }), env);
  assert.equal(r405.status, 405);

  stubFetch(okVerify);
  // 验签通过但载荷不合法（无 id / 未知结构）→ 400；body 非法 JSON 在验签层即拒（403）
  const r400 = await handlePayPalWebhook(webhookRequest({ event_type: "BILLING.SUBSCRIPTION.ACTIVATED", resource: {} }), env);
  assert.equal(r400.status, 400);
  const rBadJson = await handlePayPalWebhook(webhookRequest("{not json"), env);
  assert.equal(rBadJson.status, 403, "非法 JSON 无法构造验签载荷 → 按签名无效拒");
});

test("verifyPayPalSignature：verify 接口非 200 → false", async () => {
  stubFetch((url) =>
    url.endsWith("/v1/oauth2/token") ? { status: 200, body: { access_token: "tok" } }
    : url.endsWith("/verify-webhook-signature") ? { status: 500, body: {} }
    : { status: 200, body: {} });
  const env = makeEnv(new FakeDB());
  const ok = await verifyPayPalSignature(env, new Headers(PP_HEADERS), JSON.stringify({ id: "WH-9" }));
  assert.equal(ok, false);
});

// ---------- 3. 事件落地 ----------

test("ACTIVATED → 升档：subscriptions active + users.plan 同步 + entitlements 即时生效", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(7, { plan: "free" });
  stubFetch(okVerify);
  const r = await handlePayPalWebhook(webhookRequest(activatedBody("WH-ACT-001", "I-SUB-A1", "P-BY", 7)), env);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.ok, true);

  const sub = db.subs.get("I-SUB-A1")!;
  assert.equal(sub.tier, "basic");
  assert.equal(sub.billing_cycle, "yearly");
  assert.equal(sub.status, "active");
  assert.equal(sub.period_end > new Date().toISOString(), true, "period_end 未来");
  assert.equal(db.users.get(7)?.plan, "basic");
  const ent = await getEntitlements(env, 7);
  assert.equal(ent.tier, "basic");
  assert.equal(ent.access_mode, "full");
});

test("ACTIVATED 幂等：同一 WH id 重复投递 → duplicate:true 且不重放", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(7, { plan: "free" });
  stubFetch(okVerify);
  const payload = activatedBody("WH-ACT-DUP1", "I-SUB-DUP", "P-PM", 7);
  const r1 = await readJson(await handlePayPalWebhook(webhookRequest(payload), env));
  const r2 = await readJson(await handlePayPalWebhook(webhookRequest(payload), env));
  assert.equal(r1.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(db.webhookIds.size, 1);
});

test("R19.2 CANCELLED → 取消=不再续费：已付当期内保留付费权益（tier/access_mode 不变、不动 users.plan）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(7, { plan: "pro" });
  db.subs.set("I-SUB-C1", {
    user_id: 7, tier: "pro", billing_cycle: "monthly", provider_sub_id: "I-SUB-C1", status: "active",
    auto_renew: 1, period_end: new Date(Date.now() + 20 * 86400_000).toISOString(),
    canceled_at: null, refunded_at: null, last_charged_at: new Date().toISOString(), price_paid: 9.9,
  });
  db.subByUser.set(7, "I-SUB-C1");
  stubFetch(okVerify);
  const payload = { id: "WH-CXL-001", event_type: "BILLING.SUBSCRIPTION.CANCELLED", resource: { id: "I-SUB-C1", custom_id: "7" } };
  const r = await handlePayPalWebhook(webhookRequest(payload), env);
  assert.equal(r.status, 200);

  const ent = await getEntitlements(env, 7);
  assert.equal(ent.tier, "pro", "保留期仍是 Pro（老板 2026-11-26 批准口径）");
  assert.equal(ent.access_mode, "full");
  assert.equal(ent.export_until, null, "保留期不启动导出窗倒计时");
  assert.equal(db.users.get(7)?.plan, "pro", "取消事件不改展示缓存（到期由 entitlements 兜底降档）");
  const sub = db.subs.get("I-SUB-C1")!;
  assert.equal(sub.status, "canceled");
  assert.equal(sub.auto_renew, 0, "不再续费");
  assert.ok(sub.canceled_at);
});

test("R19.2 CANCELLED 事件带 next_billing_time → period_end 采信真值（刷新订阅行周期末）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(13, { plan: "basic" });
  const truth = new Date(Date.now() + 12 * 86400_000).toISOString(); // 真值=12 天后（订阅行旧值=20 天后，不应采信旧值）
  db.subs.set("I-SUB-C2", {
    user_id: 13, tier: "basic", billing_cycle: "monthly", provider_sub_id: "I-SUB-C2", status: "active",
    auto_renew: 1, period_end: new Date(Date.now() + 20 * 86400_000).toISOString(),
    canceled_at: null, refunded_at: null, last_charged_at: new Date().toISOString(), price_paid: 4.9,
  });
  db.subByUser.set(13, "I-SUB-C2");
  stubFetch(okVerify);
  const payload = {
    id: "WH-CXL-002", event_type: "BILLING.SUBSCRIPTION.CANCELLED",
    resource: { id: "I-SUB-C2", custom_id: "13", billing_info: { next_billing_time: truth } },
  };
  assert.equal((await handlePayPalWebhook(webhookRequest(payload), env)).status, 200);
  assert.equal(db.subs.get("I-SUB-C2")?.period_end, truth);
});

test("R19.2 到期兜底：canceled 且 period_end 已过 → 解析权益时就地降档 Free+只读+导出窗从 period_end 起算；users.plan 自愈（无回调/cron）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(10, { plan: "pro" }); // 展示缓存陈旧（回调丢失/无 cron 巡检）
  const end = new Date(Date.now() - 10 * 86400_000);
  db.subs.set("I-SUB-OLD", {
    user_id: 10, tier: "pro", billing_cycle: "monthly", provider_sub_id: "I-SUB-OLD", status: "canceled",
    auto_renew: 0, period_end: end.toISOString(), canceled_at: new Date(Date.now() - 25 * 86400_000).toISOString(),
    refunded_at: null, last_charged_at: null, price_paid: 9.9,
  });
  db.subByUser.set(10, "I-SUB-OLD");
  const ent = await getEntitlements(env, 10);
  assert.equal(ent.tier, "free");
  assert.equal(ent.access_mode, "readonly");
  assert.ok(ent.export_until, "导出窗存在");
  const days = (Date.parse(ent.export_until!) - end.getTime()) / 86400_000;
  assert.ok(Math.abs(days - 90) < 0.01, `导出窗=period_end+90 天，实得 ${days.toFixed(2)} 天`);
  assert.equal(db.users.get(10)?.plan, "free", "users.plan 缓存自愈");
  assert.equal(db.subs.get("I-SUB-OLD")?.status, "canceled", "订阅行真值不改写");
  // 旧口径遗留：取消时缓存被写成 free 但仍在保留期 → 自愈回付费档
  db.users.set(7, { plan: "free" });
  db.subs.set("I-SUB-LEGACY", {
    user_id: 7, tier: "basic", billing_cycle: "monthly", provider_sub_id: "I-SUB-LEGACY", status: "canceled",
    auto_renew: 0, period_end: new Date(Date.now() + 5 * 86400_000).toISOString(),
    canceled_at: new Date(Date.now() - 25 * 86400_000).toISOString(),
    refunded_at: null, last_charged_at: null, price_paid: 4.9,
  });
  db.subByUser.set(7, "I-SUB-LEGACY");
  const legacy = await getEntitlements(env, 7);
  assert.equal(legacy.tier, "basic");
  assert.equal(legacy.access_mode, "full");
  assert.equal(db.users.get(7)?.plan, "basic", "保留期缓存自愈回付费档");
});

test("R19.2 UNCANCELED（撤回取消/重新激活）→ 恢复 active、清 canceled_at、auto_renew=1，period_end 不续期，users.plan 回付费档", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 14, "I-UNC-1");
  const row = db.subs.get("I-UNC-1")!;
  row.status = "canceled"; row.auto_renew = 0; row.canceled_at = new Date().toISOString();
  db.users.set(14, { plan: "free" }); // 旧口径遗留缓存
  const { duplicate } = await applyBillingEvent(env, {
    id: "wh-unc-00000001", type: "UNCANCELED", created_at: new Date().toISOString(),
    data: { sub_id: "I-UNC-1", user_id: 14 },
  });
  assert.equal(duplicate, false);
  assert.equal(row.status, "active");
  assert.equal(row.canceled_at, null);
  assert.equal(row.auto_renew, 1);
  assert.ok(row.period_end > new Date().toISOString(), "period_end 保留（未续期）");
  assert.equal(row.last_charged_at !== null && Date.now() - new Date(row.last_charged_at!).getTime() >= 0, true, "不扣款");
  assert.equal(db.users.get(14)?.plan, "basic");
  const ent = await getEntitlements(env, 14);
  assert.equal(ent.tier, "basic");
  assert.equal(ent.access_mode, "full");
  assert.equal(ent.subscription?.auto_renew, true);
});

test("R19.2 resolveCancelPeriodEnd：① 事件真值 ② 订阅行未来 period_end ③ 最近扣款+周期 ④ 兜底 now", () => {
  const now = new Date("2026-11-26T00:00:00Z");
  const iso = (d: Date) => d.toISOString();
  const truth = iso(new Date("2026-12-20T00:00:00Z"));
  const row = { billing_cycle: "monthly", period_end: iso(new Date("2026-12-26T00:00:00Z")), last_charged_at: "2026-11-01T00:00:00Z" };
  assert.equal(resolveCancelPeriodEnd({ period_end: truth }, row, now), truth, "① 事件真值优先");
  assert.equal(resolveCancelPeriodEnd({}, row, now), row.period_end, "② 订阅行未来值");
  assert.equal(resolveCancelPeriodEnd({ period_end: "garbage" }, row, now), row.period_end, "非法真值不采信");
  const staleRow = { billing_cycle: "monthly", period_end: "2026-11-20T00:00:00Z", last_charged_at: "2026-11-10T00:00:00Z" };
  assert.equal(resolveCancelPeriodEnd({}, staleRow, now), "2026-12-10T00:00:00.000Z", "③ 过期行值 → 扣款+30 天");
  const yearly = { billing_cycle: "yearly", period_end: "", last_charged_at: "2026-11-01T00:00:00Z" };
  assert.equal(resolveCancelPeriodEnd({ last_charged_at: "2026-11-05T00:00:00Z" }, yearly, now), "2027-11-05T00:00:00.000Z", "年付 +365 天，取较晚扣款");
  const none = { billing_cycle: "monthly", period_end: "", last_charged_at: null };
  assert.equal(resolveCancelPeriodEnd({}, none, now), iso(now), "④ 无依据不白送付费期");
  const tooOld = { billing_cycle: "monthly", period_end: "", last_charged_at: "2026-01-01T00:00:00Z" };
  assert.equal(resolveCancelPeriodEnd({}, tooOld, now), iso(now), "③ 推算已过期 → 兜底 now");
});

test("EXPIRED → 终局：period_end 钳到当前时间，立即降档+导出窗（与取消保留期区分）；SUSPENDED → past_due 宽限至 period_end", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(8, { plan: "basic" });
  const seed = (subId: string) => {
    db.subs.set(subId, {
      user_id: 8, tier: "basic", billing_cycle: "monthly", provider_sub_id: subId, status: "active",
      auto_renew: 1, period_end: new Date(Date.now() + 15 * 86400_000).toISOString(),
      canceled_at: null, refunded_at: null, last_charged_at: new Date().toISOString(), price_paid: 4.9,
    });
    db.subByUser.set(8, subId);
  };
  stubFetch(okVerify);

  seed("I-SUB-E1");
  let r = await handlePayPalWebhook(webhookRequest({ id: "WH-EXP-001", event_type: "BILLING.SUBSCRIPTION.EXPIRED", resource: { id: "I-SUB-E1", custom_id: "8" } }), env);
  assert.equal(r.status, 200);
  let ent = await getEntitlements(env, 8);
  assert.equal(ent.access_mode, "readonly");
  assert.equal(ent.export_until !== null, true, "EXPIRED 也给 90 天导出窗");

  seed("I-SUB-S1");
  db.subs.get("I-SUB-S1")!.canceled_at = null;
  r = await handlePayPalWebhook(webhookRequest({ id: "WH-SUS-001", event_type: "BILLING.SUBSCRIPTION.SUSPENDED", resource: { id: "I-SUB-S1", custom_id: "8" } }), env);
  assert.equal(r.status, 200);
  assert.equal(db.subs.get("I-SUB-S1")?.status, "past_due");
  ent = await getEntitlements(env, 8);
  assert.equal(ent.tier, "basic", "SUSPENDED 宽限：period_end 内仍全量");
  assert.equal(ent.access_mode, "full");
});

test("PAYMENT.SALE.COMPLETED → 续期：period_end 顺延 + last_charged_at/price_paid 留痕", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(9, { plan: "basic" });
  const oldEnd = new Date(Date.now() + 3 * 86400_000).toISOString();
  db.subs.set("I-SUB-R1", {
    user_id: 9, tier: "basic", billing_cycle: "monthly", provider_sub_id: "I-SUB-R1", status: "active",
    auto_renew: 1, period_end: oldEnd, canceled_at: null, refunded_at: null,
    last_charged_at: new Date(Date.now() - 10 * 86400_000).toISOString(), price_paid: 4.9,
  });
  db.subByUser.set(9, "I-SUB-R1");
  stubFetch(okVerify);
  const payload = {
    id: "WH-SALE-001", event_type: "PAYMENT.SALE.COMPLETED",
    resource: { id: "SALE-1", billing_agreement_id: "I-SUB-R1", custom_id: "9", amount: { total: "4.90", currency: "USD" } },
  };
  const r = await handlePayPalWebhook(webhookRequest(payload), env);
  assert.equal(r.status, 200);
  const sub = db.subs.get("I-SUB-R1")!;
  assert.equal(sub.status, "active");
  assert.ok(sub.period_end > oldEnd, "period_end 顺延");
  assert.equal(sub.price_paid, 4.9);
  assert.equal(sub.last_charged_at !== null && Date.now() - new Date(sub.last_charged_at).getTime() < 120_000, true, "last_charged_at=now");
});

test("P1-1（R17.5）年付订阅 SALE.COMPLETED → period_end=+365 天（不再被首笔 SALE 缩成 +30）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  stubFetch(okVerify);
  db.users.set(10, { plan: "free" }); // R17.9 FakeDB 镜像外键后须种用户（真库 subscriptions.user_id REFERENCES users(id)）
  // 年付订阅经真实 webhook 口径 ACTIVATED（plan_id=P-PY → yearly；PayPal 年付 plan 的 next_billing_time=+1 年）
  const ab = activatedBody("WH-Y1-ACTIVATED", "I-SUB-Y1", "P-PY", 10);
  ab.resource.billing_info = { next_billing_time: new Date(Date.now() + 365 * 86400_000).toISOString() };
  const act = await handlePayPalWebhook(webhookRequest(ab), env);
  assert.equal(act.status, 200);
  const afterAct = db.subs.get("I-SUB-Y1")!;
  assert.equal(afterAct.billing_cycle, "yearly");
  const days = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86400_000);
  assert.ok(Math.abs(days(afterAct.period_end) - 365) <= 1, `ACTIVATED period_end≈+365d（实际 ${days(afterAct.period_end)}）`);
  // 首笔 SALE.COMPLETED（PayPal 激活即扣首期款）：必须按订阅行 yearly 顺延
  const sale = await handlePayPalWebhook(webhookRequest({
    id: "WH-Y1-SALE", event_type: "PAYMENT.SALE.COMPLETED",
    resource: { id: "SALE-Y1", billing_agreement_id: "I-SUB-Y1", custom_id: "10", amount: { total: "99.00", currency: "USD" } },
  }), env);
  assert.equal(sale.status, 200);
  const afterSale = db.subs.get("I-SUB-Y1")!;
  assert.ok(Math.abs(days(afterSale.period_end) - 365) <= 1, `SALE 后 period_end 仍≈+365d（实际 ${days(afterSale.period_end)}，修复前=30）`);
  assert.equal(afterSale.price_paid, 99);
  // 对照：月付订阅 SALE 仍 +30
  db.subs.set("I-SUB-M1", { user_id: 11, tier: "basic", billing_cycle: "monthly", provider_sub_id: "I-SUB-M1", status: "active", auto_renew: 1,
    period_end: "", canceled_at: null, refunded_at: null, last_charged_at: null, price_paid: null });
  await applyBillingEvent(env, { id: "dev-sale-m1-000001", type: "RENEWED", created_at: new Date().toISOString(),
    data: { sub_id: "I-SUB-M1", user_id: null, amount: 4.9 } });
  assert.ok(Math.abs(days(db.subs.get("I-SUB-M1")!.period_end) - 30) <= 1, "月付 +30 不变");
  // parser 不再对 RENEWED 硬写 period_end
  const parsed = parsePayPalWebhook(env, { id: "WH-Y1-SALE", event_type: "PAYMENT.SALE.COMPLETED",
    resource: { billing_agreement_id: "I-SUB-Y1", amount: { total: "99.00" } } })!;
  assert.equal("period_end" in parsed.data, false);
});

test("PAYMENT.SALE.REFUNDED → 降档+refunded_at 留痕（老板侧退款）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(10, { plan: "basic" });
  db.subs.set("I-SUB-RF1", {
    user_id: 10, tier: "basic", billing_cycle: "yearly", provider_sub_id: "I-SUB-RF1", status: "active",
    auto_renew: 1, period_end: new Date(Date.now() + 300 * 86400_000).toISOString(),
    canceled_at: null, refunded_at: null, last_charged_at: new Date().toISOString(), price_paid: 49,
  });
  db.subByUser.set(10, "I-SUB-RF1");
  stubFetch(okVerify);
  const payload = {
    id: "WH-RFD-001", event_type: "PAYMENT.SALE.REFUNDED",
    resource: { id: "SALE-2", billing_agreement_id: "I-SUB-RF1", custom_id: "10", amount: { total: "46.80", currency: "USD" } },
  };
  assert.equal((await handlePayPalWebhook(webhookRequest(payload), env)).status, 200);
  const sub = db.subs.get("I-SUB-RF1")!;
  assert.equal(sub.status, "canceled");
  assert.ok(sub.refunded_at);
  const ent = await getEntitlements(env, 10);
  assert.equal(ent.access_mode, "readonly");
});

test("未知事件类型/坏载荷 → 400；未知 sub 的 RENEWED → 留痕不动作 200", async () => {
  stubFetch(okVerify);
  const env = makeEnv(new FakeDB());
  const bad = await handlePayPalWebhook(webhookRequest({ id: "WH-BAD-000001", event_type: "RANDOM.EVENT", resource: { id: "I-1" } }), env);
  assert.equal(bad.status, 400);
  const noId = await handlePayPalWebhook(webhookRequest({ event_type: "BILLING.SUBSCRIPTION.ACTIVATED", resource: {} }), env);
  assert.equal(noId.status, 400);
  const unknown = await handlePayPalWebhook(webhookRequest({
    id: "WH-SALE-UNK01", event_type: "PAYMENT.SALE.COMPLETED",
    resource: { billing_agreement_id: "I-UNKNOWN", amount: { total: "4.90" } },
  }), env);
  assert.equal(unknown.status, 200, "未知订阅留痕不动作（防重试风暴）");
});

test("parsePayPalWebhook：plan_id 映射 tier/cycle；custom_id 非数字=拒绝", async () => {
  const env = makeEnv(new FakeDB());
  const ev = parsePayPalWebhook(env, activatedBody("WH-P-0000001", "I-P1", "P-PY", 5));
  assert.equal(ev?.data.tier, "pro");
  assert.equal(ev?.data.billing_cycle, "yearly");
  const badUser = parsePayPalWebhook(env, {
    id: "WH-P-0000002", event_type: "BILLING.SUBSCRIPTION.CANCELLED",
    resource: { id: "I-P2", custom_id: "not-a-number" },
  });
  assert.equal(badUser?.data.user_id, null, "custom_id 坏值容忍为 null（降档走 sub 反查）");
});

// ---------- 4. 退款 quote（老板 2026-11-04 终裁费率） ----------

test("refundFeeConfig：env 3.49/0.49 生效；缺省回落同值默认；坏值回落", async () => {
  const env = makeEnv(new FakeDB());
  const fee = refundFeeConfig(env);
  assert.equal(fee.rate_percent, 3.49);
  assert.equal(fee.fixed, 0.49);
  const unset = refundFeeConfig(makeEnv(new FakeDB(), { REFUND_FEE_PERCENT: undefined, REFUND_FEE_FIXED: undefined }));
  assert.equal(unset.rate_percent, 3.49);
  assert.equal(unset.fixed, 0.49);
  const garbage = refundFeeConfig(makeEnv(new FakeDB(), { REFUND_FEE_PERCENT: "abc", REFUND_FEE_FIXED: "-1" }));
  assert.equal(garbage.rate_percent, 3.49);
  assert.equal(garbage.fixed, 0.49);
});

test("refundQuote 终值逐字核：$49→扣 $2.20 退 $46.80；$99→扣 $3.95 退 $95.05（老板终裁）", async () => {
  const fee = { rate_percent: 3.49, fixed: 0.49 };
  const now = new Date("2026-11-04T12:00:00Z");
  const basicYear = refundQuote(
    { last_charged_at: "2026-11-03T12:00:00Z", price_paid: 49, tier: "basic", billing_cycle: "yearly" }, now, fee);
  assert.equal(basicYear.eligible, true);
  assert.equal(basicYear.days_used, 2); // 购买当日计入
  assert.equal(basicYear.fee?.amount, 2.2);
  assert.equal(basicYear.refund_net, 46.8);
  const proYear = refundQuote(
    { last_charged_at: "2026-11-04T11:00:00Z", price_paid: 99, tier: "pro", billing_cycle: "yearly" }, now, fee);
  assert.equal(proYear.fee?.amount, 3.95);
  assert.equal(proYear.refund_net, 95.05);
  // 第 8 个完整日=窗口关闭
  const late = refundQuote(
    { last_charged_at: "2026-10-27T12:00:00Z", price_paid: 49, tier: "basic", billing_cycle: "yearly" }, now, fee);
  assert.equal(late.eligible, false);
});

test("refundQuote 空数据（未扣款）→ empty 形状", async () => {
  const q = refundQuote({ last_charged_at: null, price_paid: null, tier: "basic", billing_cycle: "yearly" }, new Date(), { rate_percent: 3.49, fixed: 0.49 });
  assert.equal(q.eligible, false);
  assert.equal(q.fee, null);
  assert.equal(q.refund_net, null);
});

// ---------- 5. 用户侧 cancel（真 PayPal 模式） ----------

function seedActiveSub(db: FakeDB, userId = 11, subId = "I-CXL-1") {
  db.users.set(userId, { plan: "basic" });
  db.subs.set(subId, {
    user_id: userId, tier: "basic", billing_cycle: "monthly", provider_sub_id: subId, status: "active",
    auto_renew: 1, period_end: new Date(Date.now() + 20 * 86400_000).toISOString(),
    canceled_at: null, refunded_at: null, last_charged_at: new Date().toISOString(), price_paid: 4.9,
  });
  db.subByUser.set(userId, subId);
}

function cancelRequest() {
  return new Request("https://app.test/api/billing/cancel", {
    method: "POST", headers: { origin: "https://app.test" },
  });
}

test("R19.2 cancel 真模式：先 GET 订阅详情取周期末真值 → 调 cancel API → 本地落 canceled、已付当期内保留权益", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db);
  const truth = new Date(Date.now() + 20 * 86400_000).toISOString();
  stubFetch((url) => {
    if (url.endsWith("/v1/oauth2/token")) return { status: 200, body: { access_token: "tok" } };
    if (url.endsWith("/v1/billing/subscriptions/I-CXL-1")) return { status: 200, body: { id: "I-CXL-1", status: "ACTIVE", billing_info: { next_billing_time: truth, last_payment_time: "2026-11-06T00:00:00Z" } } };
    if (url.endsWith("/v1/billing/subscriptions/I-CXL-1/cancel")) return { status: 200, body: {} }; // 打桩 Response 不能带 204+body；204 分支由 !ok&&!==204 条件覆盖
    return { status: 404, body: {} };
  });
  const r = await handleCancel(cancelRequest(), env, 11);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.status, "canceled");
  assert.ok(body.canceled_at);
  assert.equal(body.period_end, truth, "响应带周期末真值");
  assert.ok(calls.some((c) => c.url.endsWith("/v1/billing/subscriptions/I-CXL-1/cancel")), "PayPal cancel 已调用");
  // 先读详情再取消：详情读在取消之前（取消后 PayPal 可能清空 next_billing_time）
  const detailIdx = calls.findIndex((c) => c.url.endsWith("/v1/billing/subscriptions/I-CXL-1"));
  const cancelIdx = calls.findIndex((c) => c.url.endsWith("/cancel"));
  assert.ok(detailIdx >= 0 && detailIdx < cancelIdx, `详情先于取消（detail=${detailIdx}, cancel=${cancelIdx}）`);
  const sent = JSON.parse(String(calls[cancelIdx]?.init?.body));
  assert.equal(sent.reason, "USER_REQUESTED");
  assert.equal(db.subs.get("I-CXL-1")?.period_end, truth);
  const ent = await getEntitlements(env, 11);
  assert.equal(ent.tier, "basic", "已付当期内保留 Basic（R19.2）");
  assert.equal(ent.access_mode, "full");
  assert.equal(body.tier, "basic");
  assert.equal(body.access_mode, "full");
  assert.equal(db.users.get(11)?.plan, "basic");
});

test("R19.2 cancel 真模式：订阅详情读失败不阻断取消（周期末退回订阅行 period_end）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db);
  const rowEnd = db.subs.get("I-CXL-1")!.period_end;
  stubFetch((url) => {
    if (url.endsWith("/v1/oauth2/token")) return { status: 200, body: { access_token: "tok" } };
    if (url.endsWith("/cancel")) return { status: 200, body: {} };
    return { status: 500, body: {} }; // GET 详情 500
  });
  const r = await handleCancel(cancelRequest(), env, 11);
  assert.equal(r.status, 200);
  assert.equal(db.subs.get("I-CXL-1")?.status, "canceled");
  assert.equal(db.subs.get("I-CXL-1")?.period_end, rowEnd, "详情失败 → 订阅行未来 period_end 兜底");
  assert.ok(calls.some((c) => c.url.endsWith("/cancel")), "取消仍已调用");
});

test("cancel 真模式：PayPal 取消失败 → 502，本地状态不动（防漂移）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db);
  stubFetch((url) => url.endsWith("/v1/oauth2/token")
    ? { status: 200, body: { access_token: "tok" } }
    : url.endsWith("/cancel") ? { status: 400, body: { message: "INVALID_RESOURCE_ID" } } : { status: 404, body: {} });
  const r = await handleCancel(cancelRequest(), env, 11);
  assert.equal(r.status, 502);
  assert.equal(db.subs.get("I-CXL-1")?.status, "active", "本地未降档");
});

test("cancel 幂等：已 canceled → 200 原样，不再调 PayPal", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db);
  db.subs.get("I-CXL-1")!.status = "canceled";
  db.subs.get("I-CXL-1")!.canceled_at = "2026-11-01T00:00:00Z";
  stubFetch(() => ({ status: 500, body: {} })); // 任何上游调用都会被断言捕获
  const r = await handleCancel(cancelRequest(), env, 11);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.canceled_at, "2026-11-01T00:00:00Z");
  assert.equal(calls.length, 0, "幂等路径零上游调用");
});

test("cancel 负路径：非 POST 405 / 无同源头 403 / 无订阅 409", async () => {
  const env = makeEnv(new FakeDB());
  assert.equal((await handleCancel(new Request("https://app.test/api/billing/cancel", { method: "GET" }), env, 11)).status, 405);
  assert.equal((await handleCancel(new Request("https://app.test/api/billing/cancel", { method: "POST" }), env, 11)).status, 403);
  const reqNoSub = new Request("https://app.test/api/billing/cancel", { method: "POST", headers: { origin: "https://app.test" } });
  assert.equal((await handleCancel(reqNoSub, env, 11)).status, 409);
});

// ---------- 6. applyBillingEvent 直连（dev 注入器同型） ----------

test("applyBillingEvent：dev 注入口径 CANCELLED 无 custom_id → sub 反查订阅行落 canceled（不抛、保留期不动 users.plan）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 12, "I-DEV-1");
  const { duplicate } = await applyBillingEvent(env, {
    id: "dev-cxl-00000001", type: "CANCELLED", created_at: new Date().toISOString(),
    data: { sub_id: "I-DEV-1", user_id: null },
  });
  assert.equal(duplicate, false);
  assert.equal(db.users.get(12)?.plan, "basic", "R19.2：已付当期内保留权益，不改缓存");
  assert.equal(db.subs.get("I-DEV-1")?.status, "canceled");
  // 未知订阅：事件留痕、不抛、不重试
  const r2 = await applyBillingEvent(env, {
    id: "dev-cxl-00000002", type: "CANCELLED", created_at: new Date().toISOString(),
    data: { sub_id: "I-NOPE", user_id: null },
  });
  assert.equal(r2.duplicate, false);
  assert.equal(db.webhookIds.has("dev-cxl-00000002"), true);
});

// ---------- 7. P1-2（R17.5）applyBillingEvent 原子性：D1 batch 单事务 ----------

test("P1-2 事务回滚：ACTIVATED 第二条语句失败 → 抛错且 webhook_events/subscriptions/users 零残留（可重放）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  db.users.set(7, { plan: "free" });
  const ev: BillingEvent = {
    id: "WH-TX-0001", type: "ACTIVATED", created_at: new Date().toISOString(),
    data: { sub_id: "I-TX-1", user_id: 7, tier: "pro", billing_cycle: "yearly", period_end: new Date(Date.now() + 365 * 86400_000).toISOString() },
  };
  db.failOn = /UPDATE users SET plan = \?, updated_at/; // 标记 INSERT 与订阅 UPSERT 成功后，第三句失败
  await assert.rejects(applyBillingEvent(env, ev), /injected failure/);
  assert.equal(db.webhookIds.has("WH-TX-0001"), false, "幂等标记随事务回滚（修复前：标记已落，重试被当 duplicate 吞掉）");
  assert.equal(db.subs.has("I-TX-1"), false, "订阅行随事务回滚");
  assert.equal(db.users.get(7)?.plan, "free", "users.plan 不变");
  // 重放（provider 重试）：成功落地
  db.failOn = null;
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: false });
  assert.equal(db.webhookIds.has("WH-TX-0001"), true);
  assert.equal(db.subs.get("I-TX-1")?.tier, "pro");
  assert.equal(db.users.get(7)?.plan, "pro");
  // 再重放：duplicate:true，不重放业务写
  db.subs.get("I-TX-1")!.tier = "basic"; // 探针：若业务被重放会被覆盖回 pro
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: true });
  assert.equal(db.subs.get("I-TX-1")?.tier, "basic", "重复投递不触碰业务行");
});

test("P1-2 事务回滚：RENEWED 的 price_paid 更新失败 → period_end/last_charged_at 一并回滚；真失败不被误判 duplicate", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 13, "I-TX-2");
  const before = { ...db.subs.get("I-TX-2")! };
  db.failOn = /UPDATE subscriptions SET price_paid = \?/;
  await assert.rejects(applyBillingEvent(env, {
    id: "WH-TX-0002", type: "RENEWED", created_at: new Date().toISOString(),
    data: { sub_id: "I-TX-2", user_id: 13, amount: 4.9 },
  }), /injected failure/);
  assert.equal(db.webhookIds.has("WH-TX-0002"), false, "真失败：标记未落，不是 duplicate");
  assert.deepEqual({ ...db.subs.get("I-TX-2")! }, before, "三条顺序 UPDATE 全部回滚");
});

test("P1-2 留痕不动作路径仍写幂等标记：ACTIVATED 缺 tier → 仅落 webhook_events；重复投递 duplicate", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  const ev: BillingEvent = { id: "WH-TX-0003", type: "ACTIVATED", created_at: new Date().toISOString(),
    data: { sub_id: "I-UNKNOWN-1", user_id: null } };
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: false });
  assert.equal(db.webhookIds.has("WH-TX-0003"), true);
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: true });
});

// ---------- 8. R17.9 用户不在库：事件留痕不动作、200、不触发 provider 无限重试 ----------

test("R17.9 ACTIVATED + user_id 不在库 → 不抛异常；仅落 webhook_events；subscriptions/users 零写入；重发 duplicate", async () => {
  // staging 沙箱实测（2026-11-25）：下单后删号再付款 → INSERT subscriptions 撞外键 → 500 → Waffo 重试 4 次
  const db = new FakeDB();
  const env = makeEnv(db);
  const ev: BillingEvent = { id: "WH-FK-0001", type: "ACTIVATED", created_at: new Date().toISOString(),
    data: { sub_id: "I-FK-1", user_id: 999999, tier: "basic", billing_cycle: "monthly", period_end: "2026-12-25T23:59:59.999Z" } };
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: false }, "修复前：外键异常向上抛 → 500");
  assert.equal(db.webhookIds.has("WH-FK-0001"), true, "事件留痕");
  assert.equal(db.subs.has("I-FK-1"), false, "订阅行未写");
  assert.equal(db.users.size, 0, "users 零写入");
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: true }, "同一事件重发按幂等去重，不二次尝试写库");
});

test("R17.9 ACTIVATED：事件 user_id 非空但不在库 → 即使 sub_id 有既有订阅行也不自动接管（留痕不动作，人工核）", async () => {
  // 回落链只在 user_id 缺失时按 sub_id 反查；user_id 非空却指向不存在的人=identity 失真/错位，
  // 自动信任订阅行会把别人的付费挂到错账号上——保守不动，webhook_events 留痕供人工比对 provider 订单
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 21, "I-FK-2");
  db.subs.get("I-FK-2")!.status = "canceled";
  const ev: BillingEvent = { id: "WH-FK-0002", type: "ACTIVATED", created_at: new Date().toISOString(),
    data: { sub_id: "I-FK-2", user_id: 999999, tier: "pro", billing_cycle: "yearly", period_end: "2027-11-25T23:59:59.999Z" } };
  assert.deepEqual(await applyBillingEvent(env, ev), { duplicate: false });
  assert.equal(db.webhookIds.has("WH-FK-0002"), true, "事件留痕");
  assert.equal(db.subs.get("I-FK-2")?.status, "canceled", "既有订阅行不被改写");
  assert.equal(db.subs.get("I-FK-2")?.tier, "basic");
  assert.equal(db.users.get(21)?.plan, "basic", "老用户 plan 不动");
});

test("R17.9 自查：RENEWED/CANCELLED/REFUNDED 带「不在库」的 user_id → 不抛异常（UPDATE 命中 0 行不写 users）", async () => {
  const db = new FakeDB();
  const env = makeEnv(db);
  seedActiveSub(db, 31, "I-FK-3");
  for (const [id, type] of [["WH-FK-R", "RENEWED"], ["WH-FK-C", "CANCELLED"], ["WH-FK-F", "REFUNDED"]] as const) {
    await assert.doesNotReject(applyBillingEvent(env, {
      id, type, created_at: new Date().toISOString(),
      data: { sub_id: "I-FK-3", user_id: 999999 },
    }), `${type} 分支不得因 user_id 不在库抛错`);
  }
  assert.equal(db.users.has(999999), false, "幽灵 user_id 不得被写入 users");
});
