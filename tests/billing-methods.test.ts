/**
 * R17.7 单测 — 支付通道能力端点 GET /api/billing/methods + 判据 billingProviderReady
 * 覆盖：
 *   - 响应形状 {paypal, waffo}（恰好两个布尔键）、Cache-Control: no-store、非 GET/HEAD → 405
 *   - 双未配置 → 双 false；仅 PayPal 齐 → paypal true/waffo false；Waffo 缺产品 var → waffo false；dev → 双 true
 *   - 对照：同一批 env 下 billingProviderReady(provider) ⟺ handleCheckout(provider) 不返回 501 NOT_READY
 *     （本文件只跑「不触网」的组合：未 ready 必 501 / dev mock 必 200；有凭据的真模式对照分别在
 *      paypal.test.ts / waffo.test.ts 用各自的 fetch 打桩跑）
 * 纪律：不触真实 PayPal/Waffo——本文件所有用例零上游调用（globalThis.fetch 打桩为「调用即失败」）。
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { BILLING_PROVIDERS, billingProviderReady, handleBillingMethods } from "../src/billing/ready";
import { handleCheckout } from "../src/billing/checkout";
import type { Env } from "../src/common";

const realFetch = globalThis.fetch;
let fetchCalls = 0;

afterEach(() => { globalThis.fetch = realFetch; fetchCalls = 0; });

function noNetworkFetch(): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    fetchCalls++;
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    throw new Error(`R17.7 单测禁止触网：${url}`);
  }) as typeof fetch;
}

/** 最小 env：DB 只需回答「该用户无订阅」（R17.5 门控 SELECT），KV 走内存 Map（dev mock 票据） */
function makeEnv(over: Partial<Env> = {}): Env {
  const store = new Map<string, string>();
  const db = {
    prepare: () => ({
      bind: () => ({ first: async () => null, run: async () => ({ success: true }) }),
      first: async () => null,
      run: async () => ({ success: true }),
    }),
  };
  return {
    DB: db as unknown as D1Database,
    WL_KV: {
      async put(k: string, v: string) { store.set(k, v); },
      async get(k: string) { return store.get(k) ?? null; },
      async delete(k: string) { store.delete(k); },
    } as unknown as KVNamespace,
    ENV_NAME: "staging", // 缺省取「生产口径」：未配置=不可用，不靠 dev 兜底蒙混
    RATELIMIT_SALT: "test-salt",
    ...over,
  } as Env;
}

const PP_CREDS = { PAYPAL_CLIENT_ID: "cid", PAYPAL_CLIENT_SECRET: "csecret", PAYPAL_API_BASE: "http://pp.mock" };
const PP_PLANS = {
  PAYPAL_PLAN_BASIC_MONTHLY: "P-BM", PAYPAL_PLAN_BASIC_YEARLY: "P-BY",
  PAYPAL_PLAN_PRO_MONTHLY: "P-PM", PAYPAL_PLAN_PRO_YEARLY: "P-PY",
};
const WF_CREDS = { WAFFO_MERCHANT_ID: "MER_testtesttesttesttestte", WAFFO_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----" };
const WF_PRODUCTS = {
  WAFFO_PROD_BASIC_MONTHLY: "prod_bm", WAFFO_PROD_BASIC_YEARLY: "prod_by",
  WAFFO_PROD_PRO_MONTHLY: "prod_pm", WAFFO_PROD_PRO_YEARLY: "prod_py",
};

async function getMethods(env: Env, init?: RequestInit): Promise<Response> {
  return handleBillingMethods(new Request("https://app.test/api/billing/methods", init), env);
}

async function body(r: Response): Promise<Record<string, unknown>> {
  return JSON.parse(await r.text()) as Record<string, unknown>;
}

// ---------- 1. 响应契约 ----------

test("methods：形状恰为 {paypal, waffo} 两个布尔键 + Cache-Control: no-store", async () => {
  const r = await getMethods(makeEnv({ ...PP_CREDS, ...PP_PLANS }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "application/json; charset=utf-8");
  assert.equal(r.headers.get("cache-control"), "no-store");
  const b = await body(r);
  assert.deepEqual(b, { paypal: true, waffo: false });
  assert.deepEqual(Object.keys(b).sort(), ["paypal", "waffo"]);
});

test("methods：HEAD 同 GET 放行；POST/PUT/DELETE → 405 METHOD_NOT_ALLOWED + Allow", async () => {
  const env = makeEnv();
  assert.equal((await getMethods(env, { method: "HEAD" })).status, 200);
  for (const method of ["POST", "PUT", "DELETE"]) {
    const r = await getMethods(env, { method });
    assert.equal(r.status, 405, method);
    assert.equal(r.headers.get("allow"), "GET, HEAD");
    const e = (await body(r)).error as { code: string };
    assert.equal(e.code, "METHOD_NOT_ALLOWED", method);
  }
});

test("methods：不落 DB（DB 被调用即抛错）、不泄漏凭据/配置 ID", async () => {
  let touched = 0;
  const boom = () => { touched++; throw new Error("methods 不得触 DB"); };
  const env = makeEnv({ ...PP_CREDS, ...PP_PLANS, ...WF_CREDS, ...WF_PRODUCTS });
  env.DB = { prepare: boom, batch: boom } as unknown as D1Database;
  const raw = await (await getMethods(env)).text();
  assert.equal(touched, 0);
  for (const secret of ["cid", "csecret", "P-BM", "MER_test", "not-a-real-key", "prod_bm", "PRIVATE KEY"]) {
    assert.equal(raw.includes(secret), false, `响应泄漏 ${secret}`);
  }
});

// ---------- 2. 能力矩阵 ----------

test("双未配置（staging）→ 双 false", async () => {
  assert.deepEqual(await body(await getMethods(makeEnv())), { paypal: false, waffo: false });
});

test("仅 PayPal 齐（staging）→ paypal true / waffo false", async () => {
  assert.deepEqual(await body(await getMethods(makeEnv({ ...PP_CREDS, ...PP_PLANS }))), { paypal: true, waffo: false });
});

test("仅 Waffo 齐（staging）→ waffo true / paypal false", async () => {
  assert.deepEqual(await body(await getMethods(makeEnv({ ...WF_CREDS, ...WF_PRODUCTS }))), { paypal: false, waffo: true });
});

test("Waffo 缺任一产品 var（staging，凭据齐）→ waffo false（四档逐一）", async () => {
  for (const missing of Object.keys(WF_PRODUCTS)) {
    const env = makeEnv({ ...WF_CREDS, ...WF_PRODUCTS, [missing]: undefined });
    assert.equal(billingProviderReady(env, "waffo"), false, missing);
  }
});

test("PayPal 缺任一 plan_id（staging，凭据齐）→ paypal false（四档逐一）", async () => {
  for (const missing of Object.keys(PP_PLANS)) {
    const env = makeEnv({ ...PP_CREDS, ...PP_PLANS, [missing]: undefined });
    assert.equal(billingProviderReady(env, "paypal"), false, missing);
  }
});

test("凭据半配（只有 client_id / 只有 merchant_id）→ 视同未配置：staging false", async () => {
  assert.equal(billingProviderReady(makeEnv({ PAYPAL_CLIENT_ID: "cid" }), "paypal"), false);
  assert.equal(billingProviderReady(makeEnv({ WAFFO_MERCHANT_ID: "MER_testtesttesttesttestte" }), "waffo"), false);
});

test("dev 双未配置 → 双 true（mock 收银台视为 enabled）", async () => {
  assert.deepEqual(await body(await getMethods(makeEnv({ ENV_NAME: "dev" }))), { paypal: true, waffo: true });
});

test("dev 有凭据但产品 vars 未回填 → 仍 false（配置不齐不靠 dev 兜底）", async () => {
  assert.deepEqual(await body(await getMethods(makeEnv({ ENV_NAME: "dev", ...PP_CREDS, ...WF_CREDS }))), { paypal: false, waffo: false });
});

test("ENV_NAME 缺省视同 dev → 双 true（与 handleCheckout 的 ENV_NAME ?? dev 口径一致）", async () => {
  const env = makeEnv();
  delete env.ENV_NAME;
  assert.deepEqual(await body(await getMethods(env)), { paypal: true, waffo: true });
});

test("production/prod 命名：仅 ENV_NAME=dev 才走 mock 兜底", async () => {
  for (const name of ["production", "prod", "test", "local", ""]) {
    assert.deepEqual(await body(await getMethods(makeEnv({ ENV_NAME: name }))), { paypal: false, waffo: false }, `ENV_NAME=${name}`);
  }
});

// ---------- 3. 对照：methods 与 handleCheckout 的 501 行为一致 ----------

test("对照：billingProviderReady(provider) ⟺ handleCheckout(provider) 不返回 501（四档逐一；上游全程封禁）", async () => {
  noNetworkFetch();
  const matrix: { name: string; env: Env }[] = [
    { name: "staging 双未配置", env: makeEnv() },
    { name: "production 双未配置", env: makeEnv({ ENV_NAME: "production" }) },
    { name: "staging 仅 PayPal 齐", env: makeEnv({ ...PP_CREDS, ...PP_PLANS }) },
    { name: "staging PayPal 缺 plan", env: makeEnv({ ...PP_CREDS, ...PP_PLANS, PAYPAL_PLAN_PRO_YEARLY: undefined }) },
    { name: "staging 仅 Waffo 齐", env: makeEnv({ ...WF_CREDS, ...WF_PRODUCTS }) },
    { name: "staging Waffo 缺产品 var", env: makeEnv({ ...WF_CREDS, ...WF_PRODUCTS, WAFFO_PROD_BASIC_YEARLY: undefined }) },
    { name: "staging Waffo 缺私钥", env: makeEnv({ ...WF_PRODUCTS, WAFFO_MERCHANT_ID: "MER_testtesttesttesttestte" }) },
    { name: "dev 双未配置（mock）", env: makeEnv({ ENV_NAME: "dev" }) },
    { name: "dev 有凭据但产品未回填", env: makeEnv({ ENV_NAME: "dev", ...PP_CREDS, ...WF_CREDS }) },
    { name: "ENV_NAME 缺省", env: (() => { const e = makeEnv(); delete e.ENV_NAME; return e; })() },
  ];
  const combos = [["basic", "monthly"], ["basic", "yearly"], ["pro", "monthly"], ["pro", "yearly"]] as const;
  for (const { name, env } of matrix) {
    for (const provider of BILLING_PROVIDERS) {
      const ready = billingProviderReady(env, provider);
      const hasCreds = provider === "waffo"
        ? Boolean(env.WAFFO_MERCHANT_ID && env.WAFFO_PRIVATE_KEY)
        : Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET);
      for (const [tier, billing_cycle] of combos) {
        const req = new Request("https://app.test/api/billing/checkout", {
          method: "POST", headers: { "content-type": "application/json", origin: "https://app.test" },
          body: JSON.stringify({ tier, billing_cycle, provider }),
        });
        const before = fetchCalls;
        const r = await handleCheckout(req, env, 7);
        const tag = `${name} / ${provider} / ${tier}/${billing_cycle}`;
        assert.equal(r.status === 501, !ready, `${tag}: ready=${ready} but checkout=${r.status}`);
        if (!ready) {
          // 未 ready：配置层拦截，零上游调用
          assert.equal(((await body(r)).error as { code: string }).code, "NOT_READY", tag);
          assert.equal(fetchCalls, before, `${tag}：未 ready 不得触上游`);
        } else if (hasCreds) {
          // ready + 真凭据：进入真模式，上游被封禁 → 502（凭据已配但不通），仍不是 501；
          // 真模式 200 由 paypal.test.ts / waffo.test.ts 的打桩用例覆盖
          assert.equal(r.status, 502, tag);
        } else {
          // ready + 无凭据：只能是 dev mock
          assert.equal((await body(r)).mock, true, tag);
          assert.equal(fetchCalls, before, `${tag}：mock 不得触上游`);
        }
      }
    }
  }
});

test("对照：methods 响应 = 逐 provider 的 billingProviderReady", async () => {
  for (const over of [{}, { ...PP_CREDS, ...PP_PLANS }, { ENV_NAME: "dev" }, { ...WF_CREDS, ...WF_PRODUCTS, ENV_NAME: "production" }] as Partial<Env>[]) {
    const env = makeEnv(over);
    assert.deepEqual(await body(await getMethods(env)), {
      paypal: billingProviderReady(env, "paypal"),
      waffo: billingProviderReady(env, "waffo"),
    });
  }
});
