/**
 * R17.4 单测 — PayPal checkout 请求体契约（前端 startCheckout ↔ 后端 handleCheckout）
 * 缺陷（t_3e6a18f9 ②）：前端曾发 {plan: cycle, tier}，后端读 billing_cycle（缺省 yearly）
 *   → 结账页选 Monthly 点 PayPal 实际创建年付订阅（金额错 10 倍）。
 * 覆盖：① startCheckout 请求体必须含 billing_cycle 且与所选周期一致（monthly/yearly × basic/pro），不再发 plan；
 *       ② 把前端真实请求体原样喂给后端（dev mock 收银台，KV 留痕读回），落库 tier/周期/金额与所选一致；
 *       ③ 对照组：旧 {plan:"monthly"} 请求体 → 后端落 yearly（证明本测试能抓到原缺陷）；
 *       ④ Waffo 路径 startCardCheckout 请求体同口径含 billing_cycle（勿动，回归保护）。
 * 纪律：不触网——globalThis.fetch 打桩抓请求体；后端走无凭据 dev mock 路径，不碰 PayPal。
 * 运行：npx tsx --test tests/checkout-body.test.ts（或 scripts/unit-test.sh 全量）。
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { startCheckout, startCardCheckout } from "../web/src/lib/session";
import { handleCheckout } from "../src/billing/checkout";
import { priceOf, type BillingCycle, type PaidTier } from "../src/billing/pricing";
import type { Env } from "../src/common";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

type CheckoutFn = (tier: PaidTier, cycle: BillingCycle) => Promise<{ ok: boolean; url?: string; code?: string }>;

/** 跑前端 checkout 函数，抓取其发出的真实 JSON 请求体（fetch 打桩，不触网） */
async function captureBody(tier: PaidTier, cycle: BillingCycle, fn: CheckoutFn = startCheckout): Promise<Record<string, unknown>> {
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return new Response(JSON.stringify({ checkout_url: "https://pp.mock/approve" }), {
      status: 200, headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  const res = await fn(tier, cycle);
  assert.equal(res.ok, true, "checkout 成功返回 url");
  assert.equal(bodies.length, 1, "恰好发出一次 checkout 请求");
  return bodies[0];
}

/** 把请求体原样喂给后端（dev、无 PayPal 凭据 → mock 收银台），读回 KV 留痕 */
async function backendRecord(body: Record<string, unknown>): Promise<{ tier: string; billing_cycle: string; price: number }> {
  const store = new Map<string, string>();
  const env = {
    WL_KV: {
      async put(k: string, v: string) { store.set(k, v); },
      async get(k: string) { return store.get(k) ?? null; },
      async delete(k: string) { store.delete(k); },
    },
    ENV_NAME: "dev",
  } as unknown as Env;
  const req = new Request("https://app.test/api/billing/checkout", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://app.test" },
    body: JSON.stringify(body),
  });
  const r = await handleCheckout(req, env, 7);
  assert.equal(r.status, 200, "dev mock 收银台 200");
  assert.equal(store.size, 1, "mock 订单留痕一条");
  return JSON.parse([...store.values()][0]) as { tier: string; billing_cycle: string; price: number };
}

const TIERS: PaidTier[] = ["basic", "pro"];
const CYCLES: BillingCycle[] = ["monthly", "yearly"];

for (const tier of TIERS) {
  for (const cycle of CYCLES) {
    test(`PayPal 请求体含 billing_cycle=${cycle}（tier=${tier}），无 plan 字段`, async () => {
      const body = await captureBody(tier, cycle);
      assert.equal(body.billing_cycle, cycle);
      assert.equal(body.tier, tier);
      assert.equal("plan" in body, false, "旧字段 plan 必须移除（后端不读）");
      assert.equal("provider" in body, false, "PayPal 为后端缺省 provider，不显式传");
    });

    test(`前端真实请求体喂后端：落库 ${tier}/${cycle}，金额=$${priceOf(tier, cycle)}`, async () => {
      const body = await captureBody(tier, cycle);
      const rec = await backendRecord(body);
      assert.equal(rec.tier, tier);
      assert.equal(rec.billing_cycle, cycle);
      assert.equal(rec.price, priceOf(tier, cycle));
    });
  }
}

test("对照组：旧 {plan:'monthly', tier} 请求体 → 后端按 yearly 落库（原缺陷复现，金额≠月付）", async () => {
  const rec = await backendRecord({ plan: "monthly", tier: "basic" });
  assert.equal(rec.billing_cycle, "yearly");
  assert.notEqual(rec.price, priceOf("basic", "monthly"));
  assert.equal(rec.price, priceOf("basic", "yearly"));
});

test("Waffo 路径 startCardCheckout 请求体同口径：billing_cycle + provider=waffo（勿动）", async () => {
  const body = await captureBody("pro", "monthly", startCardCheckout);
  assert.equal(body.billing_cycle, "monthly");
  assert.equal(body.tier, "pro");
  assert.equal(body.provider, "waffo");
});
