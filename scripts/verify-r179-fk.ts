/** R17.9 真 SQLite 验证：跑全部 migrations（真外键）→ 用 node:sqlite 包成 D1 形状 → 直调 applyBillingEvent
 *  用法：npx tsx scripts/verify-r179-fk.ts   （在 worktree 根目录）
 */
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { applyBillingEvent } from "../src/billing/paypal";
import type { Env } from "../src/common";

const root = join(process.cwd(), "migrations");
const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");
for (const f of readdirSync(root).filter((n) => n.endsWith(".sql")).sort()) {
  db.exec(readFileSync(join(root, f), "utf8"));
  console.log(`applied ${f}`);
}
const fk = db.prepare("PRAGMA foreign_key_list(subscriptions)").all();
console.log("subscriptions FK:", JSON.stringify(fk.map((r: Record<string, unknown>) => `${r.from}→${r.table}(${r.to})`)));

// ---- 极薄 D1 适配器（只覆盖 applyBillingEvent 用到的 prepare/bind/first/run/batch） ----
function wrap(sql: string, args: unknown[]) {
  const st = db.prepare(sql);
  return {
    sql,
    async first<T>() { return (st.get(...args as never[]) as T | undefined) ?? null; },
    async run() { st.run(...args as never[]); return { success: true }; },
  };
}
const D1 = {
  prepare(sql: string) {
    const base = { sql, bind: (...args: unknown[]) => wrap(sql, args) };
    return { ...base, ...wrap(sql, []) };
  },
  async batch(stmts: Array<{ sql: string; run: () => Promise<unknown> }>) {
    db.exec("BEGIN");
    try {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
};
const env = { DB: D1 as unknown as D1Database, ENV_NAME: "dev" } as Env;

const ev = {
  id: "waffo:ORD_user_gone:subscription.activated:2026-11-25T00:51:00.000Z",
  type: "ACTIVATED" as const,
  created_at: "2026-11-25T00:51:00.000Z",
  provider: "waffo" as const,
  data: { sub_id: "ORD_user_gone", user_id: 999999, tier: "basic" as const, billing_cycle: "monthly" as const, period_end: "2026-12-25T23:59:59.999Z" },
};

let outcome: string;
try {
  const r = await applyBillingEvent(env, ev);
  outcome = `OK ${JSON.stringify(r)}`;
} catch (e) {
  outcome = `THROWS ${(e as Error).message}`;
}
const subCount = (db.prepare("SELECT COUNT(*) c FROM subscriptions").get() as { c: number }).c;
const evCount = (db.prepare("SELECT COUNT(*) c FROM webhook_events WHERE id = ?").get(ev.id) as { c: number }).c;
const ghost = (db.prepare("SELECT COUNT(*) c FROM users WHERE id = 999999").get() as { c: number }).c;
console.log(`\nACTIVATED + 不在库 user_id → ${outcome}`);
console.log(`subscriptions rows=${subCount}  webhook_events(id)=${evCount}  ghost users=${ghost}`);

// 对照：用户在库 → 正常落地（证明守卫没有误伤主路径）
db.exec("INSERT INTO users (id, google_sub, email, name, plan) VALUES (42, 'sub-42', 'real@hamfirst.dev', 'Real', 'free')");
const ok = await applyBillingEvent(env, {
  id: "waffo:ORD_real_user:subscription.activated:2026-11-25T00:52:00.000Z", type: "ACTIVATED", created_at: "2026-11-25T00:52:00.000Z", provider: "waffo",
  data: { sub_id: "ORD_real_user", user_id: 42, tier: "pro", billing_cycle: "yearly", period_end: "2027-11-25T23:59:59.999Z" },
});
const real = db.prepare("SELECT plan FROM users WHERE id = 42").get() as { plan: string };
const realSub = db.prepare("SELECT tier, status, provider FROM subscriptions WHERE user_id = 42").get();
console.log(`对照 用户在库 → ${JSON.stringify(ok)}  users.plan=${real.plan}  sub=${JSON.stringify(realSub)}`);

const PASS = outcome.startsWith("OK") && subCount === 0 && evCount === 1 && ghost === 0 && real.plan === "pro";
console.log(PASS ? "\nRESULT: PASS" : "\nRESULT: FAIL");
process.exit(PASS ? 0 : 1);
