#!/usr/bin/env node
/**
 * paypal-setup.mjs —— R11.1 PayPal Subscriptions 产品+计划创建脚本（幂等可重跑）
 *
 * 定价唯一真源=src/billing/pricing.ts：BASIC 4.9/49 · PRO 9.9/99（美元，月/年）。
 * 流程：取 token → 查/建 Product（HamFirst Subscriptions）→ 查/建 4 个 Plan → 打印 PAYPAL_PLAN_* 回填块。
 * 注意（墨帅 2026-11-04）：作业小管家时期的旧 PLAN_*_BASIC/PLUS 是旧价格，不可复用——本脚本按 HamFirst 价格新建。
 *
 * 用法：
 *   PAYPAL_CLIENT_ID=... PAYPAL_CLIENT_SECRET=... PAYPAL_MODE=sandbox node scripts/paypal-setup.mjs
 * 可选：PAYPAL_API_BASE 覆盖上游（本地 mock 自测）。
 *
 * 产出：
 *   - 终端打印 PAYPAL_PLAN_BASIC_MONTHLY=... 四行（回填 wrangler.toml 对应 env vars）
 *   - paypal-plans-<mode>.json 落盘留档（product_id/plan_id/价格/时间）
 */

const PRICING = {
  basic: { monthly: "4.9", yearly: "49" },
  pro: { monthly: "9.9", yearly: "99" },
};
const PRODUCT_NAME = "HamFirst Subscriptions";
const PLAN_NAMES = {
  "basic:monthly": "HamFirst BASIC Monthly $4.9",
  "basic:yearly": "HamFirst BASIC Yearly $49",
  "pro:monthly": "HamFirst PRO Monthly $9.9",
  "pro:yearly": "HamFirst PRO Yearly $99",
};

const MODE = process.env.PAYPAL_MODE === "live" ? "live" : "sandbox";
const BASE = process.env.PAYPAL_API_BASE
  ?? (MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET) {
  console.error("missing PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET env");
  process.exit(1);
}

async function api(path, { method = "GET", token, body } = {}) {
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const resp = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await resp.text();
  const data = text ? JSON.parse(text) : null;
  if (!resp.ok) {
    throw new Error(`${method} ${path} -> ${resp.status}: ${text.slice(0, 400)}`);
  }
  return data;
}

async function main() {
  console.log(`== paypal-setup (${MODE} @ ${BASE}) ==`);
  const basic = btoa(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`);
  const tokenResp = await fetch(`${BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!tokenResp.ok) throw new Error(`token failed: ${tokenResp.status}`);
  const { access_token: token } = await tokenResp.json();
  console.log("token ok");

  // ---- Product：查名复用，无则建 ----
  const prodList = await api("/v1/catalogs/products?page_size=50", { token });
  let product = (prodList.products ?? []).find((p) => p.name === PRODUCT_NAME);
  if (!product) {
    product = await api("/v1/catalogs/products", {
      method: "POST",
      token,
      body: { name: PRODUCT_NAME, type: "SERVICE", description: "HamFirst amateur radio exam prep subscriptions" },
    });
    console.log(`product created: ${product.id}`);
  } else {
    console.log(`product reused: ${product.id}`);
  }

  // ---- Plan：查名复用，无则建（月=1 MONTH / 年=12 MONTH，REGULAR 固定价）----
  const planList = await api(`/v1/billing/plans?product_id=${product.id}&page_size=20&total_required=true`, { token });
  const existing = new Map((planList.plans ?? []).map((p) => [p.name, p.id]));

  const result = { mode: MODE, base: BASE, product_id: product.id, created_at: new Date().toISOString(), plans: {} };
  for (const [key, name] of Object.entries(PLAN_NAMES)) {
    const [tier, cycleWord] = key.split(":");
    const intervalCount = cycleWord === "yearly" ? 12 : 1;
    if (existing.has(name)) {
      result.plans[key] = existing.get(name);
      console.log(`plan reused: ${name} = ${existing.get(name)}`);
      continue;
    }
    const plan = await api("/v1/billing/plans", {
      method: "POST",
      token,
      body: {
        product_id: product.id,
        name,
        billing_cycles: [{
          frequency: { interval_unit: "MONTH", interval_count: intervalCount },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0, // 无限续订
          pricing_scheme: { fixed_price: { value: PRICING[tier][cycleWord], currency_code: "USD" } },
        }],
        payment_preferences: {
          auto_bill_outstanding: true,
          setup_fee: { value: "0", currency_code: "USD" },
          setup_fee_failure_action: "CONTINUE",
          payment_failure_threshold: 2,
        },
      },
    });
    result.plans[key] = plan.id;
    console.log(`plan created: ${name} = ${plan.id}`);
  }

  const outFile = new URL(`../paypal-plans-${MODE}.json`, import.meta.url).pathname;
  const { writeFileSync } = await import("node:fs");
  writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
  console.log(`\nwritten: ${outFile}\n`);
  console.log("== 回填 wrangler.toml 对应 env 的 vars（非密）==");
  console.log(`PAYPAL_PLAN_BASIC_MONTHLY = "${result.plans["basic:monthly"]}"`);
  console.log(`PAYPAL_PLAN_BASIC_YEARLY = "${result.plans["basic:yearly"]}"`);
  console.log(`PAYPAL_PLAN_PRO_MONTHLY = "${result.plans["pro:monthly"]}"`);
  console.log(`PAYPAL_PLAN_PRO_YEARLY = "${result.plans["pro:yearly"]}"`);
}

main().catch((e) => {
  console.error(e.stack ?? e.message ?? e);
  process.exit(1);
});
