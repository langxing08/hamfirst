#!/usr/bin/env node
/**
 * waffo-setup.mjs —— R15.1 Waffo Pancake 产品/产品组/webhook 创建脚本（幂等可重跑）
 *
 * 定价唯一真源=src/billing/pricing.ts：Basic 4.9/49 · Pro 9.9/99（美元，月/年）。
 * 店铺：现有店铺（WAFFO_STORE_ID，老板指定 STO_3FqprCiCm5qMGZGdSGYqEe，勿再建店）。
 * 流程：查档（waffo-products.json 留档 + GraphQL 复核）→ 缺则建 4 个订阅产品（taxCategory saas）
 *       → publish（test→prod 单向）→ 建/更新产品组 "HamFirst Plans"（selfServicePlanChange）→ publish →
 *       打印 WAFFO_PROD_* 回填块（wrangler.toml [env.staging.vars] / [env.production.vars]）。
 *
 * 用法：
 *   set -a && . .dev.vars && set +a && node scripts/waffo-setup.mjs
 *   注册 staging webhook（test 模式）：
 *   WAFFO_WEBHOOK_URL=https://hamfirst-staging.<subdomain>.workers.dev/api/webhooks/waffo \
 *     node scripts/waffo-setup.mjs --register-webhook
 *
 * 产出：终端打印 WAFFO_PROD_BASIC_MONTHLY=... 四行 + waffo-products.json 落盘留档（产品/组 id）。
 */

import { WaffoPancake } from "@waffo/pancake-ts";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const PRICING = {
  basic: { monthly: "4.9", yearly: "49" },
  pro: { monthly: "9.9", yearly: "99" },
};
const PRODUCT_NAMES = {
  "basic:monthly": "HamFirst Basic Monthly",
  "basic:yearly": "HamFirst Basic Yearly",
  "pro:monthly": "HamFirst Pro Monthly",
  "pro:yearly": "HamFirst Pro Yearly",
};
const GROUP_NAME = "HamFirst Plans";
const KEYS = ["basic:monthly", "basic:yearly", "pro:monthly", "pro:yearly"];
const ARCHIVE = "waffo-products.json";

const WEBHOOK_EVENTS = [
  "order.completed",
  "subscription.activated",
  "subscription.payment_succeeded",
  "subscription.renewed",
  "subscription.recovered",
  "subscription.plan_changed",
  "subscription.plan_change_scheduled",
  "subscription.plan_change_failed",
  "subscription.canceling",
  "subscription.uncanceled",
  "subscription.canceled",
  "subscription.past_due",
  "refund.succeeded",
  "refund.failed",
];

const { WAFFO_MERCHANT_ID, WAFFO_PRIVATE_KEY, WAFFO_STORE_ID } = process.env;
if (!WAFFO_MERCHANT_ID || !WAFFO_PRIVATE_KEY || !WAFFO_STORE_ID) {
  console.error("missing WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY / WAFFO_STORE_ID env");
  process.exit(1);
}

const client = new WaffoPancake({ merchantId: WAFFO_MERCHANT_ID, privateKey: WAFFO_PRIVATE_KEY });

/** GraphQL 复核产品仍在（档 ≠ 真值时回落重建；GraphQL 查询失败返回 null 不致命） */
async function productExists(id) {
  try {
    const r = await client.graphql.query({
      query: `query ($id: String!) { subscriptionProduct(id: $id) { id name } }`,
      variables: { id },
    });
    return Boolean(r.data?.subscriptionProduct);
  } catch {
    return null; // 查询面不可用：不阻断，靠留档 id 继续走
  }
}

async function main() {
  if (process.argv.includes("--register-webhook")) {
    const url = process.env.WAFFO_WEBHOOK_URL;
    if (!url || !/^https:\/\//.test(url)) {
      console.error("--register-webhook 需要 WAFFO_WEBHOOK_URL=https://<staging 域>/api/webhooks/waffo");
      process.exit(1);
    }
    const { webhook } = await client.webhooks.add({
      storeId: WAFFO_STORE_ID,
      channel: "http",
      url,
      events: WEBHOOK_EVENTS,
      testMode: true, // staging 沙箱；生产 webhook 等沙箱 E2E 过后由墨帅统一注册
    });
    console.log(`webhook registered: id=${webhook.id} url=${url} testMode=true events=${WEBHOOK_EVENTS.length}`);
    return;
  }

  console.log(`== waffo-setup (store ${WAFFO_STORE_ID}) ==`);
  const saved = existsSync(ARCHIVE) ? JSON.parse(readFileSync(ARCHIVE, "utf8")) : {};
  const products = saved.products ?? {};

  for (const key of KEYS) {
    const [tier, cycle] = key.split(":");
    if (products[key] && (await productExists(products[key]))) {
      console.log(`product ${key}: reuse ${products[key]}`);
      continue;
    }
    const { product } = await client.subscriptionProducts.create({
      storeId: WAFFO_STORE_ID,
      name: PRODUCT_NAMES[key],
      billingPeriod: cycle,
      prices: { USD: { amount: PRICING[tier][cycle], taxCategory: "saas" } },
      description: `HamFirst ${tier === "basic" ? "Basic" : "Pro"} plan (${cycle}) — ham exam prep & logbook`,
      metadata: { tier, billing_cycle: cycle },
    }, { idempotencyKey: `hamfirst-prod-${key.replace(":", "-")}` });
    products[key] = product.id;
    console.log(`product ${key}: created ${product.id} ($${PRICING[tier][cycle]} USD/${cycle}, saas)`);
  }

  for (const key of KEYS) {
    await client.subscriptionProducts.publish({ id: products[key] });
    console.log(`product ${key}: published ${products[key]}`);
  }

  // 产品组：留档 id 复用（productIds 全量替换语义），否则新建
  let groupId = saved.group_id;
  if (groupId) {
    await client.subscriptionProductGroups.update({
      id: groupId,
      name: GROUP_NAME,
      productIds: KEYS.map((k) => products[k]),
    });
    console.log(`group: updated ${groupId}`);
  } else {
    const { group } = await client.subscriptionProductGroups.create({
      storeId: WAFFO_STORE_ID,
      name: GROUP_NAME,
      rules: { selfServicePlanChange: true },
      productIds: KEYS.map((k) => products[k]),
    }, { idempotencyKey: "hamfirst-group-plans" });
    groupId = group.id;
    console.log(`group: created ${groupId} (selfServicePlanChange=true)`);
  }
  await client.subscriptionProductGroups.publish({ id: groupId });
  console.log(`group: published ${groupId}`);

  writeFileSync(ARCHIVE, JSON.stringify({
    store_id: WAFFO_STORE_ID,
    products,
    group_id: groupId,
    group_name: GROUP_NAME,
    created_at: new Date().toISOString(),
  }, null, 2));

  console.log(`
== 回填 wrangler.toml（[env.staging.vars] 与 [env.production.vars] 同值）==`);
  console.log(`WAFFO_STORE_ID = "${WAFFO_STORE_ID}"`);
  console.log(`WAFFO_PROD_BASIC_MONTHLY = "${products["basic:monthly"]}"`);
  console.log(`WAFFO_PROD_BASIC_YEARLY = "${products["basic:yearly"]}"`);
  console.log(`WAFFO_PROD_PRO_MONTHLY = "${products["pro:monthly"]}"`);
  console.log(`WAFFO_PROD_PRO_YEARLY = "${products["pro:yearly"]}"`);
  console.log(`（secrets：WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY 由 wrangler secret put 注入，不入 toml）`);
}

main().catch((e) => {
  console.error(e?.stack ?? e);
  process.exit(1);
});
