/**
 * R18.3 单测 — 登录时认领游客设备卷（设计 P0-7 A 案前置；t_e7d67851）
 * 跑法：npx tsx --test tests/*.test.ts（项目根）
 *
 * 口径（src/exam-claim.ts + src/auth.ts handleCallback）：
 *   OAuth 回调建会话成功后，把 device_id = 当前 hf_anon 且 user_id IS NULL 的卷改挂该用户（只写 user_id，device_id 保留）。
 *   认领是 best-effort：失败只留日志，登录照常成功。
 *
 * 证据方式：真 SQLite（node:sqlite，跑全部 migrations + 外键开启）包成 D1 形状 + KV 内存桩，
 * 走真 handleCallback（mock OAuth 分支，与真 Google 同一回调函数）与真 handleReview。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { claimDeviceExams } from "../src/exam-claim";
import { handleCallback, getSessionUser } from "../src/auth";
import { handleExamStart, handleReview } from "../src/exam";
import type { Env } from "../src/common";

const ORIGIN = "https://hamfirst.test";
const D1 = hex(64, 1); // 本设备 hf_anon
const D2 = hex(64, 2); // 另一台设备

function hex(bytes: number, seed: number): string {
  let s = "";
  for (let i = 0; i < bytes; i++) s += ((seed * 7 + i * 13) % 16).toString(16);
  return s;
}

function makeEnv(failClaim = false): { env: Env; db: DatabaseSync; kv: Map<string, string> } {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const migDir = join(process.cwd(), "migrations");
  for (const f of readdirSync(migDir).filter((n) => n.endsWith(".sql")).sort()) {
    db.exec(readFileSync(join(migDir, f), "utf8"));
  }
  db.exec(`INSERT INTO pools (level, element, version, effective, errata, question_count, exam_questions, pass_mark, source_url, source_sha256)
           VALUES ('technician', 2, 'v-test', '2026-01-01', 'none', 1, 35, 26, 'https://example.test/pool', 'sha')`);
  db.exec(`INSERT INTO questions (id, level, sub, group_id, correct, ref, question, opt_a, opt_b, opt_c, opt_d)
           VALUES ('T1A01', 'technician', 'T1', 'T1A', 'B', '97.1', 'Q?', 'a', 'b', 'c', 'd')`);

  const wrap = (sql: string, args: unknown[]) => {
    if (failClaim && /^\s*UPDATE exams SET user_id/m.test(sql)) throw new Error("D1 simulated outage");
    const st = db.prepare(sql);
    return {
      sql,
      async first<T>() { return (st.get(...(args as never[])) as T | undefined) ?? null; },
      async all<T>() { return { success: true, results: st.all(...(args as never[])) as T[], meta: {} }; },
      async run() {
        const r = st.run(...(args as never[]));
        return { success: true, results: [], meta: { changes: Number(r.changes) } };
      },
    };
  };
  const shim = {
    prepare(sql: string) {
      const bound = wrap(sql, []);
      return { sql, bind: (...args: unknown[]) => wrap(sql, args), first: bound.first, all: bound.all, run: bound.run };
    },
  };
  const kv = new Map<string, string>();
  const env = {
    DB: shim as unknown as Env["DB"],
    WL_KV: {
      get: async (k: string) => kv.get(k) ?? null,
      put: async (k: string, v: string) => void kv.set(k, v),
      delete: async (k: string) => void kv.delete(k),
    } as unknown as Env["WL_KV"],
    ENV_NAME: "dev", // GOOGLE_CLIENT_ID 缺位 + dev → mock OAuth（同一 handleCallback）
  } as Env;
  return { env, db, kv };
}

function insertUser(db: DatabaseSync, sub: string, email: string): number {
  db.prepare("INSERT INTO users (google_sub, email, name) VALUES (?, ?, ?)").run(sub, email, "T");
  return (db.prepare("SELECT id FROM users WHERE google_sub = ?").get(sub) as { id: number }).id;
}

function insertDevice(db: DatabaseSync, deviceId: string, trialUsed = 1): void {
  db.prepare("INSERT INTO anon_devices (device_id, trial_used) VALUES (?, ?)").run(deviceId, trialUsed);
}

function insertExam(db: DatabaseSync, id: string, deviceId: string | null, userId: number | null, status = "finished"): void {
  db.prepare(
    "INSERT INTO exams (id, user_id, device_id, level, mode, question_ids, status, score, total) VALUES (?, ?, ?, 'technician', 'trial', ?, ?, 0, 1)",
  ).run(id, userId, deviceId, JSON.stringify(["T1A01"]), status);
}

function examRow(db: DatabaseSync, id: string): { user_id: number | null; device_id: string | null } | undefined {
  const r = db.prepare("SELECT user_id, device_id FROM exams WHERE id = ?").get(id) as { user_id: number | null; device_id: string | null } | undefined;
  return r ? { ...r } : undefined; // node:sqlite 行是 null 原型，摊平成普通对象再 deepEqual
}

/** 走真 handleCallback（mock OAuth 分支）：返回 302 与会话 cookie */
async function login(env: Env, kv: Map<string, string>, email: string, cookie: string): Promise<Response> {
  const state = hex(64, 3);
  const code = hex(64, 4);
  kv.set(`oa:${state}`, JSON.stringify({ verifier: "v", nonce: "n", next: "/" }));
  kv.set(`oac:${code}`, JSON.stringify({ email, name: "T" }));
  return await handleCallback(
    new Request(`${ORIGIN}/api/auth/callback?code=${code}&state=${state}`, { headers: { Cookie: `hf_oauth_state=${state}; ${cookie}` } }),
    env,
  );
}

function sessionCookie(res: Response): string {
  const sc = (res.headers.getSetCookie?.() ?? []).find((c) => c.startsWith("hf_sess="));
  assert.ok(sc, "callback 未下发 hf_sess");
  return sc.split(";")[0];
}

/** 与 src/index.ts 路由同形：先 getSessionUser 再进 handleReview */
const review = async (env: Env, examId: string, cookie: string): Promise<Response> => {
  const req = new Request(`${ORIGIN}/api/exams/${examId}/review`, { headers: { Cookie: cookie } });
  return await handleReview(req, env, await getSessionUser(req, env), examId);
};

// ---------------- claimDeviceExams 四条路径 ----------------

test("R18.3 认领成功：本设备 user_id 为空的两张卷（finished+active）都改挂用户，device_id 保留，返回 2", async () => {
  const { env, db } = makeEnv();
  const uid = insertUser(db, "mock:a@x.test", "a@x.test");
  insertDevice(db, D1);
  insertExam(db, "e1", D1, null, "finished");
  insertExam(db, "e2", D1, null, "active");
  const n = await claimDeviceExams(env, uid, D1);
  assert.equal(n, 2);
  assert.deepEqual(examRow(db, "e1"), { user_id: uid, device_id: D1 });
  assert.deepEqual(examRow(db, "e2"), { user_id: uid, device_id: D1 });
  // 游客额度事实不回滚
  assert.equal((db.prepare("SELECT trial_used FROM anon_devices WHERE device_id = ?").get(D1) as { trial_used: number }).trial_used, 1);
});

test("R18.3 设备无卷：返回 0；另一台设备的游客卷原样不动；同设备重复认领第二次=0", async () => {
  const { env, db } = makeEnv();
  const uid = insertUser(db, "mock:b@x.test", "b@x.test");
  insertDevice(db, D1);
  insertDevice(db, D2);
  insertExam(db, "other", D2, null);
  assert.equal(await claimDeviceExams(env, uid, D1), 0);
  assert.deepEqual(examRow(db, "other"), { user_id: null, device_id: D2 });
  insertExam(db, "mine", D1, null);
  assert.equal(await claimDeviceExams(env, uid, D1), 1);
  assert.equal(await claimDeviceExams(env, uid, D1), 0); // 已归属（user_id 非空）→ 不再命中、不重复计数
  // 畸形 cookie（非 64 位十六进制）不认领
  assert.equal(await claimDeviceExams(env, uid, "not-a-device-id"), 0);
});

test("R18.3 卷已属他人：device_id 相同但 user_id 已有主的卷、别人名下的卷、自己名下已有的卷，一律不动", async () => {
  const { env, db } = makeEnv();
  const uid = insertUser(db, "mock:c@x.test", "c@x.test");
  const other = insertUser(db, "mock:z@x.test", "z@x.test");
  insertDevice(db, D1);
  insertExam(db, "foreign-on-device", D1, other); // 旧数据：同设备但已归别人
  insertExam(db, "foreign", null, other);
  insertExam(db, "own", null, uid);
  assert.equal(await claimDeviceExams(env, uid, D1), 0);
  assert.deepEqual(examRow(db, "foreign-on-device"), { user_id: other, device_id: D1 });
  assert.deepEqual(examRow(db, "foreign"), { user_id: other, device_id: null });
  assert.deepEqual(examRow(db, "own"), { user_id: uid, device_id: null });
});

test("R18.3 无 anon cookie：回调照常 302 + 下发会话，设备卷保持未归属", async () => {
  const { env, db, kv } = makeEnv();
  insertDevice(db, D1);
  insertExam(db, "t", D1, null);
  const res = await login(env, kv, "d@x.test", "");
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("Location"), "/");
  assert.ok(sessionCookie(res));
  assert.deepEqual(examRow(db, "t"), { user_id: null, device_id: D1 });
});

// ---------------- 端到端：游客做完试用卷 → 登录 → 复盘接口 ----------------

test("R18.3 端到端：真 handleExamStart 起的游客卷 → 登录前复盘 401 LOGIN_REQUIRED → 回调登录后复盘 200，且仅本人可见", async () => {
  const { env, db, kv } = makeEnv();
  const startRes = await handleExamStart(
    new Request(`${ORIGIN}/api/exams`, {
      method: "POST",
      headers: { "content-type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ level: "technician" }),
    }),
    env,
    null,
  );
  assert.equal(startRes.status, 201);
  const anonCookie = (startRes.headers.getSetCookie?.() ?? []).find((c) => c.startsWith("hf_anon="))?.split(";")[0];
  assert.ok(anonCookie, "试用卷未下发 hf_anon");
  const deviceFromCookie = anonCookie.split("=")[1];
  const examId = ((await startRes.json()) as { exam_id: string }).exam_id;

  // 登录前：游客带设备 cookie 打复盘 = 登录墙（既有规则不变）
  const before = await review(env, examId, anonCookie);
  assert.equal(before.status, 401);
  assert.equal(((await before.json()) as { error: { code: string } }).error.code, "LOGIN_REQUIRED");

  // 登录（mock OAuth 回调，与真 Google 同一函数）：带设备 cookie
  const cb = await login(env, kv, "e@x.test", anonCookie);
  assert.equal(cb.status, 302);
  const sess = sessionCookie(cb);
  const uid = (db.prepare("SELECT id FROM users WHERE email = 'e@x.test'").get() as { id: number }).id;
  assert.deepEqual(examRow(db, examId), { user_id: uid, device_id: deviceFromCookie });

  // 登录后：只带会话（不带设备 cookie）打复盘 = 200 —— 归属按 user_id 判，不再依赖设备
  const after = await review(env, examId, sess);
  assert.equal(after.status, 200, `expected 200, got ${after.status} ${JSON.stringify(await after.clone().json().catch(() => null))}`);
  const body = (await after.json()) as { exam_id: string; mode: string; questions: unknown[] };
  assert.equal(body.exam_id, examId);
  assert.equal(body.mode, "trial");
  assert.equal(body.questions.length, 1);

  // 登出后本设备（无会话）仍是登录墙（既有游客规则不变）；另一个登录用户（别的设备）= 404
  assert.equal((await review(env, examId, anonCookie)).status, 401);
  const other = await login(env, kv, "f@x.test", "");
  const otherSess = sessionCookie(other);
  assert.equal((await review(env, examId, otherSess)).status, 404);
});

test("R18.3 best-effort：认领写入抛错 → 回调仍 302 + 下发会话，卷保持未归属", async () => {
  const { env, db, kv } = makeEnv(true);
  insertDevice(db, D1);
  insertExam(db, "t", D1, null);
  const errs: string[] = [];
  const origErr = console.error;
  console.error = (...a: unknown[]) => void errs.push(a.map(String).join(" "));
  try {
    const res = await login(env, kv, "g@x.test", `hf_anon=${D1}`);
    assert.equal(res.status, 302);
    assert.ok(sessionCookie(res));
  } finally {
    console.error = origErr;
  }
  assert.equal(errs.length, 1);
  assert.match(errs[0], /device exam claim failed/);
  assert.deepEqual(examRow(db, "t"), { user_id: null, device_id: D1 });
});
