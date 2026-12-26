#!/usr/bin/env node
/**
 * waffo-setup.mjs —— HamFirst Waffo Pancake 店铺/SKU/产品组 幂等配置脚本（可重跑）
 *
 * 定价真源=src/billing/pricing.ts：Basic 4.9/49 · Pro 9.9/99（USD 订阅，月/年），taxCategory=saas。
 * 4 个 SKU 的 shipsite_tier_id=结账参数 plan=（与 /api/pay/* 与 docs/shipsite/changes/pay-kyb-notes.md 同口径）：
 *   basic（$4.9/月）· basic-annual（$49/年）· pro（$9.9/月）· pro-annual（$99/年）
 * 每个商品 metadata 携带 shipsite_project_id=prj_474dde669daa8ef93d947961 + shipsite_tier_id。
 *
 * 流程（test 与 live 两环境各跑一遍，凭据区分环境；幂等可重跑）：
 *   1. 查/建 "HamFirst" 店铺：给定 id 查询确认存在→复用；确认不存在→才建新店；
 *      查询接口面不可用→信任给定 id（老板指定 STO_3FqprCiCm5qMGZGdSGYqEe，勿重复建店）
 *   2. 枚举店内商品=清理前 ID → 复用/补建恰好 4 个 SKU（老商品缺 shipsite metadata 先原位补写保 ID 稳定，
 *      无 update 接口面才删旧建新并记录前后 ID）→ 删除多余商品 → 复核恰好 4 个（清理后 ID 全程打印）
 *   3. publish-product 逐个推送：client 刻意不传 environment → 请求不带 X-Environment 头，
 *      网关按 API Key 自判环境（publish 为 test→prod 单向；live 侧复推保证激活）
 *   4. 产品组 "HamFirst Plans"（selfServicePlanChange）复用/建 + publish（best-effort，失败仅告警不阻断 SKU 验收）
 *   5. waffo-products.json 落盘（两环境 store/product/group id）；
 *      docs/shipsite/changes/waffo-pay-wiring/products.md 整文件重写两环境商品对照表（含清理前后 ID）
 *
 * 凭据（全部由运行时注入，脚本零明文密钥；缺任一即退出非 0）：
 *   test：WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）
 *   live：WAFFO_LIVE_MERCHANT_ID / WAFFO_LIVE_PRIVATE_KEY（兼容 WAFFO_MERCHANT_ID_LIVE / WAFFO_PRIVATE_KEY_LIVE）
 *   可选店铺 id 覆盖：WAFFO_TEST_STORE_ID / WAFFO_LIVE_STORE_ID / WAFFO_STORE_ID
 *
 * 用法：
 *   node scripts/waffo-setup.mjs
 *     （双环境查/建 SKU + 删多余 + publish + 对照表落盘；结束打印 WAFFO_PROD_* 回填块）
 *   WAFFO_WEBHOOK_URL=https://.../api/webhooks/waffo node scripts/waffo-setup.mjs --register-webhook
 *     （注册 staging 沙箱 webhook，testMode=true；生产 webhook（https://hamfirst.com，testMode=false）
 *      归 Worker 接线 Task 在密钥绑定后统一注册，不走本脚本）
 */

import { WaffoPancake } from "@waffo/pancake-ts";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

const SHIPSITE_PROJECT_ID = "prj_474dde669daa8ef93d947961"; // Shipsite 项目标识（公开 id，非密钥）
const STORE_NAME = "HamFirst";
const GROUP_NAME = "HamFirst Plans";
const ARCHIVE = "waffo-products.json";
const PRODUCTS_MD_DIR = "docs/shipsite/changes/waffo-pay-wiring";
const PRODUCTS_MD = `${PRODUCTS_MD_DIR}/products.md`;

/** 4 个 SKU 唯一真源：tierId=结账参数 plan=；envVar=wrangler.toml WAFFO_PROD_* 回填变量名 */
const SKU_SPECS = [
  { tierId: "basic", tier: "basic", cycle: "monthly", name: "HamFirst Basic Monthly", amount: "4.9", envVar: "WAFFO_PROD_BASIC_MONTHLY" },
  { tierId: "basic-annual", tier: "basic", cycle: "yearly", name: "HamFirst Basic Yearly", amount: "49", envVar: "WAFFO_PROD_BASIC_YEARLY" },
  { tierId: "pro", tier: "pro", cycle: "monthly", name: "HamFirst Pro Monthly", amount: "9.9", envVar: "WAFFO_PROD_PRO_MONTHLY" },
  { tierId: "pro-annual", tier: "pro", cycle: "yearly", name: "HamFirst Pro Yearly", amount: "99", envVar: "WAFFO_PROD_PRO_YEARLY" },
];

const skuDescription = (spec) =>
  `HamFirst ${spec.tier === "basic" ? "Basic" : "Pro"} plan (${spec.cycle}) — ham exam prep & logbook`;
const skuMetadata = (spec) => ({
  shipsite_project_id: SHIPSITE_PROJECT_ID,
  shipsite_tier_id: spec.tierId,
  tier: spec.tier,
  billing_cycle: spec.cycle,
});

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

function pickEnv(...names) {
  for (const n of names) {
    const v = process.env[n];
    if (v) return v;
  }
  return undefined;
}

const TEST_CREDS = {
  merchantId: pickEnv("WAFFO_TEST_MERCHANT_ID", "WAFFO_MERCHANT_ID_TEST", "WAFFO_MERCHANT_ID"),
  privateKey: pickEnv("WAFFO_TEST_PRIVATE_KEY", "WAFFO_PRIVATE_KEY_TEST", "WAFFO_PRIVATE_KEY"),
};
const LIVE_CREDS = {
  merchantId: pickEnv("WAFFO_LIVE_MERCHANT_ID", "WAFFO_MERCHANT_ID_LIVE"),
  privateKey: pickEnv("WAFFO_LIVE_PRIVATE_KEY", "WAFFO_PRIVATE_KEY_LIVE"),
};

/** client 一律不传 environment：请求不带 X-Environment 头，网关按 API Key 自判环境（publish-product 推 prod 的前提） */
function makeClient(creds) {
  return new WaffoPancake({ merchantId: creds.merchantId, privateKey: creds.privateKey });
}

function needCreds(hint, creds) {
  if (!creds.merchantId || !creds.privateKey) {
    console.error(`missing ${hint}`);
    process.exit(1);
  }
}

/** 读取留档；兼容旧单环境格式（tier:cycle 键）→ 迁移为 environments.test */
function loadArchive() {
  if (!existsSync(ARCHIVE)) return { environments: {} };
  const raw = JSON.parse(readFileSync(ARCHIVE, "utf8"));
  if (raw.environments) return raw;
  const legacyMap = {
    "basic:monthly": "basic",
    "basic:yearly": "basic-annual",
    "pro:monthly": "pro",
    "pro:yearly": "pro-annual",
  };
  const products = {};
  for (const [k, v] of Object.entries(raw.products ?? {})) if (legacyMap[k]) products[legacyMap[k]] = v;
  return {
    shipsite_project_id: SHIPSITE_PROJECT_ID,
    environments: {
      test: { store_id: raw.store_id ?? null, products, group_id: raw.group_id ?? null, group_name: raw.group_name ?? null },
    },
    created_at: raw.created_at ?? null,
  };
}

function metaOf(p) {
  const m = p?.metadata;
  if (typeof m === "string") {
    try { return JSON.parse(m); } catch { return {}; }
  }
  return m ?? {};
}

function normalizeList(r) {
  const arr = r?.products ?? r?.nodes ?? r?.items ?? (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : []);
  return (arr ?? []).filter(Boolean).map((p) => ({ id: p.id, name: p.name, status: p.status, metadata: metaOf(p) }));
}

/** 查店铺：{id,name}=命中 / null=确认不存在 / undefined=接口面不可用 */
async function storeGet(client, storeId) {
  const ns = client.stores;
  if (ns && typeof ns.get === "function") {
    try {
      const r = await ns.get({ id: storeId });
      const s = r?.store ?? r;
      return s?.id ? { id: s.id, name: s.name } : null;
    } catch {
      return undefined;
    }
  }
  try {
    const r = await client.graphql.query({
      query: `query ($id: String!) { store(id: $id) { id name } }`,
      variables: { id: storeId },
    });
    const s = r?.data?.store;
    return s?.id ? { id: s.id, name: s.name } : null;
  } catch {
    return undefined;
  }
}

async function storeCreate(client) {
  const ns = client.stores;
  if (ns && typeof ns.create === "function") {
    const r = await ns.create({ name: STORE_NAME });
    const s = r?.store ?? r;
    if (!s?.id) throw new Error("store create 未返回 id");
    return { id: s.id, name: s.name ?? STORE_NAME };
  }
  throw new Error("SDK 无 stores.create 接口且未配置店铺 id：请提供 WAFFO_STORE_ID（老板指定勿重复建店）");
}

async function ensureStore(client, envName, preferredId) {
  if (!preferredId) {
    const created = await storeCreate(client);
    console.log(`[${envName}] store: created ${created.id} (${created.name})`);
    return created.id;
  }
  const found = await storeGet(client, preferredId);
  if (found) {
    console.log(`[${envName}] store: reuse ${found.id}${found.name ? ` (${found.name})` : ""}`);
    return found.id;
  }
  if (found === null) {
    const created = await storeCreate(client);
    console.log(`[${envName}] store: ${preferredId} 不存在 → created ${created.id} (${created.name})`);
    return created.id;
  }
  console.warn(`[${envName}] store: 查询接口面不可用，信任给定 store_id=${preferredId}（不建店）`);
  return preferredId;
}

async function listProducts(client, storeId) {
  const ns = client.subscriptionProducts;
  if (ns && typeof ns.list === "function") {
    return normalizeList(await ns.list({ storeId }));
  }
  const out = [];
  let after;
  do {
    const r = await client.graphql.query({
      query: `query ($store: String!, $first: Int!, $after: String) {
        subscriptionProducts(storeId: $store, first: $first, after: $after) {
          nodes { id name status metadata }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      variables: { store: storeId, first: 100, after: after ?? null },
    });
    const conn = r?.data?.subscriptionProducts;
    if (!conn) throw new Error("subscriptionProducts 列表查询不可用（无法枚举店内商品，删多余商品无法安全进行）");
    for (const n of conn.nodes ?? []) out.push({ id: n.id, name: n.name, status: n.status, metadata: metaOf(n) });
    after = conn.pageInfo?.hasNextPage ? conn.pageInfo.endCursor : undefined;
  } while (after);
  return out;
}

/** 删商品：SDK delete 族 → GraphQL mutation 兜底 */
async function deleteProduct(client, id) {
  const ns = client.subscriptionProducts;
  for (const m of ["delete", "remove", "archive", "deactivate", "destroy"]) {
    if (ns && typeof ns[m] === "function") return await ns[m].call(ns, { id });
  }
  await client.graphql.query({
    query: `mutation ($id: String!) { subscriptionProductDelete(id: $id) { id } }`,
    variables: { id },
  });
}

/** 原位补写 shipsite metadata（保商品 ID 稳定）；无接口面返回 null，由调用方删旧建新 */
async function updateProduct(client, spec, id) {
  const ns = client.subscriptionProducts;
  for (const m of ["update", "patch", "edit", "modify"]) {
    if (ns && typeof ns[m] === "function") {
      return await ns[m].call(ns, {
        id,
        name: spec.name,
        description: skuDescription(spec),
        billingPeriod: spec.cycle,
        prices: { USD: { amount: spec.amount, taxCategory: "saas" } },
        metadata: skuMetadata(spec),
      });
    }
  }
  return null;
}

async function createProduct(client, spec, storeId, envName) {
  const { product } = await client.subscriptionProducts.create({
    storeId,
    name: spec.name,
    billingPeriod: spec.cycle,
    prices: { USD: { amount: spec.amount, taxCategory: "saas" } },
    description: skuDescription(spec),
    metadata: skuMetadata(spec),
  }, { idempotencyKey: `hamfirst-${envName}-sku-${spec.tierId}` });
  return product.id;
}

async function setupEnvironment(envName, creds, preferredStoreId, archivedProducts, archivedGroupId) {
  console.log(`\n== [${envName}] ==`);
  const client = makeClient(creds);
  const storeId = await ensureStore(client, envName, preferredStoreId);

  const before = await listProducts(client, storeId);
  const beforeIds = before.map((p) => p.id);
  console.log(`[${envName}] before (${beforeIds.length}): ${beforeIds.join(", ") || "(empty)"}`);

  const products = {}; // tierId → productId
  const recreated = [];
  for (const spec of SKU_SPECS) {
    const archivedId = archivedProducts?.[spec.tierId];
    const match = before.find((p) =>
      (archivedId && p.id === archivedId) ||
      p.metadata?.shipsite_tier_id === spec.tierId ||
      p.name === spec.name);
    if (!match) {
      products[spec.tierId] = await createProduct(client, spec, storeId, envName);
      console.log(`[${envName}] sku ${spec.tierId}: created ${products[spec.tierId]} ($${spec.amount} USD/${spec.cycle}, saas)`);
      continue;
    }
    products[spec.tierId] = match.id;
    if (match.metadata?.shipsite_project_id === SHIPSITE_PROJECT_ID && match.metadata?.shipsite_tier_id === spec.tierId) {
      console.log(`[${envName}] sku ${spec.tierId}: reuse ${match.id}`);
      continue;
    }
    // 老商品缺 shipsite metadata：先原位补写（保 ID 稳定，wrangler.toml 回填值不变）
    let metadataOk = false;
    try {
      metadataOk = (await updateProduct(client, spec, match.id)) !== null;
    } catch {
      metadataOk = false;
    }
    if (metadataOk) {
      console.log(`[${envName}] sku ${spec.tierId}: reuse ${match.id} + metadata 补写 shipsite_project_id/shipsite_tier_id`);
    } else {
      products[spec.tierId] = await createProduct(client, spec, storeId, envName);
      await deleteProduct(client, match.id);
      recreated.push({ tierId: spec.tierId, from: match.id, to: products[spec.tierId] });
      console.log(`[${envName}] sku ${spec.tierId}: metadata 无法原位补写 → 重建 ${match.id} → ${products[spec.tierId]}`);
    }
  }
  if (new Set(Object.values(products)).size !== SKU_SPECS.length) {
    throw new Error(`[${envName}] 多个 tier 匹配到同一商品（SKU 重合）：${JSON.stringify(products)}`);
  }

  // 删除多余商品（重建让位的旧 id 不再重复删）
  const keep = new Set(Object.values(products));
  const extras = before.filter((p) => !keep.has(p.id) && !recreated.some((r) => r.from === p.id));
  const deletedIds = [];
  for (const p of extras) {
    await deleteProduct(client, p.id);
    deletedIds.push(p.id);
    console.log(`[${envName}] extra deleted: ${p.id}${p.name ? ` (${p.name})` : ""}`);
  }
  if (!deletedIds.length) console.log(`[${envName}] extras: none`);

  // publish-product：client 无 environment 选项 → 不带 X-Environment 头（test→prod 单向；live 侧复推保激活）
  for (const spec of SKU_SPECS) {
    await client.subscriptionProducts.publish({ id: products[spec.tierId] });
    console.log(`[${envName}] sku ${spec.tierId}: published ${products[spec.tierId]} (publish-product, no X-Environment header)`);
  }

  // 复核：店内恰好 4 个商品且与本表一致
  const after = await listProducts(client, storeId);
  const afterIds = after.map((p) => p.id);
  if (afterIds.length !== SKU_SPECS.length) {
    throw new Error(`[${envName}] 清理后应恰好 ${SKU_SPECS.length} 个商品，实际 ${afterIds.length}: ${afterIds.join(", ")}`);
  }
  for (const spec of SKU_SPECS) {
    if (!afterIds.includes(products[spec.tierId])) {
      throw new Error(`[${envName}] sku ${spec.tierId} 复核缺失: ${products[spec.tierId]}`);
    }
  }
  console.log(`[${envName}] after (${afterIds.length}): ${afterIds.join(", ")}`);

  // 产品组（沿袭原脚本；非本 Task 验收项 → best-effort，失败仅告警）
  let groupId = archivedGroupId ?? null;
  let groupWarning = null;
  try {
    const gns = client.subscriptionProductGroups;
    const ids = SKU_SPECS.map((s) => products[s.tierId]);
    if (groupId) {
      await gns.update({ id: groupId, name: GROUP_NAME, productIds: ids });
    } else {
      let existing = null;
      if (gns && typeof gns.list === "function") {
        const r = await gns.list({ storeId });
        const arr = r?.groups ?? r?.nodes ?? r?.items ?? (Array.isArray(r) ? r : []);
        existing = (arr ?? []).find((g) => g?.name === GROUP_NAME) ?? null;
      }
      if (existing) {
        groupId = existing.id;
      } else {
        const { group } = await gns.create(
          { storeId, name: GROUP_NAME, rules: { selfServicePlanChange: true }, productIds: ids },
          { idempotencyKey: `hamfirst-${envName}-group-plans` },
        );
        groupId = group.id;
      }
    }
    await gns.publish({ id: groupId });
    console.log(`[${envName}] group: published ${groupId} (selfServicePlanChange=true)`);
  } catch (e) {
    groupWarning = String(e?.message ?? e);
    console.warn(`[${envName}] group 维护失败（不阻断 SKU 验收）: ${groupWarning}`);
  }

  return { envName, storeId, products, beforeIds, afterIds, deletedIds, recreated, groupId, groupWarning };
}

function printComparison(test, live) {
  console.log("\n== 两环境商品对照表 ==");
  for (const spec of SKU_SPECS) {
    console.log(`${spec.tierId.padEnd(13)} test=${test.products[spec.tierId]}  live=${live.products[spec.tierId]}`);
  }
}

function writeProductsMd(test, live, now) {
  const cycleCn = (c) => (c === "monthly" ? "月" : "年");
  const lines = [
    "# Waffo 商品对照表（test / live）— HamFirst",
    "",
    `> 本文件由 \`scripts/waffo-setup.mjs\` 幂等生成（每次成功运行整文件重写）。生成时间：${now}。`,
    `> shipsite_project_id=\`${SHIPSITE_PROJECT_ID}\`；每个商品 metadata 携带 shipsite_project_id + shipsite_tier_id。`,
    "> publish-product 一律不带 X-Environment 头（client 不传 environment，网关按 API Key 自判环境；publish 为 test→prod 单向，live 侧复推保证激活）。",
    "",
    "## 两环境商品对照表",
    "",
    "| shipsite_tier_id | 商品名 | 价格（USD 订阅） | test 环境 product_id | live 环境 product_id |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const spec of SKU_SPECS) {
    lines.push(`| \`${spec.tierId}\` | ${spec.name} | $${spec.amount}/${cycleCn(spec.cycle)} | \`${test.products[spec.tierId]}\` | \`${live.products[spec.tierId]}\` |`);
  }
  lines.push(
    "",
    "## 店铺（查/建 HamFirst）",
    "",
    "| 环境 | store_id |",
    "| --- | --- |",
    `| test | \`${test.storeId}\` |`,
    `| live | \`${live.storeId}\` |`,
    "",
    "## 多余商品清理记录（清理前 → 删除 → 清理后）",
  );
  for (const env of [test, live]) {
    lines.push(
      "",
      `### ${env.envName}`,
      "",
      `- 清理前（${env.beforeIds.length} 个）：${env.beforeIds.map((i) => `\`${i}\``).join("、") || "（无）"}`,
      `- 删除多余（${env.deletedIds.length} 个）：${env.deletedIds.map((i) => `\`${i}\``).join("、") || "（无多余商品）"}`,
    );
    if (env.recreated.length) {
      lines.push(`- metadata 无法原位补写而重建：${env.recreated.map((r) => `${r.tierId} \`${r.from}\`→\`${r.to}\``).join("、")}`);
    }
    lines.push(`- 清理后（${env.afterIds.length} 个，恰好 4 SKU）：${env.afterIds.map((i) => `\`${i}\``).join("、")}`);
    if (env.groupWarning) lines.push(`- 产品组告警：${env.groupWarning}`);
    else if (env.groupId) lines.push(`- 产品组：\`${env.groupId}\`（${GROUP_NAME}，selfServicePlanChange=true）`);
  }
  lines.push(
    "",
    "## Worker 回填口径",
    "",
    "- `wrangler.toml` 的 `[env.staging.vars]` / `[env.production.vars]`：`WAFFO_STORE_ID` 与 `WAFFO_PROD_BASIC_MONTHLY` / `WAFFO_PROD_BASIC_YEARLY` / `WAFFO_PROD_PRO_MONTHLY` / `WAFFO_PROD_PRO_YEARLY` 取上表对应环境的 id。",
    "- 商户号/私钥（test、live 各一套）为 secrets：`wrangler secret put` 注入，不入仓、不入 toml、不出现在本脚本。",
  );
  mkdirSync(PRODUCTS_MD_DIR, { recursive: true });
  writeFileSync(PRODUCTS_MD, lines.join("\n") + "\n");
  console.log(`products.md written: ${PRODUCTS_MD}`);
}

function printBackfill(test, live) {
  for (const env of [test, live]) {
    console.log(`\n== wrangler.toml 回填块（${env.envName}）==`);
    console.log(`WAFFO_STORE_ID = "${env.storeId}"`);
    for (const spec of SKU_SPECS) console.log(`${spec.envVar} = "${env.products[spec.tierId]}"`);
  }
  console.log("\n（secrets：商户号/私钥 test 与 live 各一套，wrangler secret put 注入，不入 toml、不入仓）");
}

async function main() {
  if (process.argv.includes("--register-webhook")) {
    needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
    const url = process.env.WAFFO_WEBHOOK_URL;
    if (!url || !/^https:\/\//.test(url)) {
      console.error("--register-webhook 需要 WAFFO_WEBHOOK_URL=https://<域名>/api/webhooks/waffo");
      process.exit(1);
    }
    const storeId = process.env.WAFFO_TEST_STORE_ID ?? process.env.WAFFO_STORE_ID ?? loadArchive().environments?.test?.store_id ?? null;
    if (!storeId) {
      console.error("missing store id: WAFFO_TEST_STORE_ID / WAFFO_STORE_ID 或 waffo-products.json 留档");
      process.exit(1);
    }
    const client = makeClient(TEST_CREDS);
    const { webhook } = await client.webhooks.add({
      storeId,
      channel: "http",
      url,
      events: WEBHOOK_EVENTS,
      testMode: true, // staging 沙箱；生产 webhook（https://hamfirst.com，testMode=false）由 Worker 接线 Task 统一注册
    });
    console.log(`webhook registered: id=${webhook.id} url=${url} testMode=true events=${WEBHOOK_EVENTS.length}`);
    return;
  }

  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  needCreds("live credentials: WAFFO_LIVE_MERCHANT_ID / WAFFO_LIVE_PRIVATE_KEY（兼容 WAFFO_MERCHANT_ID_LIVE / WAFFO_PRIVATE_KEY_LIVE）", LIVE_CREDS);

  const archive = loadArchive();
  const testPreferredStore = pickEnv("WAFFO_TEST_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.test?.store_id ?? null;
  const livePreferredStore = pickEnv("WAFFO_LIVE_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.live?.store_id ?? archive.environments?.test?.store_id ?? null;

  const test = await setupEnvironment("test", TEST_CREDS, testPreferredStore, archive.environments?.test?.products, archive.environments?.test?.group_id ?? null);
  const live = await setupEnvironment("live", LIVE_CREDS, livePreferredStore, archive.environments?.live?.products, archive.environments?.live?.group_id ?? null);

  const now = new Date().toISOString();
  writeFileSync(ARCHIVE, JSON.stringify({
    shipsite_project_id: SHIPSITE_PROJECT_ID,
    environments: {
      test: { store_id: test.storeId, products: test.products, group_id: test.groupId, group_name: GROUP_NAME },
      live: { store_id: live.storeId, products: live.products, group_id: live.groupId, group_name: GROUP_NAME },
    },
    created_at: archive.created_at ?? now,
    updated_at: now,
  }, null, 2) + "\n");
  console.log(`archive written: ${ARCHIVE}`);

  printComparison(test, live);
  writeProductsMd(test, live, now);
  printBackfill(test, live);
}

main().catch((e) => {
  console.error(e?.stack ?? e);
  process.exit(1);
});
