/**
 * R17.6 单测 — 「Notify me」waitlist 契约（前端 joinWaitlist ↔ 后端 handleWaitlist）
 * 背景（墨策 P0-2/P1-2，t_4b218168）：未上线功能的 PRO 按钮改收邮箱 → POST /api/waitlist。
 * 覆盖：① 前端真实请求体 = {email, source}，source 落在后端枚举内（两处收集入口归因）；
 *       ② 请求体原样喂真后端 → 201 入库（trim 后的邮箱+source），同邮箱重复 → 200（库级幂等）；
 *       ③ 闭环：fetch 打桩直通真后端 → 前端据状态码得 ok / EMAIL_INVALID / RATE_LIMITED；
 *       ④ 断网 → 'NETWORK'（调用方必须报错，不得假装成功）。
 * 纪律：不触网——globalThis.fetch 打桩；DB/KV 用最小内存假件，不碰真 D1。
 * 运行：npx tsx --test tests/waitlist-client.test.ts（或 scripts/unit-test.sh 全量）。
 */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { joinWaitlist } from "../web/src/lib/session";
import { handleWaitlist } from "../src/waitlist";
import { csrfOk, err } from "../src/common";
import type { Env } from "../src/common";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** 最小 D1 假件：只认 waitlist 的 INSERT OR IGNORE，按 (email) 唯一模拟 changes */
function makeEnv() {
  const rows: { email: string; source: string }[] = [];
  const kv = new Map<string, string>();
  const db = {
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
  };
  const env = {
    DB: db,
    RATELIMIT_SALT: "test-salt",
    WL_KV: {
      async get(k: string) { return kv.get(k) ?? null; },
      async put(k: string, v: string) { kv.set(k, v); },
      async delete(k: string) { kv.delete(k); },
    },
  } as unknown as Env;
  return { env, rows };
}

/** 跑前端 joinWaitlist，抓取其发出的真实 JSON 请求体 */
async function captureBody(email: string, source: "exam_result" | "log_placeholder" | "journey") {
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    assert.equal(init?.method, "POST", "必须 POST");
    assert.equal(String(_input), "/api/waitlist", "端点逐字");
    return new Response(JSON.stringify({ ok: true }), { status: 201 });
  }) as typeof fetch;
  const res = await joinWaitlist(email, source);
  assert.equal(res.ok, true);
  assert.equal(bodies.length, 1, "恰好一次请求");
  return bodies[0];
}

test("请求体 = {email, source}，首尾空格已 trim，无多余字段", async () => {
  const body = await captureBody("  op@example.com  ", "log_placeholder");
  assert.deepEqual(Object.keys(body).sort(), ["email", "source"]);
  assert.equal(body.email, "op@example.com");
  assert.equal(body.source, "log_placeholder");
});

test("两处收集入口 source 均被真后端接受：log_placeholder（日志占位）/ exam_result（考试结果页）", async () => {
  for (const source of ["log_placeholder", "exam_result"] as const) {
    const { env, rows } = makeEnv();
    const body = await captureBody("op@example.com", source);
    const r = await handleWaitlist(
      new Request("https://app.test/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://app.test" },
        body: JSON.stringify(body),
      }),
      env,
    );
    assert.equal(r.status, 201, `${source} 首次 201`);
    assert.deepEqual(rows, [{ email: "op@example.com", source }], "落库邮箱=trim 后，source 归因正确");
  }
});

test("闭环：fetch 打桩直通真后端 —— 201→ok / 重复 200→ok / 非法邮箱 400→EMAIL_INVALID", async () => {
  const { env, rows } = makeEnv();
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) =>
    handleWaitlist(
      new Request("https://app.test/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://app.test" },
        body: String(init?.body),
      }),
      env,
    )
  ) as typeof fetch;

  assert.deepEqual(await joinWaitlist("op@example.com", "exam_result"), { ok: true });
  assert.deepEqual(await joinWaitlist("op@example.com", "exam_result"), { ok: true }, "重复提交也算成功（不暴露存在性）");
  assert.equal(rows.length, 1, "库级幂等：只一行");

  assert.deepEqual(await joinWaitlist("not-an-email", "exam_result"), { ok: false, code: "EMAIL_INVALID" });
  assert.equal(rows.length, 1, "非法邮箱不入库");
});

test("闭环：超频控（5 次/时/IP）第 6 次 → {ok:false, code:RATE_LIMITED}", async () => {
  const { env } = makeEnv();
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) =>
    handleWaitlist(
      new Request("https://app.test/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://app.test" },
        body: String(init?.body),
      }),
      env,
    )
  ) as typeof fetch;
  for (let i = 1; i <= 5; i++) {
    assert.deepEqual(await joinWaitlist(`op${i}@example.com`, "log_placeholder"), { ok: true }, `第 ${i} 次应成功`);
  }
  assert.deepEqual(await joinWaitlist("op6@example.com", "log_placeholder"), { ok: false, code: "RATE_LIMITED" });
});

test("断网 / 无后端（静态预览）→ {ok:false, code:NETWORK}，不得假装成功", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  assert.deepEqual(await joinWaitlist("op@example.com", "journey"), { ok: false, code: "NETWORK" });
});

test("响应体非 JSON（网关 HTML 错误页）→ REQUEST_FAILED 而非抛错", async () => {
  globalThis.fetch = (async () =>
    new Response("<html>bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } })
  ) as typeof fetch;
  assert.deepEqual(await joinWaitlist("op@example.com", "journey"), { ok: false, code: "REQUEST_FAILED" });
});

test("对照组：后端旧响应形状 {error:{code}} 的解析口径未变（与 patchMe 同构）", async () => {
  // err() 即后端统一错误体；前端必须从中取 code
  const res = err(429, "RATE_LIMITED", { headers: { "Retry-After": "3600" } });
  globalThis.fetch = (async () => res) as typeof fetch;
  assert.deepEqual(await joinWaitlist("op@example.com", "journey"), { ok: false, code: "RATE_LIMITED" });
  // 同源校验口径自检：带 Origin 的浏览器 POST 过 csrfOk，无 Origin 不过
  assert.equal(csrfOk(new Request("https://app.test/api/waitlist", { method: "POST", headers: { origin: "https://app.test" } })), true);
  assert.equal(csrfOk(new Request("https://app.test/api/waitlist", { method: "POST" })), false);
});
