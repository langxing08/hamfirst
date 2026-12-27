/**
 * R15.1 单测 — Waffo Pancake 卡支付集成（node:test，tsx/tsc --test 跑；沿用 paypal.test.ts FakeDB 风格）
 * 覆盖：
 *   - 事件→BillingEvent 映射表（表驱动：映射/IGNORE/未知 400 口径）
 *   - tier/cycle 解析优先级（orderMetadata > productName > billingPeriod）与缺档位留痕不动作
 *   - period_end 规范化（日期-only 取当日末；缺省按周期顺延；RENEWED 缺省交由落库层）
 *   - user_id 解析（merchantProvidedBuyerIdentity > orderMetadata）
 *   - webhook handler：缺凭据 501 / 无签名头 403 / 坏签名 403（真签名路径=staging 沙箱 E2E，SDK 内嵌公钥无法本地伪造）
 *   - checkout provider=waffo：真模式（SDK 打桩→checkout_url#token）/ 产品 vars 缺 501 / 缺凭据 dev=mock / staging 501
 *   - cancel provider=waffo：远端取消成功→本地落 canceled（R19.2：已付当期内保留权益，到期由 entitlements 兜底降档）；远端失败 502 本地不动
 *   - applyBillingEvent provider 列写入 + 幂等
 *   - pay test 模式（waffo-test-wiring）：status keysBound/test_mode/四档 test SKU product_id（4.9/49/9.9/99）；
 *     checkout 302 沙箱收银台（successUrl 恒 https://hamfirst.com，X-Payment-Mode: test，禁 preview.dev）；
 *     无效 plan 400 非 302；PAYMENT_TEST_* 未绑=keysBound:false、live 口径不变
 * 纪律：不触真实 Waffo——globalThis.fetch 打桩；D1 为内存 Fake，SQL 逐句分派。
 */
import { test, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  handleWaffoWebhook,
  normalizeWaffoEvent,
  tierCycleFromProductName,
  waffoProductIdFor,
  WAFFO_TEST_PRODUCTS,
  WAFFO_TEST_STORE_ID,
} from "../src/billing/waffo-pancake";
import { handlePayCheckout, handlePayStatus } from "../src/api/pay";
import { applyBillingEvent } from "../src/billing/paypal";
import { handleCheckout } from "../src/billing/checkout";
import { billingProviderReady } from "../src/billing/ready";
import { handleCancel } from "../src/billing/cancel";
import { getEntitlements } from "../src/billing/entitlements";
import type { Env } from "../src/common";
import type { BillingEvent } from "../src/billing/paypal";

// ---------- 内存 FakeD1（覆盖被测路径的全部 SQL） ----------

interface SubRow {
  user_id: number; tier: string; billing_cycle: string; provider_sub_id: string;
  status: string; auto_renew: number; period_end: string;
  canceled_at: string | null; refunded_at: string | null; last_charged_at: string | null; price_paid: number | null;
  provider?: string;
}

class FakeDB {
  webhookIds = new Set<string>();
  users = new Map<number, { plan: string; email: string }>();
  subs = new Map<string, SubRow>();
  subByUser = new Map<number, string>();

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

  /** D1 batch 语义（R17.5 P1-2）：单事务——顺序执行，任一语句抛错整体回滚到快照 */
  async batch(stmts: { run: () => Promise<unknown> }[]): Promise<unknown[]> {
    const snap = {
      webhookIds: new Set(this.webhookIds),
      users: new Map([...this.users].map(([k, v]) => [k, { ...v }])),
      subs: new Map([...this.subs].map(([k, v]) => [k, { ...v }])),
      subByUser: new Map(this.subByUser),
    };
    try {
      const out: unknown[] = [];
      for (const st of stmts) out.push(await st.run());
      return out;
    } catch (e) {
      this.webhookIds = snap.webhookIds; this.users = snap.users; this.subs = snap.subs; this.subByUser = snap.subByUser;
      throw e;
    }
  }

  private async dispatch(s: string, args: unknown[]): Promise<unknown> {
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
    if (s === "SELECT tier, billing_cycle, status, period_end, auto_renew, canceled_at, refunded_at FROM subscriptions WHERE user_id = ?") { // R19.2 getEntitlements
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    if (s === "SELECT email FROM users WHERE id = ?") {
      const u = this.users.get(args[0] as number);
      return u ? { email: u.email } : null;
    }
    if (s === "SELECT id FROM users WHERE email = ?") {
      for (const [id, u] of this.users) if (u.email === args[0]) return { id };
      return null;
    }
    if (s === "SELECT id FROM users WHERE id = ?") { // R17.9 用户存在性守卫
      return this.users.has(args[0] as number) ? { id: args[0] } : null;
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
      const u = this.users.get(args[0] as number);
      this.users.set(args[0] as number, { plan: "free", email: u?.email ?? "" });
      return { success: true };
    }
    if (s.startsWith("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ? AND plan <> ?")) { // [plan, userId, plan]（R19.2 缓存自愈；镜像 plan <> 条件）
      const u = this.users.get(args[1] as number);
      if (u && u.plan !== (args[0] as string)) this.users.set(args[1] as number, { plan: args[0] as string, email: u.email });
      return { success: true };
    }
    if (s.startsWith("UPDATE users SET plan = ?, updated_at")) { // [plan, userId]
      const u = this.users.get(args[1] as number);
      this.users.set(args[1] as number, { plan: args[0] as string, email: u?.email ?? "" });
      return { success: true };
    }
    if (s === "SELECT provider_sub_id, status, period_end, canceled_at, provider FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    if (s === "SELECT period_end, canceled_at FROM subscriptions WHERE user_id = ?") {
      const subId = this.subByUser.get(args[0] as number);
      return subId ? this.subs.get(subId) ?? null : null;
    }
    throw new Error(`FakeDB: unhandled SQL: ${s}`);
  }
}

// ---------- env / fetch 打桩 ----------

const PROD_BM = "PROD_" + "b".repeat(21) + "1"; // PROD_ + 22 位（SDK 校验格式）
const PROD_BY = "PROD_" + "b".repeat(21) + "2";
const PROD_PM = "PROD_" + "b".repeat(21) + "3";
const PROD_PY = "PROD_" + "b".repeat(21) + "4";
const STORE_ID = "STO_3FqprCiCm5qMGZGdSGYqEe";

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
    REFUND_FEE_PERCENT: "3.49",
    REFUND_FEE_FIXED: "0.49",
    ...over,
  } as Env;
}

function waffoEnv(db: FakeDB, over: Partial<Env> = {}): Env {
  return makeEnv(db, {
    WAFFO_MERCHANT_ID: "MER_testtesttesttesttestte",
    WAFFO_PRIVATE_KEY: VALID_PEM,
    WAFFO_STORE_ID: STORE_ID,
    WAFFO_PROD_BASIC_MONTHLY: PROD_BM,
    WAFFO_PROD_BASIC_YEARLY: PROD_BY,
    WAFFO_PROD_PRO_MONTHLY: PROD_PM,
    WAFFO_PROD_PRO_YEARLY: PROD_PY,
    ...over,
  });
}

/** 运行时生成合法 RSA PEM（SDK 构造即校验私钥；请求走打桩 fetch，签名不被上游验证） */
async function genPem(): Promise<string> {
  const kp = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign"],
  );
  const pkcs8 = await crypto.subtle.exportKey("pkcs8", kp.privateKey);
  let b64 = "";
  for (const b of new Uint8Array(pkcs8)) b64 += String.fromCharCode(b);
  b64 = btoa(b64);
  return `-----BEGIN PRIVATE KEY-----\n${b64.replace(/(.{64})/g, "$1\n")}\n-----END PRIVATE KEY-----`;
}
let VALID_PEM = ""; // before() 钩子里生成（tsconfig.test=CJS，不允许顶层 await）
before(async () => { VALID_PEM = await genPem(); });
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

// ---------- 事件构造 ----------

function waffoEvent(over: Partial<{
  id: string; eventType: string; timestamp: string; data: Record<string, unknown>;
}> = {}) {
  return {
    id: over.id ?? "aaaaaaaa-bbbb-cccc-dddd-eeeeffff0000",
    timestamp: over.timestamp ?? "2026-11-17T00:00:00.000Z",
    eventType: over.eventType ?? "subscription.activated",
    eventId: "PAY_test",
    storeId: STORE_ID,
    storeName: "HamFirst",
    mode: "test",
    data: {
      orderId: "ORD_testtesttesttesttestte",
      buyerEmail: "buyer@example.com",
      currency: "USD",
      amount: "4.9",
      taxAmount: "0",
      productName: "HamFirst Basic Monthly",
      merchantProvidedBuyerIdentity: "7",
      orderMetadata: { user_id: "7", tier: "basic", billing_cycle: "monthly" },
      ...over.data,
    },
  };
}

// ---------- 1. 事件→BillingEvent 映射表（表驱动） ----------

test("事件映射表：14 类平台事件全部有归属（动作/IGNORE/未知 400）", async (t) => {
  const cases: Array<{ et: string; want: string | "IGNORE" }> = [
    { et: "subscription.activated", want: "ACTIVATED" },
    { et: "subscription.renewed", want: "RENEWED" },
    { et: "subscription.recovered", want: "RENEWED" },
    { et: "subscription.canceling", want: "CANCELLED" },
    { et: "subscription.canceled", want: "CANCELLED" },
    { et: "subscription.past_due", want: "SUSPENDED" },
    { et: "subscription.uncanceled", want: "UNCANCELED" },
    { et: "subscription.plan_changed", want: "ACTIVATED" },
    { et: "refund.succeeded", want: "REFUNDED" },
    { et: "subscription.payment_succeeded", want: "IGNORE" },
    { et: "subscription.plan_change_scheduled", want: "IGNORE" },
    { et: "subscription.plan_change_failed", want: "IGNORE" },
    { et: "refund.failed", want: "IGNORE" },
    { et: "order.completed", want: "IGNORE" },
  ];
  for (const c of cases) {
    await t.test(`${c.et} → ${c.want}`, () => {
      const { apply, known } = normalizeWaffoEvent(waffoEvent({ eventType: c.et }));
      assert.equal(known, true);
      if (c.want === "IGNORE") assert.equal(apply, null);
      else assert.equal(apply?.type, c.want);
    });
  }
  await t.test("未知事件类型 → known=false（400 口径）", () => {
    const { apply, known } = normalizeWaffoEvent(waffoEvent({ eventType: "mystery.event" }));
    assert.equal(known, false);
    assert.equal(apply, null);
  });
  await t.test("缺 orderId → known=false", () => {
    const { known } = normalizeWaffoEvent(waffoEvent({ data: { orderId: "" } }));
    assert.equal(known, false);
  });
});

test("normalize：sub_id=orderId、id=复合幂等键、provider=waffo、金额取 chargedAmount", () => {
  const { apply } = normalizeWaffoEvent(waffoEvent({
    eventType: "subscription.renewed",
    data: { chargedAmount: "4.9" },
  }));
  assert.equal(apply?.provider, "waffo");
  assert.equal(apply?.data.sub_id, "ORD_testtesttesttesttestte");
  assert.equal(apply?.id, "waffo:aaaaaaaa-bbbb-cccc-dddd-eeeeffff0000:subscription.renewed:2026-11-17T00:00:00.000Z");
  assert.equal(apply?.created_at, "2026-11-17T00:00:00.000Z");
  assert.equal(apply?.data.amount, 4.9);
});

test("幂等键：订单族事件 id=orderId（activated/canceling/renewed 同 id 不同类型/时间）互不撞键；重试同负载同键", () => {
  // E2E 2026-11-17 实抓：Waffo 订单族事件 id=orderId，activated 与 canceling 同 id
  const act = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.activated" }));
  const can = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.canceling" }));
  assert.notEqual(act.apply!.id, can.apply!.id);
  // 不同周期 renewed（timestamp 不同）不撞键——防续费事件被当重复丢弃
  const r1 = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.renewed", timestamp: "2026-12-17T00:00:00.000Z" }));
  const r2 = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.renewed", timestamp: "2027-01-17T00:00:00.000Z" }));
  assert.notEqual(r1.apply!.id, r2.apply!.id);
  // 同负载重试（逐字相同）= 同键去重
  const retry = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.activated" }));
  assert.equal(act.apply!.id, retry.apply!.id);
  // 无 timestamp 兜底仍可用（eventType 区分；fixture 会回填默认值，故此处裸构）
  const { apply: noTsApply } = normalizeWaffoEvent({ ...waffoEvent({ eventType: "subscription.activated" }), timestamp: undefined });
  assert.equal(noTsApply!.id, `waffo:aaaaaaaa-bbbb-cccc-dddd-eeeeffff0000:subscription.activated:`);
});

// ---------- 2. tier/cycle 解析优先级 ----------

test("tier/cycle：orderMetadata 优先，productName 兜底，billingPeriod 再兜底", () => {
  // metadata 与产品名矛盾时以 metadata（checkout 真源）为准
  const a = normalizeWaffoEvent(waffoEvent({
    data: { orderMetadata: { user_id: "7", tier: "pro", billing_cycle: "yearly" }, productName: "HamFirst Basic Monthly" },
  }));
  assert.equal(a.apply?.data.tier, "pro");
  assert.equal(a.apply?.data.billing_cycle, "yearly");

  // 无 metadata → 产品命名
  const b = normalizeWaffoEvent(waffoEvent({ data: { orderMetadata: undefined, productName: "HamFirst Pro Yearly" } }));
  assert.equal(b.apply?.data.tier, "pro");
  assert.equal(b.apply?.data.billing_cycle, "yearly");

  // 无 metadata 无可解析产品名 → billingPeriod 字段兜底（tier 仍无源=留痕不动作）
  const c = normalizeWaffoEvent(waffoEvent({
    data: { orderMetadata: undefined, productName: "自定义档位", billingPeriod: "monthly" },
  }));
  assert.equal(c.apply, null);
  assert.equal(c.known, true);

  // productName+billingPeriod 组合可成档
  const d = normalizeWaffoEvent(waffoEvent({
    data: { orderMetadata: undefined, productName: "HamFirst Pro", billingPeriod: "yearly" },
  }));
  assert.equal(d.apply?.data.tier, "pro");
  assert.equal(d.apply?.data.billing_cycle, "yearly");
});

test("tierCycleFromProductName：basic/pro 与 monthly/yearly 词解析；pro 前缀词不误判", () => {
  assert.deepEqual(tierCycleFromProductName("HamFirst Basic Monthly"), { tier: "basic", cycle: "monthly" });
  assert.deepEqual(tierCycleFromProductName("HamFirst Basic Yearly"), { tier: "basic", cycle: "yearly" });
  assert.deepEqual(tierCycleFromProductName("HamFirst Pro Monthly"), { tier: "pro", cycle: "monthly" });
  assert.deepEqual(tierCycleFromProductName("HamFirst Pro Yearly"), { tier: "pro", cycle: "yearly" });
  assert.deepEqual(tierCycleFromProductName("Pro Annual"), { tier: "pro", cycle: "yearly" });
  assert.equal(tierCycleFromProductName("Something Else"), null);
});

// ---------- 3. period_end 规范化 ----------

test("period_end：日期-only 取当日末（防到期日当天提前掉档）；缺省按周期顺延", () => {
  const a = normalizeWaffoEvent(waffoEvent({ data: { currentPeriodEnd: "2026-12-17" } }));
  assert.equal(a.apply?.data.period_end, "2026-12-17T23:59:59.999Z");

  const b = normalizeWaffoEvent(waffoEvent({ data: { currentPeriodEnd: "2026-12-17T10:30:00Z" } }));
  assert.equal(b.apply?.data.period_end, "2026-12-17T10:30:00.000Z");

  const before = Date.now();
  const monthly = normalizeWaffoEvent(waffoEvent({ data: {} }));
  const ms = new Date(monthly.apply!.data.period_end!).getTime() - before;
  assert.ok(Math.abs(ms - 30 * 86400_000) < 5000, `monthly ~30d，实得 ${ms}ms`);

  const yearly = normalizeWaffoEvent(waffoEvent({
    data: { orderMetadata: { user_id: "7", tier: "pro", billing_cycle: "yearly" }, productName: "HamFirst Pro Yearly" },
  }));
  const msY = new Date(yearly.apply!.data.period_end!).getTime() - before;
  assert.ok(Math.abs(msY - 365 * 86400_000) < 5000, `yearly ~365d，实得 ${msY}ms`);

  // RENEWED：无 currentPeriodEnd 时不自带周期（落库层按订阅行周期顺延）
  const renewed = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.renewed", data: {} }));
  assert.equal(renewed.apply?.data.period_end, undefined);
});

// ---------- 4. user_id 解析 ----------

test("user_id：merchantProvidedBuyerIdentity 优先，orderMetadata 兜底", () => {
  const a = normalizeWaffoEvent(waffoEvent({ data: { merchantProvidedBuyerIdentity: "42", orderMetadata: { user_id: "7" } } }));
  assert.equal(a.apply?.data.user_id, 42);
  const b = normalizeWaffoEvent(waffoEvent({ data: { merchantProvidedBuyerIdentity: undefined, orderMetadata: { user_id: "7", tier: "basic", billing_cycle: "monthly" } } }));
  assert.equal(b.apply?.data.user_id, 7);
  const c = normalizeWaffoEvent(waffoEvent({ data: { merchantProvidedBuyerIdentity: "not-digits", orderMetadata: undefined, productName: "HamFirst Basic Monthly" } }));
  assert.equal(c.apply?.data.user_id, null);
});

// ---------- 5. webhook handler：降级与拒签 ----------

/** 回归：2026-11-17 staging E2E 实抓的真实 subscription.activated payload 形状
 *  （id=ORD_ 前缀含下划线；金额字段只有 amount/total，无 chargedAmount/listPrice）——此前 id 正则漏下划线导致整事件 400 拒收进 DLQ */
test("normalize 回归：真实 payload 形状（ORD_ 下划线 id + amount/total 金额）不拒收", () => {
  const real = {
    id: "ORD_4fphwauHz5sVXwq8SXllUG",
    eventId: "ORD_4fphwauHz5sVXwq8SXllUG",
    eventType: "subscription.activated",
    timestamp: "2026-11-17T13:30:53.328Z",
    storeId: "STO_test",
    mode: "test",
    data: {
      total: "4.90",
      amount: "4.90",
      orderId: "ORD_4fphwauHz5sVXwq8SXllUG",
      currency: "USD",
      subtotal: "4.90",
      planPrice: { total: "4.90", taxAmount: "0.00" },
      taxAmount: "0.00",
      buyerEmail: "waffo-e2e@hamfirst.dev",
      orderStatus: "active",
      productName: "HamFirst Basic Monthly",
      periodNumber: 1,
      billingPeriod: "monthly",
      orderMetadata: { tier: "basic", user_id: "65", billing_cycle: "monthly" },
      currentPeriodEnd: "2026-12-17",
      currentPeriodStart: "2026-11-17",
      orderMerchantExternalId: "hf-65-basic-monthly-1794922202627",
      merchantProvidedBuyerIdentity: "65",
    },
  };
  const { apply, known } = normalizeWaffoEvent(real);
  assert.equal(known, true);
  assert.equal(apply?.type, "ACTIVATED");
  assert.equal(apply?.id, "waffo:ORD_4fphwauHz5sVXwq8SXllUG:subscription.activated:2026-11-17T13:30:53.328Z");
  assert.equal(apply?.data.sub_id, "ORD_4fphwauHz5sVXwq8SXllUG");
  assert.equal(apply?.data.user_id, 65);
  assert.equal(apply?.data.tier, "basic");
  assert.equal(apply?.data.billing_cycle, "monthly");
  assert.equal(apply?.data.period_end, "2026-12-17T23:59:59.999Z");
  assert.equal(apply?.data.amount, 4.9);
});

function webhookRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("https://app.test/api/webhooks/waffo", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function readErrCode(r: Response): Promise<string> {
  const body = JSON.parse(await r.text()) as { error: { code: string } };
  return body.error.code;
}

test("webhook：缺凭据 → 501 NOT_READY", async () => {
  const r = await handleWaffoWebhook(webhookRequest(waffoEvent()), makeEnv(new FakeDB(), { ENV_NAME: "staging" }));
  assert.equal(r.status, 501);
  assert.equal(await readErrCode(r), "NOT_READY");
});

test("webhook：无签名头 → 403 SIGNATURE_INVALID", async () => {
  const r = await handleWaffoWebhook(webhookRequest(waffoEvent()), waffoEnv(new FakeDB()));
  assert.equal(r.status, 403);
  assert.equal(await readErrCode(r), "SIGNATURE_INVALID");
});

test("webhook：坏签名 → 403 SIGNATURE_INVALID（原始体不重序列化）", async () => {
  const r = await handleWaffoWebhook(
    webhookRequest(JSON.stringify(waffoEvent()), { "x-waffo-signature": "t=1731800000,v1=AAAAbadbase64sig==" }),
    waffoEnv(new FakeDB()),
  );
  assert.equal(r.status, 403);
});

test("webhook：GET → 405", async () => {
  const r = await handleWaffoWebhook(new Request("https://app.test/api/webhooks/waffo"), waffoEnv(new FakeDB()));
  assert.equal(r.status, 405);
});

// ---------- 6. checkout provider=waffo ----------

function checkoutRequest(body: Record<string, unknown>): Request {
  return new Request("https://app.test/api/billing/checkout", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://app.test" },
    body: JSON.stringify(body),
  });
}

test("P0-2（R17.5）checkout 门控 provider=waffo：已有订阅（含 PayPal 通道的）再点卡支付 → 409 ALREADY_SUBSCRIBED，Waffo 上游零调用", async () => {
  // 场景 1：Waffo 订阅 active → 再开 Waffo checkout
  const db = new FakeDB();
  db.users.set(7, { plan: "basic", email: "buyer@example.com" });
  db.subs.set("ORD_oldoldoldoldoldoldold", {
    user_id: 7, tier: "basic", billing_cycle: "monthly", provider_sub_id: "ORD_oldoldoldoldoldoldold", status: "active",
    auto_renew: 1, period_end: new Date(Date.now() + 20 * 86400_000).toISOString(), canceled_at: null, refunded_at: null,
    last_charged_at: null, price_paid: null, provider: "waffo",
  });
  db.subByUser.set(7, "ORD_oldoldoldoldoldoldold");
  stubFetch(() => ({ status: 200, body: {} }));
  const r = await handleCheckout(checkoutRequest({ tier: "pro", billing_cycle: "yearly", provider: "waffo" }), waffoEnv(db), 7);
  const body = await readJson(r);
  assert.equal(r.status, 409);
  assert.equal((body.error as { code: string }).code, "ALREADY_SUBSCRIBED");
  assert.equal(calls.length, 0, "不发 checkout.authenticated.create");
  // 场景 2（跨通道）：用户在 PayPal 订阅中（provider=paypal），改点 Waffo 卡支付 → 同拦
  db.subs.get("ORD_oldoldoldoldoldoldold")!.provider = "paypal";
  assert.equal((await handleCheckout(checkoutRequest({ tier: "pro", billing_cycle: "yearly", provider: "waffo" }), waffoEnv(db), 7)).status, 409);
  assert.equal(calls.length, 0);
});

test("checkout waffo 真模式：authenticated checkout → checkout_url（#token 附带）+ session_id", async () => {
  const db = new FakeDB();
  db.users.set(7, { plan: "free", email: "buyer@example.com" });
  stubFetch((url) => {
    if (url.endsWith("/v1/actions/auth/issue-session-token")) {
      return { status: 200, body: { data: { token: "jwt-tok", expiresAt: "2026-11-17T01:00:00Z" } } };
    }
    if (url.endsWith("/v1/actions/checkout/create-session")) {
      return { status: 200, body: { data: { sessionId: "cs_123", checkoutUrl: "https://pay.waffo.ai/c/abc", expiresAt: "2026-11-18T00:00:00Z" } } };
    }
    return { status: 404, body: {} };
  });
  const r = await handleCheckout(checkoutRequest({ tier: "basic", billing_cycle: "monthly", provider: "waffo" }), waffoEnv(db), 7);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.mock, false);
  assert.equal(body.checkout_url, "https://pay.waffo.ai/c/abc#token=jwt-tok");
  assert.equal(body.session_id, "cs_123");
  // create-session 载荷：productId 映射 + buyerEmail 预填 + successUrl=/account/
  const create = calls.find((c) => c.url.endsWith("/v1/actions/checkout/create-session"));
  assert.ok(create, "create-session called");
  const sent = JSON.parse(String(create?.init?.body));
  assert.equal(sent.productId, PROD_BM);
  assert.equal(sent.buyerEmail, "buyer@example.com");
  assert.equal(sent.successUrl, "https://app.test/account/");
  assert.equal(sent.metadata.user_id, "7");
  assert.equal(sent.metadata.tier, "basic");
  // issue-session-token：buyerIdentity=站内用户 id
  const issue = calls.find((c) => c.url.endsWith("/v1/actions/auth/issue-session-token"));
  const issued = JSON.parse(String(issue?.init?.body));
  assert.equal(issued.buyerIdentity, "7");
});

test("checkout waffo：产品 vars 未回填 → 501 NOT_READY", async () => {
  const env = waffoEnv(new FakeDB(), { WAFFO_PROD_BASIC_MONTHLY: undefined });
  const r = await handleCheckout(checkoutRequest({ tier: "basic", billing_cycle: "monthly", provider: "waffo" }), env, 7);
  assert.equal(r.status, 501);
});

test("checkout waffo：上游失败 → 502，本地不猜状态", async () => {
  stubFetch(() => ({ status: 500, body: { errors: [{ message: "boom", layer: "order" }] } }));
  const r = await handleCheckout(checkoutRequest({ tier: "basic", billing_cycle: "monthly", provider: "waffo" }), waffoEnv(new FakeDB()), 7);
  assert.equal(r.status, 502);
});

test("checkout waffo：缺凭据 dev → mock 收银台（与 PayPal 同降级口径）", async () => {
  const r = await handleCheckout(checkoutRequest({ tier: "basic", billing_cycle: "monthly", provider: "waffo" }), makeEnv(new FakeDB()), 7);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.mock, true);
  assert.ok(String(body.checkout_url).startsWith("/api/billing/mock/checkout?token="));
});

test("checkout waffo：缺凭据 staging → 501 NOT_READY", async () => {
  const r = await handleCheckout(checkoutRequest({ provider: "waffo", tier: "basic" }), makeEnv(new FakeDB(), { ENV_NAME: "staging" }), 7);
  assert.equal(r.status, 501);
});

test("checkout：provider 非法 → 400；缺省 provider=paypal（存量口径回归）", async () => {
  const r = await handleCheckout(checkoutRequest({ tier: "basic", provider: "alipay" }), makeEnv(new FakeDB()), 7);
  assert.equal(r.status, 400);
  // 缺省 paypal：无 PayPal 凭据 dev → mock（不因新增 waffo 分支改变）
  const r2 = await handleCheckout(checkoutRequest({ tier: "basic" }), makeEnv(new FakeDB()), 7);
  assert.equal((await readJson(r2)).mock, true);
});

test("R17.7 对照（waffo 真模式）：billingProviderReady ⟺ handleCheckout 不返回 501，四档 × 环境逐一", async () => {
  stubFetch((url) => {
    if (url.endsWith("/v1/actions/auth/issue-session-token")) {
      return { status: 200, body: { data: { token: "jwt-tok", expiresAt: "2026-11-17T01:00:00Z" } } };
    }
    if (url.endsWith("/v1/actions/checkout/create-session")) {
      return { status: 200, body: { data: { sessionId: "cs_123", checkoutUrl: "https://pay.waffo.ai/c/abc", expiresAt: "2026-11-18T00:00:00Z" } } };
    }
    return { status: 404, body: {} };
  });
  const products = ["WAFFO_PROD_BASIC_MONTHLY", "WAFFO_PROD_BASIC_YEARLY", "WAFFO_PROD_PRO_MONTHLY", "WAFFO_PROD_PRO_YEARLY"] as const;
  const noCreds = { WAFFO_MERCHANT_ID: undefined, WAFFO_PRIVATE_KEY: undefined };
  const matrix: { name: string; env: Env; expect: boolean }[] = [
    { name: "dev 凭据+产品齐 → 真模式可用", env: waffoEnv(new FakeDB(), { ENV_NAME: "dev" }), expect: true },
    { name: "staging 凭据+产品齐 → 可用", env: waffoEnv(new FakeDB(), { ENV_NAME: "staging" }), expect: true },
    { name: "production 凭据+产品齐 → 可用", env: waffoEnv(new FakeDB(), { ENV_NAME: "production" }), expect: true },
    ...products.map((p) => ({ name: `staging 缺 ${p}`, env: waffoEnv(new FakeDB(), { ENV_NAME: "staging", [p]: undefined }), expect: false })),
    { name: "dev 凭据在但缺产品 var（不靠 dev 兜底）", env: waffoEnv(new FakeDB(), { ENV_NAME: "dev", WAFFO_PROD_PRO_MONTHLY: undefined }), expect: false },
    { name: "staging 无凭据 → 不可用", env: waffoEnv(new FakeDB(), { ENV_NAME: "staging", ...noCreds }), expect: false },
    { name: "dev 无凭据 → mock 可用", env: waffoEnv(new FakeDB(), { ENV_NAME: "dev", ...noCreds }), expect: true },
  ];
  const combos = [["basic", "monthly"], ["basic", "yearly"], ["pro", "monthly"], ["pro", "yearly"]] as const;
  for (const { name, env, expect } of matrix) {
    assert.equal(billingProviderReady(env, "waffo"), expect, name);
    for (const [tier, billing_cycle] of combos) {
      const r = await handleCheckout(checkoutRequest({ tier, billing_cycle, provider: "waffo" }), env, 7);
      assert.equal(r.status === 501, !expect, `${name} / ${tier}/${billing_cycle}: checkout=${r.status}`);
    }
  }
});

test("waffoProductIdFor：四档映射齐", () => {
  const env = waffoEnv(new FakeDB());
  assert.equal(waffoProductIdFor(env, "basic", "monthly"), PROD_BM);
  assert.equal(waffoProductIdFor(env, "basic", "yearly"), PROD_BY);
  assert.equal(waffoProductIdFor(env, "pro", "monthly"), PROD_PM);
  assert.equal(waffoProductIdFor(env, "pro", "yearly"), PROD_PY);
});

// ---------- 7. cancel provider=waffo ----------

function cancelRequest(): Request {
  return new Request("https://app.test/api/billing/cancel", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://app.test" },
  });
}

function seedWaffoSub(db: FakeDB) {
  db.subs.set("ORD_testtesttesttesttestte", {
    user_id: 7, tier: "basic", billing_cycle: "monthly", provider_sub_id: "ORD_testtesttesttesttestte",
    status: "active", auto_renew: 1, period_end: "2026-12-17T00:00:00Z",
    canceled_at: null, refunded_at: null, last_charged_at: "2026-11-17T00:00:00Z", price_paid: 4.9,
    provider: "waffo",
  });
  db.subByUser.set(7, "ORD_testtesttesttesttestte");
  db.users.set(7, { plan: "basic", email: "buyer@example.com" });
}

test("R19.2 cancel waffo：issue token + customer.cancelSubscription，远端成功→本地落 canceled，已付当期内保留权益", async () => {
  const db = new FakeDB();
  seedWaffoSub(db);
  stubFetch((url) => {
    if (url.endsWith("/v1/actions/auth/issue-session-token")) {
      return { status: 200, body: { data: { token: "cs-tok", expiresAt: "2026-11-17T01:00:00Z" } } };
    }
    if (url.endsWith("/v1/actions/subscription-order/cancel-order")) {
      return { status: 200, body: { data: { orderId: "ORD_testtesttesttesttestte", status: "canceling" } } };
    }
    return { status: 404, body: {} };
  });
  const r = await handleCancel(cancelRequest(), waffoEnv(db), 7);
  const body = await readJson(r);
  assert.equal(r.status, 200);
  assert.equal(body.status, "canceled");
  assert.equal(body.tier, "basic", "保留期仍 Basic（取消=不再续费）");
  assert.equal(body.access_mode, "full");
  assert.equal(db.users.get(7)?.plan, "basic", "保留期不改缓存");
  assert.equal(db.subs.get("ORD_testtesttesttesttestte")?.status, "canceled");
  assert.equal(db.subs.get("ORD_testtesttesttesttestte")?.auto_renew, 0);
  // 取消调用走了 customer 通道：Bearer cs-tok + X-Environment: test
  const cancel = calls.find((c) => c.url.endsWith("/v1/actions/subscription-order/cancel-order"));
  assert.ok(cancel, "cancel-order called");
  const h = cancel?.init?.headers as Record<string, string>;
  assert.equal(h.Authorization, "Bearer cs-tok");
  assert.equal(h["X-Environment"], "test");
  const sent = JSON.parse(String(cancel?.init?.body));
  assert.equal(sent.orderId, "ORD_testtesttesttesttestte");
});

test("cancel waffo：远端失败 → 502，本地不动（防状态漂移）", async () => {
  const db = new FakeDB();
  seedWaffoSub(db);
  stubFetch(() => ({ status: 500, body: { errors: [{ message: "boom", layer: "order" }] } }));
  const r = await handleCancel(cancelRequest(), waffoEnv(db), 7);
  assert.equal(r.status, 502);
  assert.equal(db.users.get(7)?.plan, "basic");
  assert.equal(db.subs.get("ORD_testtesttesttesttestte")?.status, "active");
});

test("R19.2 waffo 事件链：canceling 只标记 canceled（保留 period_end+权益）→ canceled 带真实周期末刷新 → uncanceled 恢复 active", async () => {
  const db = new FakeDB();
  const env = waffoEnv(db);
  seedWaffoSub(db);
  const subId = "ORD_testtesttesttesttestte";
  const rowEnd = db.subs.get(subId)!.period_end;
  // ① canceling（买家发起取消，周期末止）：不改 period_end，权益保留
  const canceling = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.canceling", timestamp: "2026-11-20T00:00:00.000Z" })).apply!;
  assert.equal((await applyBillingEvent(env, canceling)).duplicate, false);
  assert.equal(db.subs.get(subId)!.status, "canceled");
  assert.equal(db.subs.get(subId)!.auto_renew, 0);
  assert.ok(db.subs.get(subId)!.canceled_at);
  assert.equal(db.subs.get(subId)!.period_end, rowEnd, "canceling 不改周期末");
  let ent = await getEntitlements(env, 7);
  assert.equal(ent.tier, "basic", "保留期权益不变");
  assert.equal(ent.access_mode, "full");
  assert.equal(ent.subscription?.auto_renew, false);
  // ② canceled（终局）带真实 currentPeriodEnd → 以真值刷新 period_end
  const canceled = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.canceled", timestamp: "2026-12-17T00:00:01.000Z", data: { currentPeriodEnd: "2026-12-17" } })).apply!;
  assert.equal(canceled.data.period_end, "2026-12-17T23:59:59.999Z", "归一化带出周期末真值");
  assert.equal((await applyBillingEvent(env, canceled)).duplicate, false);
  assert.equal(db.subs.get(subId)!.period_end, "2026-12-17T23:59:59.999Z");
  // ③ uncanceled（撤回取消）→ active、清 canceled_at、auto_renew=1，period_end 不续期
  const uncanceled = normalizeWaffoEvent(waffoEvent({ eventType: "subscription.uncanceled", timestamp: "2026-11-21T00:00:00.000Z" })).apply!;
  assert.equal((await applyBillingEvent(env, uncanceled)).duplicate, false);
  assert.equal(db.subs.get(subId)!.status, "active");
  assert.equal(db.subs.get(subId)!.canceled_at, null);
  assert.equal(db.subs.get(subId)!.auto_renew, 1);
  assert.equal(db.subs.get(subId)!.period_end, "2026-12-17T23:59:59.999Z", "撤回取消不续期");
  ent = await getEntitlements(env, 7);
  assert.equal(ent.tier, "basic");
  assert.equal(ent.access_mode, "full");
  assert.equal(ent.subscription?.auto_renew, true);
});

test("R19.2 waffo refund.succeeded：退款立即降档（不看 period_end）+ export_until=canceled_at+90 天", async () => {
  const db = new FakeDB();
  const env = waffoEnv(db);
  seedWaffoSub(db);
  const subId = "ORD_testtesttesttesttestte";
  const refund = normalizeWaffoEvent(waffoEvent({ eventType: "refund.succeeded", timestamp: "2026-11-18T00:00:00.000Z" })).apply!;
  assert.equal(refund.type, "REFUNDED");
  assert.equal((await applyBillingEvent(env, refund)).duplicate, false);
  const ent = await getEntitlements(env, 7);
  assert.equal(ent.tier, "free");
  assert.equal(ent.access_mode, "readonly");
  const days = (Date.parse(ent.export_until!) - Date.parse("2026-11-18T00:00:00.000Z")) / 86400_000;
  assert.ok(Math.abs(days - 90) < 0.01, `导出窗=取消/退款时间+90 天，实得 ${days.toFixed(2)}`);
  assert.equal(db.users.get(7)?.plan, "free", "退款路径同步缓存");
});

test("cancel 幂等：已 canceled → 200 原样返回，不再调远端", async () => {
  const db = new FakeDB();
  seedWaffoSub(db);
  const row = db.subs.get("ORD_testtesttesttesttestte")!;
  row.status = "canceled";
  row.canceled_at = "2026-11-17T00:00:00Z";
  stubFetch(() => ({ status: 500, body: {} })); // 任何远端调用都会让断言失败不了但 calls 应为空
  const r = await handleCancel(cancelRequest(), waffoEnv(db), 7);
  assert.equal(r.status, 200);
  assert.equal(calls.length, 0, "已取消不再触远端");
});

// ---------- 8. applyBillingEvent：provider 列 + 幂等 ----------

test("applyBillingEvent(provider=waffo)：落库带 provider=waffo；重复投递 duplicate", async () => {
  const db = new FakeDB();
  db.users.set(7, { plan: "free", email: "buyer@example.com" });
  const ev: BillingEvent = {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeffff0001",
    type: "ACTIVATED",
    created_at: "2026-11-17T00:00:00Z",
    provider: "waffo",
    data: {
      sub_id: "ORD_testtesttesttesttestte", user_id: 7, tier: "basic", billing_cycle: "monthly",
      period_end: "2026-12-17T23:59:59.999Z", amount: 4.9,
    },
  };
  const first = await applyBillingEvent(waffoEnv(db), ev);
  assert.equal(first.duplicate, false);
  assert.equal(db.subs.get("ORD_testtesttesttesttestte")?.provider, "waffo");
  assert.equal(db.subs.get("ORD_testtesttesttesttestte")?.tier, "basic");
  assert.equal(db.users.get(7)?.plan, "basic");
  const second = await applyBillingEvent(waffoEnv(db), ev);
  assert.equal(second.duplicate, true);
});

test("R17.9 applyBillingEvent(ACTIVATED)：user_id 不在库 → 留痕不动作、不抛（修复前撞外键 500）", async () => {
  // staging 沙箱实测（2026-11-25）：Waffo 投递 status=pending/httpStatus=500/attemptCount 4
  const db = new FakeDB();
  const { apply } = normalizeWaffoEvent(waffoEvent({
    id: "ORD_user_gone_000000001",
    data: { merchantProvidedBuyerIdentity: "999999", orderMetadata: { user_id: "999999", tier: "basic", billing_cycle: "monthly" } },
  }));
  assert.deepEqual(await applyBillingEvent(waffoEnv(db), apply!), { duplicate: false });
  assert.equal(db.webhookIds.has(apply!.id), true, "事件留痕");
  assert.equal(db.subs.size, 0, "订阅行未写");
  assert.equal(db.users.size, 0);
});

// ---------- 9. pay test 模式（waffo-test-wiring）：status/checkout 走 PAYMENT_TEST_* ----------

const TEST_MERCHANT = "MER_testtesttesttesttestte"; // 形状同 live fake（SDK 校验格式；测试假值，真值不入仓）
const SANDBOX_CHECKOUT_URL = "https://cashier-sandbox.waffo.ai/c/test123"; // 沙箱收银台打桩返回

interface PayPlanView {
  tier: string; billing_cycle: string; price: number; currency: string;
  product_id: string | null; checkout_url: string;
}

/** 生产 Worker + PAYMENT_TEST_* 两把 test 密钥（绑定即 test 模式，无需 query 参数；值不入仓，测试用合法形状假值） */
function payTestEnv(db: FakeDB): Env {
  return makeEnv(db, {
    ENV_NAME: "production",
    PAYMENT_TEST_MERCHANT_ID: TEST_MERCHANT,
    PAYMENT_TEST_PRIVATE_KEY: VALID_PEM,
  } as Partial<Env>);
}

function payStatusRequest(): Request {
  return new Request("https://hamfirst.com/api/pay/status", { method: "GET" });
}

function payCheckoutRequest(plan: string, email?: string): Request {
  const q = new URLSearchParams({ plan });
  if (email) q.set("email", email);
  return new Request(`https://hamfirst.com/api/pay/checkout?${q.toString()}`, { method: "GET" });
}

function stubSandboxFetch(): void {
  stubFetch((url) => {
    if (url.endsWith("/v1/actions/auth/issue-session-token")) {
      return { status: 200, body: { data: { token: "jwt-tok", expiresAt: "2026-11-17T01:00:00Z" } } };
    }
    if (url.endsWith("/v1/actions/checkout/create-session")) {
      return { status: 200, body: { data: { sessionId: "cs_test_1", checkoutUrl: SANDBOX_CHECKOUT_URL, expiresAt: "2026-11-18T00:00:00Z" } } };
    }
    return { status: 404, body: {} };
  });
}

test("pay status test 模式：keysBound:true + test_mode:true + environment=test + 四档 test SKU product_id 非 null、价格 4.9/49/9.9/99", async () => {
  const r = await handlePayStatus(payStatusRequest(), payTestEnv(new FakeDB()));
  assert.equal(r.status, 200);
  const body = await readJson(r);
  assert.equal(body.ok, true);
  assert.equal(body.keysBound, true);
  assert.equal(body.test_mode, true);
  assert.equal(body.environment, "test");
  assert.equal(body.success_url, "https://hamfirst.com/api/pay/return");
  assert.equal(body.webhook_url, "https://hamfirst.com/api/webhooks/waffo");
  const plans = body.plans as Record<string, PayPlanView>;
  assert.equal(plans.basic.product_id, WAFFO_TEST_PRODUCTS.basic);
  assert.equal(plans.basic.tier, "basic");
  assert.equal(plans.basic.billing_cycle, "monthly");
  assert.equal(plans.basic.price, 4.9);
  assert.equal(plans["basic-annual"].product_id, WAFFO_TEST_PRODUCTS["basic-annual"]);
  assert.equal(plans["basic-annual"].billing_cycle, "yearly");
  assert.equal(plans["basic-annual"].price, 49);
  assert.equal(plans.pro.product_id, WAFFO_TEST_PRODUCTS.pro);
  assert.equal(plans.pro.tier, "pro");
  assert.equal(plans.pro.billing_cycle, "monthly");
  assert.equal(plans.pro.price, 9.9);
  assert.equal(plans["pro-annual"].product_id, WAFFO_TEST_PRODUCTS["pro-annual"]);
  assert.equal(plans["pro-annual"].billing_cycle, "yearly");
  assert.equal(plans["pro-annual"].price, 99);
  for (const key of ["basic", "basic-annual", "pro", "pro-annual"]) {
    assert.equal(plans[key].currency, "USD");
    assert.ok(plans[key].product_id, `${key} product_id 非 null`);
    assert.equal(plans[key].checkout_url, `/api/pay/checkout?plan=${key}`);
  }
});

test("pay status：PAYMENT_TEST_* 未绑 → keysBound:false、test_mode:false、四 product_id null（诚实口径，不 mock 不猜）", async () => {
  const r = await handlePayStatus(payStatusRequest(), makeEnv(new FakeDB(), { ENV_NAME: "production" }));
  const body = await readJson(r);
  assert.equal(body.keysBound, false);
  assert.equal(body.test_mode, false);
  assert.equal(body.environment, "prod");
  const plans = body.plans as Record<string, PayPlanView>;
  for (const key of ["basic", "basic-annual", "pro", "pro-annual"]) {
    assert.equal(plans[key].product_id, null);
  }
});

test("pay status live 口径不变：仅 live 密钥+四产品 vars（无 PAYMENT_TEST_*）→ keysBound:true、test_mode:false、product_id=live vars", async () => {
  const r = await handlePayStatus(payStatusRequest(), waffoEnv(new FakeDB(), { ENV_NAME: "production" }));
  const body = await readJson(r);
  assert.equal(body.keysBound, true);
  assert.equal(body.test_mode, false);
  assert.equal(body.environment, "prod");
  const plans = body.plans as Record<string, PayPlanView>;
  assert.equal(plans.basic.product_id, PROD_BM);
  assert.equal(plans["basic-annual"].product_id, PROD_BY);
  assert.equal(plans.pro.product_id, PROD_PM);
  assert.equal(plans["pro-annual"].product_id, PROD_PY);
});

test("pay checkout test 模式：未登录 ?email= 游客 → 302 Waffo 沙箱收银台，successUrl 恒正式域、X-Payment-Mode: test", async () => {
  const db = new FakeDB();
  db.users.set(7, { plan: "free", email: "qa-sandbox@example.com" });
  stubSandboxFetch();
  const r = await handlePayCheckout(payCheckoutRequest("basic", "qa-sandbox@example.com"), payTestEnv(db));
  assert.equal(r.status, 302);
  const loc = r.headers.get("Location") ?? "";
  assert.ok(loc.startsWith(SANDBOX_CHECKOUT_URL), `Location=${loc}`);
  assert.equal(loc.includes("preview.dev"), false, "禁 preview.dev");
  assert.equal(loc.includes("workers.dev"), false, "禁 workers.dev");
  assert.equal(r.headers.get("X-Payment-Mode"), "test");
  assert.equal(r.headers.get("Cache-Control"), "no-store");
  const create = calls.find((c) => c.url.endsWith("/v1/actions/checkout/create-session"));
  assert.ok(create, "create-session called");
  const sent = JSON.parse(String(create?.init?.body));
  assert.equal(sent.storeId, WAFFO_TEST_STORE_ID, "test 店");
  assert.equal(sent.productId, WAFFO_TEST_PRODUCTS.basic, "test SKU");
  assert.equal(sent.currency, "USD");
  assert.equal(sent.successUrl, "https://hamfirst.com/api/pay/return", "回跳恒正式域 /api/pay/return");
  assert.equal(sent.buyerIdentity, "7");
  assert.equal(sent.buyerEmail, "qa-sandbox@example.com");
  assert.equal(sent.metadata.user_id, "7");
  assert.equal(sent.metadata.tier, "basic");
  assert.equal(sent.metadata.billing_cycle, "monthly");
  const issue = calls.find((c) => c.url.endsWith("/v1/actions/auth/issue-session-token"));
  assert.ok(issue, "issue-session-token called");
  assert.equal(JSON.parse(String(issue?.init?.body)).buyerIdentity, "7");
});

test("pay checkout test 模式四档矩阵：basic/basic-annual/pro/pro-annual 全 302 沙箱 + 对应 test SKU + 恒正式域回跳", async () => {
  const combos: Array<{ plan: string; productId: string }> = [
    { plan: "basic", productId: WAFFO_TEST_PRODUCTS.basic },
    { plan: "basic-annual", productId: WAFFO_TEST_PRODUCTS["basic-annual"] },
    { plan: "pro", productId: WAFFO_TEST_PRODUCTS.pro },
    { plan: "pro-annual", productId: WAFFO_TEST_PRODUCTS["pro-annual"] },
  ];
  for (const { plan, productId } of combos) {
    const db = new FakeDB();
    db.users.set(7, { plan: "free", email: "qa-sandbox@example.com" });
    stubSandboxFetch();
    const r = await handlePayCheckout(payCheckoutRequest(plan, "qa-sandbox@example.com"), payTestEnv(db));
    assert.equal(r.status, 302, `plan=${plan}`);
    assert.ok((r.headers.get("Location") ?? "").startsWith(SANDBOX_CHECKOUT_URL), `plan=${plan} Location`);
    assert.equal(r.headers.get("X-Payment-Mode"), "test", `plan=${plan}`);
    const create = calls.find((c) => c.url.endsWith("/v1/actions/checkout/create-session"));
    const sent = JSON.parse(String(create?.init?.body));
    assert.equal(sent.productId, productId, `plan=${plan} → test SKU`);
    assert.equal(sent.successUrl, "https://hamfirst.com/api/pay/return", `plan=${plan} 回跳恒正式域`);
  }
});

test("pay checkout test 模式：无效/缺 plan → 400 VALIDATION_FAILED（非 302、零 Waffo 调用、不落生产收银台）", async () => {
  stubSandboxFetch();
  const bad = await handlePayCheckout(payCheckoutRequest("premium"), payTestEnv(new FakeDB()));
  assert.equal(bad.status, 400);
  assert.equal(await readErrCode(bad), "VALIDATION_FAILED");
  assert.equal(bad.headers.get("Location"), null);
  assert.equal(calls.length, 0, "无效 plan 不触 Waffo");
  const missing = await handlePayCheckout(new Request("https://hamfirst.com/api/pay/checkout", { method: "GET" }), payTestEnv(new FakeDB()));
  assert.equal(missing.status, 400);
  assert.equal(await readErrCode(missing), "VALIDATION_FAILED");
});

test("pay checkout：PAYMENT_TEST_* 未绑且 live 未接 → 501 NOT_READY（诚实，不落生产收银台）", async () => {
  const r = await handlePayCheckout(payCheckoutRequest("basic"), makeEnv(new FakeDB(), { ENV_NAME: "production" }));
  assert.equal(r.status, 501);
  assert.equal(await readErrCode(r), "NOT_READY");
});
