/** R17.8 单测 — 支付按钮按真实可用通道显隐（前端 fetchBillingMethods ↔ 后端 GET /api/billing/methods）
 * 背景（老板令「Waffo 晚点再做」）：生产 PayPal/Waffo 凭据都没放，Pay with card 钮上线即 501。
 * 覆盖：① fetchBillingMethods 请求口径（GET /api/billing/methods，无请求体）与 {paypal, waffo} 解析；
 *       ② 任何异常（非 2xx / 断网 / 响应体不是两个布尔 / HTML 错误页）→ 两个都 false；
 *       ③ 超时 2s → abort → 两个都 false（钱的入口宁可少显示）；
 *       ④ 三态归约：请求中 loading / 双 false closed / 其余 ready；
 *       ⑤ 闭环：付款页诚实面板的邮箱收集 source 被现网真后端 handleWaitlist 接受（201 落库）；
 *       ⑥ 源码守卫：付款页 PayPal 钮与 Pay with card 钮各自独立显隐，卡入口合规小字只随卡钮出现，
 *          closed 态不渲染任何支付按钮，按钮只存在于付款页。
 * 纪律：不触网——globalThis.fetch 打桩；DB/KV 用最小内存假件，不碰真 D1。
 * 运行：npx tsx --test tests/billing-methods-client.test.ts（或 scripts/unit-test.sh 全量）。
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  BILLING_METHODS_TIMEOUT_MS,
  NO_BILLING_METHODS,
  checkoutPaymentView,
  fetchBillingMethods,
  parseBillingMethods,
} from "../web/src/lib/session";
import { handleWaitlist } from "../src/waitlist";
import type { Env } from "../src/common";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const BOTH = { paypal: true, waffo: true };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("① 请求口径：GET /api/billing/methods、无请求体、带 Accept；{paypal,waffo} 原样解析", async () => {
  const calls: { url: string; method?: string; body?: unknown; accept?: string | null }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method,
      body: init?.body,
      accept: new Headers(init?.headers).get("accept"),
    });
    return json(BOTH);
  }) as typeof fetch;
  assert.deepEqual(await fetchBillingMethods(), BOTH);
  assert.equal(calls.length, 1, "恰好一次请求");
  assert.equal(calls[0].url, "/api/billing/methods", "端点逐字（契约字段名 paypal/waffo）");
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].body, undefined, "只读探测，不带请求体");
  assert.equal(calls[0].accept, "application/json");
});

test("② 单通道 enabled 原样透传（仅 PayPal / 仅卡）", async () => {
  for (const m of [{ paypal: true, waffo: false }, { paypal: false, waffo: true }]) {
    globalThis.fetch = (async () => json(m)) as typeof fetch;
    assert.deepEqual(await fetchBillingMethods(), m);
  }
});

test("② 非 2xx（404 未合入 / 500 / 501）→ 两个都 false", async () => {
  for (const status of [404, 500, 501, 503]) {
    globalThis.fetch = (async () => json({ error: { code: "NOT_READY" } }, status)) as typeof fetch;
    assert.deepEqual(await fetchBillingMethods(), NO_BILLING_METHODS, `status ${status}`);
  }
});

test("② 响应体形状不对（缺字段 / 字符串 true / null / 数组 / HTML 错误页）→ 两个都 false", async () => {
  for (const body of [{ paypal: true }, { paypal: "true", waffo: "false" }, { paypal: 1, waffo: 0 }, null, [], "ok"]) {
    assert.deepEqual(parseBillingMethods(body), NO_BILLING_METHODS, JSON.stringify(body));
  }
  globalThis.fetch = (async () =>
    new Response("<html>bad gateway</html>", { status: 200, headers: { "content-type": "text/html" } })) as typeof fetch;
  assert.deepEqual(await fetchBillingMethods(), NO_BILLING_METHODS, "200 但非 JSON → false");
});

test("② 断网 / 无后端（静态预览）→ 两个都 false，不抛错", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  assert.deepEqual(await fetchBillingMethods(), NO_BILLING_METHODS);
});

test("③ 超时 2s：请求挂着不回 → abort → 两个都 false（不亮死按钮）", async (t) => {
  assert.equal(BILLING_METHODS_TIMEOUT_MS, 2000, "任务卡口径 2s");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let signal: AbortSignal | undefined;
  let settled: unknown = "pending";
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      signal = init?.signal ?? undefined;
      signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as typeof fetch;
  const p = fetchBillingMethods().then((m) => {
    settled = m;
    return m;
  });
  await Promise.resolve();
  t.mock.timers.tick(BILLING_METHODS_TIMEOUT_MS - 500);
  assert.equal(settled, "pending", "1.5s 时仍在等（未提前放弃）");
  t.mock.timers.tick(500);
  await p;
  assert.equal(signal?.aborted, true, "到点 abort");
  assert.deepEqual(settled, NO_BILLING_METHODS);
});

test("④ 三态归约：undefined→loading；双 false→closed；任一 true→ready", () => {
  assert.equal(checkoutPaymentView(undefined), "loading");
  assert.equal(checkoutPaymentView(NO_BILLING_METHODS), "closed");
  assert.equal(checkoutPaymentView({ paypal: false, waffo: false }), "closed");
  assert.equal(checkoutPaymentView({ paypal: true, waffo: false }), "ready");
  assert.equal(checkoutPaymentView({ paypal: false, waffo: true }), "ready");
  assert.equal(checkoutPaymentView(BOTH), "ready");
});

test("⑤ 闭环：付款页诚实面板的邮箱 source 被现网真后端接受（201 落库，source 归因）", async () => {
  const page = readFileSync(process.cwd() + "/web/src/pages/CheckoutPage.tsx", "utf8");
  const m = page.match(/const CLOSED_WAITLIST_SOURCE: WaitlistSource = '([a-z_]+)'/);
  assert.ok(m, "付款页必须用命名常量声明 closed 态 source（后端加 checkout 值后只改这一行）");
  const source = m[1];
  assert.match(page, /source=\{CLOSED_WAITLIST_SOURCE\}/, "NotifyMe 必须引用该常量");

  const rows: { email: string; source: string }[] = [];
  const env = {
    DB: {
      prepare(sql: string) {
        assert.match(sql, /INSERT OR IGNORE INTO waitlist/);
        return {
          bind(email: string, source: string) {
            return {
              async run() {
                if (rows.some((r) => r.email === email)) return { meta: { changes: 0 } };
                rows.push({ email, source });
                return { meta: { changes: 1 } };
              },
            };
          },
        };
      },
    },
    RATELIMIT_SALT: "test-salt",
    WL_KV: {
      async get() { return null; },
      async put() {},
      async delete() {},
    },
  } as unknown as Env;
  const r = await handleWaitlist(
    new Request("https://app.test/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://app.test" },
      body: JSON.stringify({ email: "op@example.test", source }),
    }),
    env,
  );
  assert.equal(r.status, 201, `source=${source} 必须在后端枚举内（否则上线后表单必报错）`);
  assert.deepEqual(rows, [{ email: "op@example.test", source }]);
});

const SRC = process.cwd() + "/web/src/";
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

test("⑥ 源码守卫：两个支付钮各自独立显隐；卡入口小字随卡钮；closed 态零支付钮；按钮只在付款页", () => {
  const page = readFileSync(SRC + "pages/CheckoutPage.tsx", "utf8");
  // 独立显隐：两个条件各出现一次作为 JSX 守卫
  assert.match(page, /const showPaypal = methods\?\.paypal === true/);
  assert.match(page, /const showCard = methods\?\.waffo === true/);
  assert.equal((page.match(/\{showPaypal \? \(/g) ?? []).length, 1, "PayPal 钮受 showPaypal 守卫");
  assert.equal((page.match(/\{showCard \? \(/g) ?? []).length, 1, "卡钮受 showCard 守卫");
  // 卡钮与合规小字同一个条件块
  const cardBlock = page.slice(page.indexOf("{showCard ? ("), page.indexOf("{error ? <p className=\"checkout-error\""));
  assert.match(cardBlock, /className="checkout-card"/);
  assert.match(cardBlock, /className="checkout-card-note"/);
  assert.equal((page.match(/className="checkout-card-note"/g) ?? []).length, 1, "合规小字只出现一次（随卡钮）");
  // closed 态：诚实面板，一句实话 + NotifyMe，不渲染支付钮 / 续订勾选 / 周期切换
  const closedStart = page.indexOf("paymentView === 'closed' ? (");
  const closedEnd = page.indexOf("BILLING CYCLE", closedStart);
  assert.ok(closedStart > 0 && closedEnd > closedStart, "closed 分支存在且位于 ready 分支之前");
  const closed = page.slice(closedStart, closedEnd);
  assert.match(closed, /<NotifyMe/, "closed 态接 Notify me");
  assert.doesNotMatch(closed, /checkout-paypal|checkout-card"|renew-check|cycle-toggle/, "closed 态零支付钮、零续订勾选、零周期切换（死控件）");
  assert.match(page, /Online payment isn't open yet\./);
  assert.match(page, /METHODS_CLOSED_COPY\.line/);
  // 支付钮 className 全站只在付款页出现
  const offenders = walk(SRC).filter((f) => {
    const s = readFileSync(f, "utf8");
    return /checkout-paypal"|checkout-card"/.test(s) && !f.endsWith("pages/CheckoutPage.tsx");
  });
  assert.deepEqual(offenders, [], "支付按钮不得出现在付款页之外的入口");
});
