/**
 * R17.6 单测 — 「coming soon」单一真源 + 未上线功能入口纪律（源码级守卫）
 * 背景（墨策 P1-1/P0-1/P0-2，t_4b218168）：coming soon 此前四处手写三种说法；
 * 日志页 mock 看板无标注、PRO 按钮直通 /pricing/；语音假演示把假通联写进本地日志；
 * ?demo= 参数在生产构建可清空用户日志。
 * 守卫（任一回退即红）：
 *   ① 'coming soon' 字面量全站只许出现在 data/pricing.ts 的 COMING_SOON 定义处；
 *   ② Basic 卡两条未上线权益必须带 — coming soon（FTC 口径，同页同标准）；
 *   ③ 首页 Journey 步骤 4/5、Toolkit 日志格引用单一真源；
 *   ④ Sync/Stats/Awards 三页：壳开 preview；全工作台源码无 href="/pricing/" 的未上线功能入口、无 VoiceDemo 假演示；
 *   ⑤ ?demo= 仅开发构建生效（useLogbook 带 import.meta.env DEV 门控）。
 * 纪律：unit-test.sh 从项目根运行，路径按项目根相对取（同 tests/logbook.test.ts）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  COMING_SOON,
  PLAN_CARDS,
} from "../web/src/data/pricing";

const SRC = process.cwd() + "/web/src/";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const rel = (p: string) => p.slice(SRC.length);
const read = (p: string) => readFileSync(SRC + p, "utf8");

test("① 'coming soon' 字面量全站只在 pricing.ts 定义处出现一次（其余一律引用 COMING_SOON）", () => {
  assert.equal(COMING_SOON, "coming soon");
  assert.ok(files.length > 50, `源码扫描范围异常：仅 ${files.length} 个文件`);
  const hits: string[] = [];
  for (const f of files) {
    // 只数代码里的字面量：先剥掉块注释与行注释（注释里提到 coming soon 不算手写）
    const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const n = (code.match(/coming soon/gi) ?? []).length;
    if (n) hits.push(`${rel(f)} ×${n}`);
  }
  assert.deepEqual(hits, ["data/pricing.ts ×1"], `发现手写 coming soon：${hits.join(", ")}`);
  assert.equal(files.filter((f) => rel(f) === "data/pricing.ts").length, 1, "单一真源文件存在");
});

test("② Basic 卡两条未上线权益带 — coming soon（与 Pro 卡同页同标准）", () => {
  const basic = PLAN_CARDS.find((p) => p.key === "basic")!;
  const tagged = basic.features.filter((f) => f.endsWith(`— ${COMING_SOON}`));
  assert.deepEqual(tagged, [
    "Missed-question loop and a 14-day plan that ends on exam day — coming soon",
    "Bookmarks and streaks synced across your devices — coming soon",
  ]);
  const pro = PLAN_CARDS.find((p) => p.key === "pro")!;
  assert.equal(pro.features.filter((f) => f.includes(COMING_SOON)).length, 3, "Pro 卡三条标注不回退");
});

test("③ 首页 Journey 步骤 4/5 与 Toolkit 日志格引用单一真源", () => {
  const journey = read("components/home/Journey.tsx");
  assert.match(journey, /import \{ COMING_SOON \} from '\.\.\/\.\.\/data\/pricing'/);
  assert.match(journey, /body: `One logbook — LoTW and QRZ sync \$\{COMING_SOON\}\.`/);
  assert.match(journey, /body: `DXCC and WAS progress — \$\{COMING_SOON\}\.`/);
  assert.doesNotMatch(journey, /synced to LoTW and QRZ/, "旧说法（暗示已上线）不得回潮");

  const toolkit = read("components/home/Toolkit.tsx");
  assert.match(toolkit, /sub: `LoTW · QRZ sync — \$\{COMING_SOON\}`/);
  assert.doesNotMatch(toolkit, /sync, coming'/, "旧截断说法不得回潮");
});

test("④ Sync/Stats/Awards：壳开 preview 标注；工作台源码无 →/pricing/ 的未上线功能入口、无语音假演示", () => {
  // AwardsPage 复用 StatsPage 的 CloudEntryCard，Notify me 随卡带入
  assert.match(read("pages/logbook/AwardsPage.tsx"), /import \{ CloudEntryCard \} from '\.\/StatsPage'/);
  for (const p of ["pages/logbook/SyncPage.tsx", "pages/logbook/StatsPage.tsx"]) {
    const s = read(p);
    assert.match(s, /current="\/logbook\/[a-z-]+\/" preview/, `${p} 必须开 preview`);
    assert.match(s, /source="log_placeholder"/, `${p} 必须 Notify me 接 waitlist`);
  }
  const shell = read("components/logbook/WorkbenchShell.tsx");
  assert.match(shell, /className="lb-preview"/);
  assert.match(shell, /SAMPLE PREVIEW/);
  assert.match(shell, /\{COMING_SOON\}/);

  // 已知存量（不在 R17.6 卡范围，待墨策定口径）：Overview 升级卡/空态链接、Adif 导入 PRO
  const KNOWN_LEFTOVER = ["pages/logbook/AdifPage.tsx", "pages/logbook/OverviewPage.tsx"];
  const offending: string[] = [];
  for (const f of files.filter((f) => rel(f).startsWith("components/logbook/") || rel(f).startsWith("pages/logbook/"))) {
    const s = readFileSync(f, "utf8");
    if (/href="\/pricing\/"/.test(s)) offending.push(rel(f));
  }
  assert.deepEqual(offending.sort(), KNOWN_LEFTOVER, "直通定价页的 PRO 按钮只许少、不许多");

  const entry = read("pages/logbook/NewEntryPage.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(entry, /VoiceDemo|RECORD A CONTACT|SEE IT IN THE LOG|setTimeout|href="\/pricing\/"/, "语音假演示/定价页入口不得回潮（注释除外）");
  assert.match(entry, /COMING_SOON\.toUpperCase\(\)/, "语音卡标 COMING SOON");
  assert.match(entry, /source="log_placeholder"/);
});

test("⑤ ?demo= 仅开发构建生效：useLogbook 带 import.meta.env DEV 门控", () => {
  const hook = read("components/logbook/useLogbook.ts");
  assert.match(hook, /const DEV = import\.meta\.env\?\.DEV === true/);
  assert.match(hook, /if \(!demo \|\| !DEV\) return/, "demo 参数必须在 DEV 之外短路");
});
