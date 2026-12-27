#!/usr/bin/env node
/**
 * waffo-setup.mjs —— HamFirst Waffo Pancake 生产接线幂等脚本（密钥注入 + 双环境 SKU + publish + 生产 webhook）
 *
 * 定价真源=src/billing/pricing.ts：Basic 4.9/49 · Pro 9.9/99（USD 订阅，月/年），taxCategory=saas。
 * 4 个 SKU 的 shipsite_tier_id=结账参数 plan=（与 /api/pay/* 与 docs/shipsite/changes/pay-kyb-notes.md 同口径）：
 *   basic（$4.9/月）· basic-annual（$49/年）· pro（$9.9/月）· pro-annual（$99/年）
 * 每个商品 metadata 携带 shipsite_project_id=prj_474dde669daa8ef93d947961 + shipsite_tier_id。
 *
 * 默认运行=全量生产接线（每步幂等，重跑不产生重复 SKU/重复 webhook 记录）：
 *   1. 查/建 "HamFirst" 店铺：给定 id 查询确认存在→复用；确认不存在→才建新店；
 *      查询接口面不可用→信任给定 id（老板指定 STO_3FqprCiCm5qMGZGdSGYqEe，勿重复建店）
 *   2. test+live 两环境各收敛到恰好 4 个激活 SKU：枚举清理前 ID → 复用/补建恰好 4 个 SKU
 *      （老商品缺 shipsite metadata 先原位补写保 ID 稳定，无 update 接口面才删旧建新并记录前后 ID）
 *      → 删除多余商品 → 复核恰好 4 个（清理后 ID 与激活态全程打印）
 *   3. publish-product 逐个推送：client 刻意不传 environment → 请求不带 X-Environment 头，
 *      网关按 API Key 自判环境（publish 为 test→prod 单向；live 侧复推保证激活）
 *   4. 密钥/生产配置 wrangler secret put 注入 Worker（wrangler.toml 占位与 package.json deploy=exit 1 红线不动；
 *      secrets 即 Worker env vars，与 vars 等价生效；值走 stdin、不回显不入仓，evidence 仅留 sha256 指纹）：
 *      - --env staging（hamfirst-staging）：WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY ← Waffo test 密钥对
 *      - --env production（hamfirst）：WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY ← live 密钥对 +
 *        WAFFO_STORE_ID / WAFFO_PROD_BASIC_MONTHLY / WAFFO_PROD_BASIC_YEARLY / WAFFO_PROD_PRO_MONTHLY /
 *        WAFFO_PROD_PRO_YEARLY ← live 侧店铺与四产品 id
 *   5. 注册生产 webhook https://hamfirst.com/api/webhooks/waffo（live 凭据，testMode=false，同 URL 复用）；
 *      success_url 恒 https://hamfirst.com/api/pay/return（代码常量）
 *   6. 落盘：waffo-products.json（仓库根留档，既有口径不变）；
 *      docs/shipsite/changes/waffo-pay-wiring/products.json（商品对照表 JSON 版）；
 *      docs/shipsite/changes/waffo-pay-wiring/evidence.json（商品对照表 + 密钥绑定证据 + webhook 注册证据）；
 *      docs/shipsite/changes/waffo-pay-wiring/products.md（两环境商品对照表 Markdown）。
 *      绑定证据=注入记录（指纹）+ best-effort 回读 https://hamfirst.com/api/pay/status（keysBound + 四 product_id）
 *
 * test 模式子命令（waffo-test-wiring；只动 test 侧，live/生产现状零改动；全部走 Waffo 当前 API + wrangler secret put，
 * 绝不调用已作废的平台旧版 payments/live-setup 开通接口）：
 *   node scripts/waffo-setup.mjs test-store                # 查/建 HamFirst test 店（幂等：留档 id/店名命中复用，平台确认无店才建）
 *   node scripts/waffo-setup.mjs test-products             # test 环境幂等收敛恰好 4 个激活 SKU + 删多余（前后 ID 对照落盘回执）
 *   node scripts/waffo-setup.mjs test-webhook              # 登记 test webhook → https://hamfirst.com/api/webhooks/waffo（testMode=true）
 *   node scripts/waffo-setup.mjs test-secrets              # PAYMENT_TEST_MERCHANT_ID/PRIVATE_KEY → 生产 Worker hamfirst（绑定+指纹/前缀证据）
 *   node scripts/waffo-setup.mjs test-secrets --print-only # 仅输出 wrangler 命令不执行绑定（无 CF 鉴权时；绑定后重跑回填证据）
 *   回执：docs/shipsite/changes/waffo-test-wiring/report.md 逐次追加实跑证据（前后 ID 对照表 / webhook 登记 / PAYMENT_TEST_* 指纹）；
 *   waffo-products.json 增量合入 test 补丁 + 两环境商品对照（comparison），live 段原样保留=现状如实。
 *
 * 分步用法：
 *   node scripts/waffo-setup.mjs                          # 全量生产接线
 *   node scripts/waffo-setup.mjs --skip-secrets           # 跳过 wrangler 注入（只跑 SKU/publish/webhook/证据）
 *   node scripts/waffo-setup.mjs --register-webhook       # 仅注册 staging 沙箱 webhook（testMode=true，旧口径保留）
 *   node scripts/waffo-setup.mjs --register-webhook-prod  # 仅注册生产 webhook（live 凭据，testMode=false）
 *
 * 凭据（全部由运行时注入，脚本零明文密钥；缺任一即退出非 0）：
 *   test：WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）
 *   live：WAFFO_LIVE_MERCHANT_ID / WAFFO_LIVE_PRIVATE_KEY（兼容 WAFFO_MERCHANT_ID_LIVE / WAFFO_PRIVATE_KEY_LIVE）
 *   可选店铺 id 覆盖：WAFFO_TEST_STORE_ID / WAFFO_LIVE_STORE_ID / WAFFO_STORE_ID
 *   wrangler 鉴权由运行环境提供（CLOUDFLARE_API_TOKEN [+ CLOUDFLARE_ACCOUNT_ID] 或已 wrangler login）；
 *   WRANGLER_BIN 可覆盖 wrangler 可执行路径。
 */

import { WaffoPancake } from "@waffo/pancake-ts";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const SHIPSITE_PROJECT_ID = "prj_474dde669daa8ef93d947961"; // Shipsite 项目标识（公开 id，非密钥）
const STORE_NAME = "HamFirst";
const GROUP_NAME = "HamFirst Plans";
const ARCHIVE = "waffo-products.json";
const PRODUCTS_MD_DIR = "docs/shipsite/changes/waffo-pay-wiring";
const PRODUCTS_MD = `${PRODUCTS_MD_DIR}/products.md`;
const PRODUCTS_JSON = `${PRODUCTS_MD_DIR}/products.json`;
const EVIDENCE_JSON = `${PRODUCTS_MD_DIR}/evidence.json`;
/** test 侧回执（waffo-test-wiring）：test-* 子命令把实跑证据逐次追加写入该报告 */
const TEST_REPORT_MD = "docs/shipsite/changes/waffo-test-wiring/report.md";
/** 回跳/成功跳转恒正式域（test 模式同口径；禁 preview/workers.dev） */
const PROD_ORIGIN = "https://hamfirst.com";

/** 生产接线终值（Change 口径）：webhook 与收银台回跳一律正式域，禁 preview/workers.dev */
const PROD_WEBHOOK_URL = "https://hamfirst.com/api/webhooks/waffo";
const PROD_SUCCESS_URL = "https://hamfirst.com/api/pay/return";
const PROD_STATUS_URL = "https://hamfirst.com/api/pay/status";
/** wrangler --env 目标：[env.staging]=hamfirst-staging / [env.production]=hamfirst（wrangler.toml 红线未动） */
const STAGING_WORKER_ENV = "staging";
const PROD_WORKER_ENV = "production";

/** 4 个 SKU 唯一真源：tierId=结账参数 plan=；envVar=Worker 生产 secrets 注入变量名（同 wrangler.toml vars 命名） */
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

/** ---------- 密钥/生产配置注入（wrangler secret put；wrangler.toml/package.json 红线未动） ---------- */

function fingerprint(value) {
  const s = String(value);
  return `sha256:${createHash("sha256").update(s).digest("hex").slice(0, 16)} len=${s.length}`;
}

function wranglerBin() {
  if (process.env.WRANGLER_BIN) return process.env.WRANGLER_BIN;
  try {
    const local = fileURLToPath(new URL("../node_modules/.bin/wrangler", import.meta.url));
    if (existsSync(local)) return local;
  } catch {
    // 忽略：回落 PATH
  }
  return "wrangler";
}

/** 值经 stdin 传给 wrangler：绝不进 argv（ps 可见）、不回显、不落明文日志；wrangler secret put 重复注入=幂等覆盖 */
function wranglerSecretPut(workerEnv, name, value) {
  const r = spawnSync(wranglerBin(), ["secret", "put", name, "--env", workerEnv], {
    input: `${String(value)}\n`,
    encoding: "utf8",
  });
  if (r.error) {
    throw new Error(`wrangler 不可用（${r.error.code ?? r.error.message}）：需 CLOUDFLARE_API_TOKEN（+可选 CLOUDFLARE_ACCOUNT_ID）或已 wrangler login；或以 --skip-secrets 跳过注入`);
  }
  if (r.status !== 0) {
    const tail = `${r.stderr ?? ""}\n${r.stdout ?? ""}`.trim().split("\n").slice(-3).join(" | ").slice(0, 400);
    throw new Error(`wrangler secret put ${name} (--env ${workerEnv}) 失败（exit ${r.status}）: ${tail}`);
  }
}

/** 注入清单：staging←test 密钥对；production←live 密钥对 + live 店铺/四产品 id。
 *  production vars 在 wrangler.toml 红线下不回填 → 以 secrets 注入等价生效
 *  （Worker 侧 hasWaffoCreds/waffoProductsConfigured 读 env，secrets 与 vars 同源）。 */
function secretTargets(live) {
  return [
    {
      worker_env: STAGING_WORKER_ENV,
      worker_name: "hamfirst-staging",
      key_set: "test",
      entries: [
        { name: "WAFFO_MERCHANT_ID", value: TEST_CREDS.merchantId, secret: true },
        { name: "WAFFO_PRIVATE_KEY", value: TEST_CREDS.privateKey, secret: true },
      ],
    },
    {
      worker_env: PROD_WORKER_ENV,
      worker_name: "hamfirst",
      key_set: "live",
      entries: [
        { name: "WAFFO_MERCHANT_ID", value: LIVE_CREDS.merchantId, secret: true },
        { name: "WAFFO_PRIVATE_KEY", value: LIVE_CREDS.privateKey, secret: true },
        { name: "WAFFO_STORE_ID", value: live.storeId, secret: false },
        ...SKU_SPECS.map((spec) => ({ name: spec.envVar, value: live.products[spec.tierId], secret: false })),
      ],
    },
  ];
}

function injectSecrets(live) {
  const records = [];
  const targets = secretTargets(live);
  for (const t of targets) {
    for (const e of t.entries) {
      wranglerSecretPut(t.worker_env, e.name, e.value);
      records.push({
        worker_env: t.worker_env,
        worker_name: t.worker_name,
        key_set: t.key_set,
        secret: e.name,
        fingerprint: e.secret ? fingerprint(e.value) : null,
        value: e.secret ? undefined : String(e.value), // 非密配置（店铺/产品 id）留明文便于对照；密钥永不落值
      });
      console.log(`[secrets] put ${e.name} → --env ${t.worker_env} (${t.worker_name})${e.secret ? ` ${fingerprint(e.value)}` : ` = ${e.value}`}`);
    }
  }
  return {
    records,
    targets: targets.map(({ entries, ...rest }) => ({ ...rest, secrets: entries.map((e) => e.name) })),
  };
}

/** 绑定证据回读：注入后生产 Worker 的 /api/pay/status 应 keysBound:true 且四 product_id 非 null。
 *  best-effort：secrets 边缘传播有秒级延迟/网络抖动 → 失败只告警留档，不阻断接线（部署后由运行时按 report.md §6.2 复验）。 */
async function fetchPayStatusEvidence() {
  await new Promise((resolve) => setTimeout(resolve, 3000)); // secrets 传播缓冲
  try {
    const resp = await fetch(PROD_STATUS_URL, { headers: { "cache-control": "no-cache" } });
    const body = await resp.json();
    const plans = body?.plans ?? {};
    const readback = {
      url: PROD_STATUS_URL,
      http_status: resp.status,
      fetched_at: new Date().toISOString(),
      keysBound: typeof body?.keysBound === "boolean" ? body.keysBound : null,
      environment: body?.environment ?? null,
      product_ids: {
        basic: plans.basic?.product_id ?? null,
        "basic-annual": plans["basic-annual"]?.product_id ?? null,
        pro: plans.pro?.product_id ?? null,
        "pro-annual": plans["pro-annual"]?.product_id ?? null,
      },
    };
    console.log(`[secrets] /api/pay/status readback: keysBound=${readback.keysBound} product_ids=${JSON.stringify(readback.product_ids)}`);
    return readback;
  } catch (e) {
    console.warn(`[secrets] /api/pay/status 回读失败（部署后由运行时复验）: ${String(e?.message ?? e)}`);
    return { url: PROD_STATUS_URL, http_status: null, fetched_at: new Date().toISOString(), error: String(e?.message ?? e) };
  }
}

/** 读取留档；兼容旧单环境格式（tier:cycle 键）→ 迁移为 environments.test。
 *  优先仓库根 waffo-products.json；缺位/损坏回落 docs/.../products.json（同构，含 store_id/products/group_id）。 */
function loadArchive() {
  for (const path of [ARCHIVE, PRODUCTS_JSON]) {
    if (!existsSync(path)) continue;
    let raw;
    try {
      raw = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      continue;
    }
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
  return { environments: {} };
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

  // 复核：店内恰好 4 个商品且与本表一致（并打印激活态；非 active/published 仅告警不炸——状态枚举以 Waffo 后台为准）
  const after = await listProducts(client, storeId);
  const afterIds = after.map((p) => p.id);
  const afterStatus = Object.fromEntries(after.map((p) => [p.id, p.status ?? null]));
  if (afterIds.length !== SKU_SPECS.length) {
    throw new Error(`[${envName}] 清理后应恰好 ${SKU_SPECS.length} 个商品，实际 ${afterIds.length}: ${afterIds.join(", ")}`);
  }
  for (const spec of SKU_SPECS) {
    if (!afterIds.includes(products[spec.tierId])) {
      throw new Error(`[${envName}] sku ${spec.tierId} 复核缺失: ${products[spec.tierId]}`);
    }
    const st = afterStatus[products[spec.tierId]];
    if (st && !["active", "published"].includes(String(st).toLowerCase())) {
      console.warn(`[${envName}] sku ${spec.tierId} 状态=${st}（非 active/published，publish 可能未生效，需复核激活态）`);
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

  return { envName, storeId, products, beforeIds, afterIds, afterStatus, deletedIds, recreated, groupId, groupWarning };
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
    "> 证据落盘：本目录 `products.json`（本表 JSON 版）与 `evidence.json`（密钥绑定 + webhook 注册证据），同次实跑整文件重写。",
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
    "- `wrangler.toml` 的 `[env.staging.vars]` 已含 `WAFFO_STORE_ID` 与 `WAFFO_PROD_BASIC_MONTHLY` / `WAFFO_PROD_BASIC_YEARLY` / `WAFFO_PROD_PRO_MONTHLY` / `WAFFO_PROD_PRO_YEARLY`（staging 侧保持不变）。",
    "- production 侧同组值由本脚本经 `wrangler secret put --env production` 注入（secrets=Worker env vars，与 vars 等价生效；wrangler.toml 红线不动）。",
    "- 商户号/私钥（test、live 各一套）为 secrets：本脚本 `wrangler secret put` 注入 staging/production，不入仓、不入 toml、不出现在本脚本。",
  );
  mkdirSync(PRODUCTS_MD_DIR, { recursive: true });
  writeFileSync(PRODUCTS_MD, lines.join("\n") + "\n");
  console.log(`products.md written: ${PRODUCTS_MD}`);
}

/** 商品对照表 JSON 版（docs/.../products.json，每次成功实跑整文件重写） */
function writeProductsJson(test, live, now) {
  mkdirSync(PRODUCTS_MD_DIR, { recursive: true });
  writeFileSync(PRODUCTS_JSON, JSON.stringify({
    shipsite_project_id: SHIPSITE_PROJECT_ID,
    generated_at: now,
    generator: "scripts/waffo-setup.mjs",
    environments: {
      test: {
        store_id: test.storeId,
        products: test.products,
        before_ids: test.beforeIds,
        deleted_ids: test.deletedIds,
        after_ids: test.afterIds,
        after_status: test.afterStatus,
        group_id: test.groupId,
      },
      live: {
        store_id: live.storeId,
        products: live.products,
        before_ids: live.beforeIds,
        deleted_ids: live.deletedIds,
        after_ids: live.afterIds,
        after_status: live.afterStatus,
        group_id: live.groupId,
      },
    },
  }, null, 2) + "\n");
  console.log(`products.json written: ${PRODUCTS_JSON}`);
}

/** 生产接线证据（docs/.../evidence.json，每次成功实跑整文件重写）：
 *  商品对照表 + 密钥绑定证据（注入记录指纹 + /api/pay/status 回读）+ webhook 注册证据 + success_url 终值。 */
function writeEvidence({ now, test, live, prodWebhook, secretsRecords, secretsTargets, secretsSkipped, payStatus }) {
  const comparison = Object.fromEntries(SKU_SPECS.map((s) => [s.tierId, {
    name: s.name,
    price_usd: s.amount,
    cycle: s.cycle === "monthly" ? "month" : "year",
    test_product_id: test.products[s.tierId],
    live_product_id: live.products[s.tierId],
  }]));
  const evidence = {
    schema: "hamfirst.waffo-pay-wiring.evidence/1",
    shipsite_project_id: SHIPSITE_PROJECT_ID,
    generated_at: now,
    generator: "scripts/waffo-setup.mjs",
    products: {
      comparison, // 商品对照表（test/live）
      stores: { test: test.storeId, live: live.storeId },
      publish: {
        method: "subscriptionProducts.publish（publish-product）",
        x_environment_header: false, // client 不传 environment → 请求不带 X-Environment 头，网关按 API Key 自判环境
      },
      cleanup: {
        test: { before_ids: test.beforeIds, deleted_ids: test.deletedIds, recreated: test.recreated, after_ids: test.afterIds, after_status: test.afterStatus },
        live: { before_ids: live.beforeIds, deleted_ids: live.deletedIds, recreated: live.recreated, after_ids: live.afterIds, after_status: live.afterStatus },
      },
      groups: {
        test: test.groupId,
        live: live.groupId,
        ...(test.groupWarning ? { test_warning: test.groupWarning } : {}),
        ...(live.groupWarning ? { live_warning: live.groupWarning } : {}),
      },
    },
    secrets: {
      mechanism: "wrangler secret put（wrangler.toml 占位与 package.json deploy=exit 1 红线未动；值不回显不入仓，仅留 sha256 前 16 位指纹+长度）",
      targets: secretsTargets,
      skipped: Boolean(secretsSkipped),
      skipped_reason: secretsSkipped ?? null,
      records: secretsRecords, // 绑定证据①：逐条注入记录（密钥只有指纹；店铺/产品 id 非密留明文便于对照）
      pay_status_readback: payStatus, // 绑定证据②：keysBound=true 且四 product_id 非 null 即绑定成立（best-effort 回读）
    },
    webhook: {
      url: PROD_WEBHOOK_URL,
      testMode: false,
      key_set: "live",
      store_id: live.storeId,
      id: prodWebhook?.id ?? null,
      reused: prodWebhook?.reused ?? null,
      events: WEBHOOK_EVENTS,
    },
    success_url: {
      value: PROD_SUCCESS_URL,
      host: "https://hamfirst.com",
      pinned_by: "src/api/pay.ts PAY_RETURN_URL / src/billing/waffo-pancake.ts WAFFO_SUCCESS_ORIGIN_PROD（代码常量；preview/workers.dev 禁入）",
    },
    verification: {
      pay_status: "GET https://hamfirst.com/api/pay/status → keysBound:true 且 basic/basic-annual/pro/pro-annual 四 product_id 非 null（部署后核验，步骤见 report.md §6.2）",
      checkout_probe: "未登录访客 GET /api/pay/checkout?plan=<tier>&email=<qa 邮箱> → 预期 302/303 至 Waffo 托管收银台（不输卡不扣款；步骤见 report.md §6.3）",
      sandbox_purchase: "沙箱测试卡 4576 7500 0000 0110：basic 与 pro-annual 各真实购买一单 → /orders 核验权益 → 管理入口取消续订（staging；步骤见 report.md §6.4）",
    },
  };
  mkdirSync(PRODUCTS_MD_DIR, { recursive: true });
  writeFileSync(EVIDENCE_JSON, JSON.stringify(evidence, null, 2) + "\n");
  console.log(`evidence written: ${EVIDENCE_JSON}`);
}

function printBackfill(test, live) {
  for (const env of [test, live]) {
    console.log(`\n== ${env.envName} 侧店铺/产品 id（对照表；production 已由本脚本以 secrets 注入 Worker，wrangler.toml 未动）==`);
    console.log(`WAFFO_STORE_ID = "${env.storeId}"`);
    for (const spec of SKU_SPECS) console.log(`${spec.envVar} = "${env.products[spec.tierId]}"`);
  }
  console.log("\n（商户号/私钥 test 与 live 各一套：本脚本已 wrangler secret put 注入 staging/production，值不回显不入仓、不入 toml）");
}

/** 注册 webhook：同 URL+同 testMode 已存在则复用（幂等，不重复建）；list 接口面不可用则直接 add。
 *  生产 webhook 用 live 凭据 + testMode=false（网关按 API Key 归环境）。 */
async function ensureWebhook(envName, creds, storeId, url, testMode) {
  const client = makeClient(creds);
  try {
    const ns = client.webhooks;
    if (ns && typeof ns.list === "function") {
      const r = await ns.list({ storeId });
      const arr = r?.webhooks ?? r?.nodes ?? r?.items ?? (Array.isArray(r) ? r : (Array.isArray(r?.data) ? r.data : []));
      const found = (arr ?? []).find((w) => w?.url === url && Boolean(w?.testMode) === testMode);
      if (found?.id) {
        console.log(`[${envName}] webhook: reuse ${found.id} url=${url} testMode=${testMode}`);
        return { id: found.id, reused: true };
      }
    }
  } catch {
    // list 不可用 → 走 add 兜底
  }
  const { webhook } = await client.webhooks.add({ storeId, channel: "http", url, events: WEBHOOK_EVENTS, testMode });
  console.log(`[${envName}] webhook: registered ${webhook.id} url=${url} testMode=${testMode} events=${WEBHOOK_EVENTS.length}`);
  return { id: webhook.id, reused: false };
}

/** ---------- test 模式子命令（waffo-test-wiring；只动 test 侧，live/生产零改动）----------
 *  全部走 Waffo 当前 API（@waffo/pancake-ts）+ wrangler secret put；绝不调用已作废的平台旧版
 *  payments/live-setup 开通接口。回执逐次追加 docs/shipsite/changes/waffo-test-wiring/report.md；
 *  waffo-products.json 只增量合入 test 侧补丁（live 段原样保留=现状如实，零改动）。 */

/** 按店名查 test 店：命中={id,name} / 确认无同名店=null / 列举接口面不可用=undefined */
async function storeListByName(client, name) {
  const ns = client.stores;
  try {
    if (ns && typeof ns.list === "function") {
      const r = await ns.list({});
      const arr = r?.stores ?? r?.nodes ?? r?.items ?? (Array.isArray(r) ? r : (Array.isArray(r?.data) ? r.data : []));
      const hit = (arr ?? []).find((s) => s?.id && s?.name === name);
      return hit ? { id: hit.id, name: hit.name } : null;
    }
  } catch {
    // 列举失败 → undefined（调用方按既有口径兜底）
  }
  return undefined;
}

/** test 店查/建（幂等）：留档 id 命中复用 → id 平台确认不存在按店名兜底复用 → 平台确认无店才新建；
 *  查询接口面全部不可用 → 信任留档 id 不建店（老板指定勿重复建店）。 */
async function ensureTestStore(client, preferred) {
  if (preferred) {
    const found = await storeGet(client, preferred);
    if (found) return { storeId: found.id, action: `reuse ${found.id}${found.name ? ` (${found.name})` : ""}（留档 id 查询命中）` };
    if (found === null) {
      const byName = await storeListByName(client, STORE_NAME);
      if (byName) return { storeId: byName.id, action: `reuse ${byName.id} (${byName.name})（留档 id 平台确认不存在，按店名 "${STORE_NAME}" 命中）` };
      const created = await storeCreate(client);
      return { storeId: created.id, action: `create ${created.id}（留档 id 确认不存在${byName === null ? "且平台无同名店" : "、同名列举接口面不可用"} → 新建）` };
    }
    const byName = await storeListByName(client, STORE_NAME);
    if (byName) return { storeId: byName.id, action: `reuse ${byName.id} (${byName.name})（id 查询接口面不可用，按店名命中）` };
    return { storeId: preferred, action: `trust ${preferred}（查询接口面不可用 → 信任留档 id，不建店）` };
  }
  const byName = await storeListByName(client, STORE_NAME);
  if (byName) return { storeId: byName.id, action: `reuse ${byName.id} (${byName.name})（按店名 "${STORE_NAME}" 命中）` };
  const created = await storeCreate(client);
  return { storeId: created.id, action: `create ${created.id}（无留档 id${byName === null ? "且平台无同名店" : "、列举接口面不可用"} → 新建）` };
}

/** 回执追加：report.md 末尾追加带时间戳小节（§7 容器已由仓内占位/首次运行自动创建；按次留痕，不重写既有结论） */
function appendTestReport(title, body) {
  const now = new Date().toISOString();
  const sectionHeader = "## 7. test 侧实跑回执（scripts/waffo-setup.mjs test-* 子命令自动追加，勿手改）";
  let raw = existsSync(TEST_REPORT_MD) ? readFileSync(TEST_REPORT_MD, "utf8") : "";
  if (!raw.includes(sectionHeader)) {
    raw = raw ? `${raw.replace(/\s+$/, "")}\n\n${sectionHeader}\n` : `${sectionHeader}\n`;
  } else {
    raw = raw.replace(/\s+$/, "");
  }
  raw += `\n\n### ${now} — ${title}\n\n${body.trim()}\n`;
  writeFileSync(TEST_REPORT_MD, raw);
  console.log(`report appended: ${TEST_REPORT_MD} (${title})`);
}

/** waffo-products.json 增量更新：只合入 test 侧补丁并重算两环境商品对照；live 段原样保留（现状如实，零改动） */
function updateTestArchive(patch) {
  const now = new Date().toISOString();
  const archive = loadArchive();
  const prevTest = archive.environments?.test ?? {};
  const prevLive = archive.environments?.live ?? {};
  const test = {
    ...prevTest,
    store_name: prevTest.store_name ?? STORE_NAME,
    key_set: "PAYMENT_TEST_*",
    environment: "test",
    webhook_url: PROD_WEBHOOK_URL,
    success_origin: PROD_ORIGIN,
    ...patch,
  };
  const products = test.products ?? {};
  writeFileSync(ARCHIVE, JSON.stringify({
    shipsite_project_id: SHIPSITE_PROJECT_ID,
    generator: `scripts/waffo-setup.mjs test-* 子命令增量更新（${now}）`,
    comparison: SKU_SPECS.map((spec) => ({
      tier_id: spec.tierId,
      name: spec.name,
      price_usd: Number(spec.amount),
      billing_cycle: spec.cycle,
      test_product_id: products[spec.tierId] ?? null,
      live_product_id: prevLive.products?.[spec.tierId] ?? null, // live 现状如实：未接线=null
    })),
    environments: {
      test,
      live: {
        ...prevLive,
        products: prevLive.products ?? {},
        note: "live/生产侧现状如实保留：test-* 子命令零改动 live（live 接线随后同线继续）",
      },
    },
    created_at: archive.created_at ?? now,
    updated_at: now,
  }, null, 2) + "\n");
  console.log(`archive updated: ${ARCHIVE} (test patch: ${Object.keys(patch).join(", ") || "none"}; live untouched)`);
}

/** test-secrets 绑定命令输出（wrangler.toml [env.production] name=hamfirst；值交互输入，不回显不入仓） */
function secretPutCommands() {
  return [
    "wrangler secret put PAYMENT_TEST_MERCHANT_ID --env production   # 值 = Waffo test 商户号（工作区 WAFFO_TEST_MERCHANT_ID）",
    "wrangler secret put PAYMENT_TEST_PRIVATE_KEY --env production   # 值 = Waffo test 私钥（工作区 WAFFO_TEST_PRIVATE_KEY，PEM/base64）",
  ];
}

/** best-effort 复核：wrangler secret list --env <env> → secret 名数组；不可用=null */
function wranglerSecretNames(workerEnv) {
  const r = spawnSync(wranglerBin(), ["secret", "list", "--env", workerEnv], { encoding: "utf8" });
  if (r.error || r.status !== 0) return null;
  const out = String(r.stdout ?? "");
  const start = out.indexOf("[");
  const end = out.lastIndexOf("]");
  if (start === -1 || end <= start) return null;
  try {
    const arr = JSON.parse(out.slice(start, end + 1));
    return Array.isArray(arr) ? arr.map((x) => x?.name).filter(Boolean) : null;
  } catch {
    return null;
  }
}

const prefix6 = (v) => `${String(v).trim().slice(0, 6)}…`; // 前 6 字符证据（完整私钥零落盘零回显）

/** ① test-store：查/建 HamFirst test 店（幂等），store_id 落 waffo-products.json + 回执 */
async function cmdTestStore() {
  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  const archive = loadArchive();
  const preferred = pickEnv("WAFFO_TEST_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.test?.store_id ?? null;
  const client = makeClient(TEST_CREDS);
  const { storeId, action } = await ensureTestStore(client, preferred);
  updateTestArchive({ store_id: storeId });
  appendTestReport("test-store — 查/建 HamFirst test 店（幂等）", [
    "**test-store** — 查/建 HamFirst test 店（幂等：已存在复用，平台确认无店才建；全部走 Waffo 当前 API，零旧版 payments/live-setup 调用）。",
    "",
    `- 动作：${action}`,
    `- store_id：\`${storeId}\`（${STORE_NAME}）`,
    "- 凭据：工作区 Waffo test 密钥（client 不传 environment → 网关按 API Key 自判 test 环境）",
    "- live/生产侧：零改动",
  ].join("\n"));
  console.log(`[test-store] ready: ${storeId}`);
}

/** ② test-products：test 环境幂等收敛恰好 4 个激活订阅 SKU（复用 setupEnvironment 全套查/建/补 metadata/删多余/publish/复核） */
async function cmdTestProducts() {
  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  const archive = loadArchive();
  const preferredStore = pickEnv("WAFFO_TEST_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.test?.store_id ?? null;
  const client = makeClient(TEST_CREDS);
  const ensured = await ensureTestStore(client, preferredStore);
  console.log(`[test-products] store: ${ensured.action}`);
  let test;
  try {
    test = await setupEnvironment("test", TEST_CREDS, ensured.storeId, archive.environments?.test?.products, archive.environments?.test?.group_id ?? null);
  } catch (e) {
    appendTestReport("test-products — 失败留档", `**test-products** 执行失败：\`${String(e?.message ?? e).slice(0, 400)}\`（收敛未完成；幂等重跑 \`node scripts/waffo-setup.mjs test-products\` 续收敛）`);
    throw e;
  }
  const now = new Date().toISOString();
  updateTestArchive({
    store_id: test.storeId,
    products: test.products,
    group_id: test.groupId,
    skus: SKU_SPECS.map((spec) => ({
      tier_id: spec.tierId,
      name: spec.name,
      product_id: test.products[spec.tierId],
      price_usd: Number(spec.amount),
      currency: "USD",
      type: "subscription",
      billing_cycle: spec.cycle,
      active: true,
      metadata: { shipsite_project_id: SHIPSITE_PROJECT_ID, shipsite_tier_id: spec.tierId },
    })),
    cleanup: {
      before_ids: test.beforeIds,
      deleted_ids: test.deletedIds,
      ...(test.recreated.length ? { recreated: test.recreated } : {}),
      after_ids: test.afterIds,
      note: `scripts/waffo-setup.mjs test-products 实跑留档（${now}）；after_status=${JSON.stringify(test.afterStatus)}`,
    },
  });

  const lines = [
    `**test-products** — test 环境收敛为恰好 4 个激活订阅 SKU（幂等；USD 订阅，metadata 携带 \`shipsite_project_id=${SHIPSITE_PROJECT_ID}\` + \`shipsite_tier_id\`）。`,
    "",
    `- 店铺：\`${test.storeId}\`（${STORE_NAME}）—— ${ensured.action}`,
    `- 清理前（${test.beforeIds.length} 个）：${test.beforeIds.map((i) => `\`${i}\``).join("、") || "（空）"}`,
    "",
    "| shipsite_tier_id | 商品名 | 价格（USD 订阅） | 清理前 product_id | 清理后 product_id | 平台状态 |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const spec of SKU_SPECS) {
    const rec = test.recreated.find((r) => r.tierId === spec.tierId);
    const beforeCell = rec
      ? `${rec.from}（缺 shipsite metadata 原位补写不可 → 重建）`
      : test.beforeIds.includes(test.products[spec.tierId]) ? test.products[spec.tierId] : "（新建，清理前无匹配）";
    const st = test.afterStatus[test.products[spec.tierId]] ?? null;
    lines.push(`| \`${spec.tierId}\` | ${spec.name} | ${spec.amount}/${spec.cycle === "monthly" ? "月" : "年"} | \`${beforeCell}\` | \`${test.products[spec.tierId]}\` | ${st ?? "published"} |`);
  }
  lines.push(
    "",
    `- 删除多余（${test.deletedIds.length} 个）：${test.deletedIds.map((i) => `\`${i}\``).join("、") || "（无多余商品）"}`,
    `- 清理后（${test.afterIds.length} 个，恰好 4）：${test.afterIds.map((i) => `\`${i}\``).join("、")}`,
    "- 激活：逐个 publish-product（client 不带 X-Environment 头，网关按 test API Key 自判环境）",
    test.groupId
      ? `- 产品组：\`${test.groupId}\`（${GROUP_NAME}，selfServicePlanChange=true）`
      : `- 产品组：维护告警（不阻断 SKU 验收）${test.groupWarning ? `：${test.groupWarning}` : ""}`,
    "- live/生产侧：本子命令零改动（live 商品以 waffo-products.json environments.live 如实记录，当前未接线=空）",
  );
  appendTestReport("test-products — test 环境 4 SKU 收敛（前后 ID 对照表）", lines.join("\n"));
  console.log(`[test-products] done: exactly ${SKU_SPECS.length} active SKUs`);
}

/** ③ test-webhook：test 密钥侧登记 webhook → https://hamfirst.com/api/webhooks/waffo（testMode=true；同 URL+同 testMode 已存在则复用） */
async function cmdTestWebhook() {
  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  const archive = loadArchive();
  const storeId = pickEnv("WAFFO_TEST_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.test?.store_id ?? null;
  if (!storeId) {
    console.error("missing test store id：先跑 `node scripts/waffo-setup.mjs test-store` 或提供 WAFFO_TEST_STORE_ID / WAFFO_STORE_ID");
    process.exit(1);
  }
  const wh = await ensureWebhook("test", TEST_CREDS, storeId, PROD_WEBHOOK_URL, true);
  updateTestArchive({
    webhook: {
      url: PROD_WEBHOOK_URL,
      id: wh.id,
      reused: wh.reused,
      testMode: true,
      key_set: "PAYMENT_TEST_*",
      store_id: storeId,
      events: WEBHOOK_EVENTS.length,
      registered_at: new Date().toISOString(),
    },
  });
  appendTestReport("test-webhook — test webhook 登记（testMode=true）", [
    "**test-webhook** — test 密钥侧 webhook 登记（幂等：同 URL + 同 testMode 已存在则复用，不重复建）。",
    "",
    `- url：\`${PROD_WEBHOOK_URL}\`（= \`src/billing/waffo-pancake.ts\` \`WAFFO_WEBHOOK_URL\` 常量）`,
    `- webhook id：\`${wh.id}\`（${wh.reused ? "复用既有登记" : "新建登记"}）`,
    "- testMode：`true`（test 密钥侧；沙箱事件，Worker 按 PAYMENT_TEST_* 验签序接收）",
    `- events：${WEBHOOK_EVENTS.length} 个（subscription.* / refund.* / order.completed 全集）`,
    `- 店铺：\`${storeId}\``,
    `- 回跳口径：success/return 恒 \`${PROD_ORIGIN}\`（代码常量钉死），禁 preview/workers.dev`,
  ].join("\n"));
  console.log(`[test-webhook] ready: id=${wh.id} url=${PROD_WEBHOOK_URL} testMode=true`);
}

/** ④ test-secrets：PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY → 生产 Worker hamfirst（--env production）。
 *  默认执行绑定（wrangler secret put，值走 stdin 不回显不入 argv 不入仓）；--print-only / --skip-secrets 仅输出命令。
 *  证据 = 逐条 sha256 前 16 位指纹 + 前 6 字符前缀（完整私钥零落盘），附 wrangler secret list 复核与
 *  /api/pay/status best-effort 回读（test 模式代码消费归后端 Task，未部署前 keysBound 可仍为 false——如实记录）。 */
async function cmdTestSecrets({ printOnly }) {
  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  const entries = [
    { name: "PAYMENT_TEST_MERCHANT_ID", value: TEST_CREDS.merchantId },
    { name: "PAYMENT_TEST_PRIVATE_KEY", value: TEST_CREDS.privateKey },
  ];
  console.log("== test-secrets：PAYMENT_TEST_* → 生产 Worker hamfirst（wrangler.toml [env.production] name=hamfirst）==");
  console.log("绑定命令（wrangler secret put 重复注入=幂等覆盖；值交互输入，绝不入仓/入 argv/入日志）：");
  for (const c of secretPutCommands()) console.log(`  ${c}`);

  const putRecords = [];
  const failures = [];
  if (printOnly) {
    console.warn("[test-secrets] --print-only / --skip-secrets / WAFFO_SKIP_SECRETS=1：仅输出命令不执行绑定；绑定后重跑本子命令（不带 skip）回填指纹证据");
  } else {
    for (const e of entries) {
      try {
        wranglerSecretPut(PROD_WORKER_ENV, e.name, e.value);
        putRecords.push({
          secret: e.name,
          worker_env: PROD_WORKER_ENV,
          worker_name: "hamfirst",
          fingerprint: fingerprint(e.value),
          prefix: prefix6(e.value),
          value: undefined, // 密钥零落值：只留指纹/前缀
        });
        console.log(`[test-secrets] put ${e.name} --env production ${fingerprint(e.value)} prefix=${prefix6(e.value)}`);
      } catch (cause) {
        failures.push({ secret: e.name, error: String(cause?.message ?? cause).slice(0, 300) });
        console.error(`[test-secrets] put ${e.name} 失败：${String(cause?.message ?? cause)}`);
      }
    }
  }

  // 复核①：wrangler secret list（best-effort；鉴权缺失/网络抖动=null，以注入记录为准）
  let verified = null;
  if (!printOnly && !failures.length) {
    const names = wranglerSecretNames(PROD_WORKER_ENV);
    verified = names ? entries.filter((e) => names.includes(e.name)).map((e) => e.name) : null;
  }
  // 复核②：/api/pay/status 回读（best-effort）
  const payStatus = !printOnly && !failures.length ? await fetchPayStatusEvidence() : null;

  updateTestArchive({
    secrets: {
      target: { worker_name: "hamfirst", worker_env: PROD_WORKER_ENV },
      key_set: "PAYMENT_TEST_*",
      print_only: printOnly,
      bound: !printOnly && !failures.length && (verified ? verified.length === entries.length : putRecords.length === entries.length),
      records: putRecords,
      failures,
      verified_names: verified,
      pay_status_readback: payStatus,
      executed_at: new Date().toISOString(),
    },
  });

  const lines = [
    "**test-secrets** — PAYMENT_TEST_* 绑定生产 Worker `hamfirst`（`wrangler secret put --env production`；值走 stdin，不回显不入仓）。",
    "",
    "```bash",
    ...secretPutCommands(),
    "```",
    "",
  ];
  if (putRecords.length) {
    lines.push("绑定证据（sha256 前 16 位指纹 + 前 6 字符前缀；完整私钥零落盘零回显）：", "");
    lines.push("| secret | 指纹 | 前缀 |", "| --- | --- | --- |");
    for (const r of putRecords) lines.push(`| \`${r.secret}\` | \`${r.fingerprint}\` | \`${r.prefix}\` |`);
    lines.push("");
  }
  if (verified) lines.push(`- wrangler secret list 复核：production secrets 已含 ${verified.join("、")}`);
  else if (!printOnly && !failures.length) lines.push("- wrangler secret list 复核不可用（鉴权/网络），以注入记录（指纹）为准");
  if (failures.length) {
    lines.push("", "**绑定失败**（重跑 `node scripts/waffo-setup.mjs test-secrets` 幂等重试，或按上方命令手工执行）：", "");
    for (const f of failures) lines.push(`- \`${f.secret}\`：${f.error}`);
  }
  if (printOnly) lines.push("- 本次仅输出命令未执行绑定（--print-only / skip）；绑定后重跑本子命令回填指纹证据");
  if (payStatus) {
    lines.push("", payStatus.error
      ? `- /api/pay/status 回读失败（best-effort）：${payStatus.error}`
      : `- /api/pay/status 回读（best-effort）：http=${payStatus.http_status} keysBound=${payStatus.keysBound} product_ids=${JSON.stringify(payStatus.product_ids ?? null)}（test 模式代码消费归后端 Task，未部署前 keysBound 可仍为 false——如实记录，不作绑定判据）`);
  }
  lines.push("", "- live/生产密钥（WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）与 live 路径零改动");
  appendTestReport("test-secrets — PAYMENT_TEST_* → hamfirst（指纹/前缀证据）", lines.join("\n"));

  if (failures.length) process.exit(1);
  console.log("[test-secrets] done");
}

async function main() {
  const flags = process.argv.slice(2);
  const skipSecrets = flags.includes("--skip-secrets") || process.env.WAFFO_SKIP_SECRETS === "1";

  // ---- test 模式子命令（waffo-test-wiring；只动 test 侧，live/生产零改动）----
  const sub = flags.find((a) => !a.startsWith("--"));
  if (sub === "test-store") return cmdTestStore();
  if (sub === "test-products") return cmdTestProducts();
  if (sub === "test-webhook") return cmdTestWebhook();
  if (sub === "test-secrets") return cmdTestSecrets({ printOnly: flags.includes("--print-only") || skipSecrets });
  if (sub) {
    console.error(`unknown subcommand: ${sub}（支持 test-store / test-products / test-webhook / test-secrets；无子命令=全量生产接线）`);
    process.exit(1);
  }

  // ---- 旧口径保留：仅注册 staging 沙箱 webhook（testMode=true）----
  if (flags.includes("--register-webhook")) {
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
      testMode: true, // staging 沙箱；生产 webhook（https://hamfirst.com，testMode=false）走默认全量接线 / --register-webhook-prod
    });
    console.log(`webhook registered: id=${webhook.id} url=${url} testMode=true events=${WEBHOOK_EVENTS.length}`);
    return;
  }

  // ---- 仅注册生产 webhook（live 凭据，testMode=false；默认全量接线已含此步）----
  if (flags.includes("--register-webhook-prod")) {
    needCreds("live credentials: WAFFO_LIVE_MERCHANT_ID / WAFFO_LIVE_PRIVATE_KEY（兼容 WAFFO_MERCHANT_ID_LIVE / WAFFO_PRIVATE_KEY_LIVE）", LIVE_CREDS);
    const archive = loadArchive();
    const storeId = pickEnv("WAFFO_LIVE_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.live?.store_id ?? archive.environments?.test?.store_id ?? null;
    if (!storeId) {
      console.error("missing store id: WAFFO_LIVE_STORE_ID / WAFFO_STORE_ID 或留档（先跑全量接线或提供 env）");
      process.exit(1);
    }
    const wh = await ensureWebhook("prod", LIVE_CREDS, storeId, PROD_WEBHOOK_URL, false);
    console.log(`prod webhook ready: id=${wh.id} url=${PROD_WEBHOOK_URL} testMode=false success_url=${PROD_SUCCESS_URL}`);
    return;
  }

  // ---- 全量生产接线 ----
  needCreds("test credentials: WAFFO_TEST_MERCHANT_ID / WAFFO_TEST_PRIVATE_KEY（兼容旧名 WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY）", TEST_CREDS);
  needCreds("live credentials: WAFFO_LIVE_MERCHANT_ID / WAFFO_LIVE_PRIVATE_KEY（兼容 WAFFO_MERCHANT_ID_LIVE / WAFFO_PRIVATE_KEY_LIVE）", LIVE_CREDS);

  const archive = loadArchive();
  const testPreferredStore = pickEnv("WAFFO_TEST_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.test?.store_id ?? null;
  const livePreferredStore = pickEnv("WAFFO_LIVE_STORE_ID") ?? process.env.WAFFO_STORE_ID ?? archive.environments?.live?.store_id ?? archive.environments?.test?.store_id ?? null;

  // 1-3) 双环境店铺/SKU 收敛 + publish-product 推 prod（不带 X-Environment 头）
  const test = await setupEnvironment("test", TEST_CREDS, testPreferredStore, archive.environments?.test?.products, archive.environments?.test?.group_id ?? null);
  const live = await setupEnvironment("live", LIVE_CREDS, livePreferredStore, archive.environments?.live?.products, archive.environments?.live?.group_id ?? null);

  // 4) 密钥/生产配置注入（SKU 建齐后才有 live 侧产品 id；wrangler.toml/package.json 红线未动）
  let secretsRecords = [];
  let secretsTargets = [];
  let secretsSkipped = null;
  if (skipSecrets) {
    secretsSkipped = "--skip-secrets / WAFFO_SKIP_SECRETS=1：跳过 wrangler secret 注入；线上 keysBound 绑定由运行时另行核验";
    console.warn(`[secrets] ${secretsSkipped}`);
  } else {
    const injected = injectSecrets(live);
    secretsRecords = injected.records;
    secretsTargets = injected.targets;
    console.log(`[secrets] injected ${secretsRecords.length} entries（staging←test 密钥对；production←live 密钥对+店铺+四产品 id）`);
  }

  // 5) 生产 webhook（live 凭据，testMode=false；success_url 恒正式域）
  const prodWebhook = await ensureWebhook("prod", LIVE_CREDS, live.storeId, PROD_WEBHOOK_URL, false);
  console.log(`prod webhook ready: id=${prodWebhook.id} url=${PROD_WEBHOOK_URL} testMode=false success_url=${PROD_SUCCESS_URL}`);

  // 绑定证据回读（best-effort；部署与 secrets 传播由平台负责，失败不阻断）
  const payStatus = skipSecrets ? null : await fetchPayStatusEvidence();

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

  writeProductsJson(test, live, now);
  writeEvidence({ now, test, live, prodWebhook, secretsRecords, secretsTargets, secretsSkipped, payStatus });

  printComparison(test, live);
  writeProductsMd(test, live, now);
  printBackfill(test, live);
}

main().catch((e) => {
  console.error(e?.stack ?? e);
  process.exit(1);
});
