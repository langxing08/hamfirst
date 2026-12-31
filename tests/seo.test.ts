/**
 * R9.2 单测 — SEO 路由清单与 sitemap/robots 生成
 * 真源：scripts/gen-public-routes.mjs（清单生成规则）+ src/seo/sitemap.ts（XML/txt 生成）
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_ROUTES, PUBLIC_ROUTE_LASTMOD, SPA_ROUTES } from "../src/seo/public-routes.generated";
import { buildSitemapXml, buildRobotsTxt } from "../src/seo/sitemap";
import { canonicalHostRedirect, resolvePage } from "../src/seo/pages";

const U = (s: string) => new URL(s);

/**
 * 「今天」= 提交者日历日（YYYY-MM-DD），与 manifest 的 lastmod 口径严格一致。
 *
 * 背景（t_07c6d847，R17.6 复跑定位的存量缺陷）：原用例用 new Date().toISOString().slice(0,10)
 * （UTC 日）当上界，而生成器 scripts/gen-public-routes.mjs 的 TODAY / git %cs 是提交者本地
 * 日历日（已固化为提交里的 +08:00 偏移，不随运行机器 TZ 变化）。CST 00:00–08:00 时 UTC 还是
 * 昨天 → 当天提交的 lastmod 被误判为「未来」，且该时段全世界任何机器都挂。
 *
 * 上界取「UTC 瞬间 + 提交者偏移」算出的日历日：任何机器、任何 TZ 跑都与 manifest 同口径，
 * 不放水（严格 ≤），也不会在西半球 TZ 上误报。git 不可用（如导出的 tarball）时回退本地日。
 */
function committerToday(): string {
  let offsetMin = NaN;
  try {
    // 例：2026-11-25T01:03:56+08:00 → +08:00 → 480 分钟
    const iso = execFileSync("git", ["log", "-1", "--format=%cI"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const m = /([+-])(\d{2}):?(\d{2})$/.exec(iso);
    if (m) offsetMin = (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  } catch {
    /* git 不可用 → 回退本地日 */
  }
  const shiftedMs = Date.now() + (Number.isNaN(offsetMin) ? 0 : offsetMin * 60_000);
  const d = new Date(shiftedMs);
  // 有偏移：时间轴已平移到提交者时区，用 UTC 分量渲染；无偏移（回退）：用运行机器本地分量
  const pad = (n: number) => String(n).padStart(2, "0");
  return Number.isNaN(offsetMin)
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

test("公开路由清单：60 条（路由表 − 通配/404×2 − 重定向×3（/log/、/log/first-30-days/、/practice-exam/）− 私有×3 − 登录专属 review − :level 展开×3；R17.10 撤回 /practice-exam/ hub 强制项）", () => {
  assert.equal(PUBLIC_ROUTES.length, 60);
});

/** 路由表里全部客户端重定向 path（element=<Navigate … />），与生成器同一条正则。
 *  本文件是 ESM（无 __dirname，t_5f4a3e1b）→ 由 import.meta.url 推导仓库根，不依赖进程 cwd。 */
function navigatePaths(): string[] {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const main = readFileSync(join(root, "web/src/routes.tsx"), "utf8");
  return [...main.matchAll(/\{\s*path:\s*'([^']*)'\s*,\s*element:\s*<Navigate\b/g)].map((m) => m[1]);
}

test("R17.10 守卫：路由表 <Navigate> 的 path 全集 ∩ PUBLIC_ROUTES = ∅（sitemap 不得收录应用里不存在、仅靠客户端跳转的地址）", () => {
  const nav = navigatePaths();
  assert.ok(nav.includes("/practice-exam/") && nav.includes("/log/"), `Navigate 解析失效: ${JSON.stringify(nav)}`);
  const leaked = nav.filter((p) => PUBLIC_ROUTES.includes(p) || PUBLIC_ROUTES.includes(p.replace(/\/$/, "") || "/"));
  assert.deepEqual(leaked, [], `client-redirect route leaked into sitemap: ${leaked.join(", ")}`);
  assert.ok(!PUBLIC_ROUTES.includes("/practice-exam/"));
  assert.ok(!PUBLIC_ROUTE_LASTMOD["/practice-exam/"]);
});

test("清单不含私有/交易/重定向/通配/参数残留", () => {
  for (const r of PUBLIC_ROUTES) {
    assert.ok(!r.includes("*"), `wildcard leaked: ${r}`);
    assert.ok(!r.includes(":"), `param leaked: ${r}`);
    assert.ok(!r.startsWith("/account/"), `private leaked: ${r}`);
    assert.ok(!r.startsWith("/checkout/"), `trade leaked: ${r}`);
    // R17.10：/practice-exam/ 回归「客户端重定向」默认排除项（Worker 侧 301 承接）
    assert.ok(r !== "/log/" && r !== "/practice-exam/", `redirect leaked: ${r}`);
    assert.ok(!r.endsWith("/review/"), `login-exclusive leaked: ${r}`);
  }
});

test("清单关键路由在场且 URL 形态规范（尾斜杠、非 //）", () => {
  for (const must of ["/", "/pricing/", "/ham-radio/frequencies/2-meter-aprs/", "/practice-exam/technician/", "/practice-exam/general/", "/practice-exam/extra/", "/logbook/", "/legal/terms/", "/morse-code/chart/"]) {
    assert.ok(PUBLIC_ROUTES.includes(must), `missing ${must}`);
  }
  for (const r of PUBLIC_ROUTES) {
    assert.ok(r.startsWith("/"), r);
    assert.ok(r === "/" || r.endsWith("/"), `no trailing slash: ${r}`);
    assert.ok(!r.includes("//"), r);
  }
});

test("sitemap XML：合法骨架、loc 数=清单数、域名前缀正确、私有路径零出现", () => {
  const xml = buildSitemapXml("https://hamfirst.com");
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, PUBLIC_ROUTES.length);
  assert.equal(locs[0], "https://hamfirst.com/");
  assert.ok(locs.includes("https://hamfirst.com/pricing/"));
  for (const loc of locs) assert.ok(loc.startsWith("https://hamfirst.com/"), loc);
  assert.ok(!locs.some((l) => l.includes("/account/") || l.includes("/checkout/")));
});

test("robots.txt：含按环境绝对 Sitemap URL，私有路径 Disallow", () => {
  const txt = buildRobotsTxt("https://hamfirst-staging.example.workers.dev");
  assert.ok(txt.includes("User-agent: *"));
  assert.ok(txt.includes("Sitemap: https://hamfirst-staging.example.workers.dev/sitemap.xml"));
  assert.ok(txt.includes("Disallow: /account/"));
  assert.ok(txt.includes("Disallow: /checkout/"));
  assert.ok(!txt.includes("# Sitemap"), "Sitemap 行不得再被注释");
});

// ---------------- R17.1 SEO P0：sitemap lastmod + hub / 真 404 / 301 ----------------

test("R17.1 sitemap：每条 <url> 带合法 <lastmod>（YYYY-MM-DD，不晚于今天，非部署时间冒充的统一值）", () => {
  const xml = buildSitemapXml("https://hamfirst.com");
  const urls = xml.split("<url>").slice(1);
  assert.equal(urls.length, PUBLIC_ROUTES.length);
  const dates = new Set<string>();
  for (const u of urls) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(u)?.[1];
    const lm = /<lastmod>([^<]+)<\/lastmod>/.exec(u)?.[1];
    assert.ok(loc && lm, `missing loc/lastmod in ${u}`);
    assert.match(lm, /^\d{4}-\d{2}-\d{2}$/, `bad lastmod ${lm}`);
    assert.equal(lm, PUBLIC_ROUTE_LASTMOD[loc!.replace("https://hamfirst.com", "")]);
    const today = committerToday();
    assert.ok(lm <= today, `lastmod in the future: ${lm} > committer today ${today}`);
    dates.add(lm);
  }
  assert.ok(dates.size > 1, "all lastmod identical → suspicious (deploy time masquerading as lastmod)");
  assert.ok(PUBLIC_ROUTE_LASTMOD["/study/iss-sstv/"] <= "2026-11-24", "study lastmod should be content-file date");
});

test("时区口径守卫：生成器「今天」= 提交者日历日（git %cs 固化为提交内偏移，不随机器 TZ 变），本用例上界同口径，不得用 UTC 日（CST 00:00–08:00 复发防线）", () => {
  // 本文件是 ESM（package.json "type":"module"），没有 __dirname（t_5f4a3e1b）。与 scripts/gen-public-routes.mjs
  // 同写法由 import.meta.url 推导本文件所在目录（路径解析不依赖进程 cwd）；源码在仓库根。用例与生成器必须同一口径，否则凌晨必挂（t_07c6d847）。
  const testsDir = dirname(fileURLToPath(import.meta.url));
  const root = join(testsDir, "..");
  const gen = readFileSync(join(root, "scripts/gen-public-routes.mjs"), "utf8");
  // 生成器：TODAY 由 getFullYear/getMonth/getDate（生成器进程本地日历日 = 提交者机器的日历日）拼出
  assert.match(gen, /const TODAY = `\$\{now\.getFullYear\(\)\}-\$\{String\(now\.getMonth\(\) \+ 1\)/, "generator TODAY must be a calendar date (not UTC)");
  // 生成器：不得用 toISOString 取日期（UTC 日）；也不得用 %cI/%ct 换算 UTC 日（会把口径改掉）
  assert.ok(!/toISOString\(\)\.slice\(0,\s*10\)/.test(gen), "generator must not derive date from toISOString (UTC)");
  assert.match(gen, /git\(\["log", "-1", "--format=%cs", "--", f\]\)/, "committed-file date must stay git %cs (committer local calendar date)");
  // 用例自身：lastmod 上界走 committerToday()，不许再出现 UTC 日当「今天」（先剥注释，注释里引用写法不算）
  // 标准跑法 npx tsx --test 直接执行 .ts 源码（无编译产物），自检读本文件源码
  const selfRaw = readFileSync(join(testsDir, "seo.test.ts"), "utf8");
  const self = selfRaw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/toISOString\(\)\.slice\(0,\s*10\)/.test(self), "seo.test must not use UTC date as lastmod upper bound");
  assert.match(self, /lm <= today;[\s\S]{0,120}committer today/, "lastmod upper bound must come from committerToday()");
  // 口径自洽：committerToday 与生成器 TODAY 表达式在同一时刻、同一时区下必须给出同一字符串。
  // 取提交者偏移（从 %cI 解析，与 committerToday 同源），把 now 平移到提交者时区后分别渲染。
  const cI = execFileSync("git", ["log", "-1", "--format=%cI"], { encoding: "utf8" }).trim();
  const om = /([+-])(\d{2}):?(\d{2})$/.exec(cI)!;
  const offMin = (om[1] === "-" ? -1 : 1) * (Number(om[2]) * 60 + Number(om[3]));
  const shifted = new Date(Date.now() + offMin * 60_000); // 时间轴已平移到提交者时区，用 UTC 分量渲染 = 提交者本地分量
  const pad = (n: number) => String(n).padStart(2, "0");
  const genTodayExpr = `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
  assert.equal(committerToday(), genTodayExpr, "committerToday() must equal generator TODAY expression in committer TZ");
});

test("R17.10 sitemap：/practice-exam/（301 地址）不在场，三张等级页在场，/log/* 不在场", () => {
  const xml = buildSitemapXml("https://hamfirst.com");
  assert.ok(!xml.includes("<loc>https://hamfirst.com/practice-exam/</loc>"));
  for (const lv of ["technician", "general", "extra"]) {
    assert.ok(xml.includes(`<loc>https://hamfirst.com/practice-exam/${lv}/</loc>`), lv);
  }
  assert.ok(!xml.includes("<loc>https://hamfirst.com/log/</loc>"));
});

test("R17.10 /practice-exam/ → /practice-exam/technician/ 301：query 保留，无尾斜杠同跳，www 先于其生效，等级页/未知子路径不受影响", () => {
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exam/")), { kind: "redirect", location: "/practice-exam/technician/" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exam")), { kind: "redirect", location: "/practice-exam/technician/" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exam/?chapter=T3&x=1")), { kind: "redirect", location: "/practice-exam/technician/?chapter=T3&x=1" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exam?chapter=T3")), { kind: "redirect", location: "/practice-exam/technician/?chapter=T3" });
  // 规范域名 301 排在最前：www 上的 /practice-exam/ 先落 apex 原路径，再由 apex 301 到 technician
  assert.deepEqual(resolvePage(U("https://www.hamfirst.com/practice-exam/?a=1")), { kind: "redirect", location: "https://hamfirst.com/practice-exam/?a=1" });
  // 三张等级页与其余 SPA 路由裁决不变（壳 200）
  for (const r of ["/practice-exam/technician/", "/practice-exam/general/", "/practice-exam/extra/", "/practice-exam/technician/review/"]) {
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
  // 只认 hub 两个形态：子路径不误跳
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exam/nope/")), { kind: "not-found" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/practice-exams/")), { kind: "not-found" });
});

test("R17.1 www → apex 301：保留 path + query，含 /api/* 回调；apex/预览域/本地不跳", () => {
  assert.equal(canonicalHostRedirect(U("https://www.hamfirst.com/pricing/?utm=1&x=2")), "https://hamfirst.com/pricing/?utm=1&x=2");
  assert.equal(canonicalHostRedirect(U("https://www.hamfirst.com/api/auth/google/start?redirectTo=%2Faccount%2F")), "https://hamfirst.com/api/auth/google/start?redirectTo=%2Faccount%2F");
  assert.equal(canonicalHostRedirect(U("https://www.hamfirst.com/")), "https://hamfirst.com/");
  assert.equal(canonicalHostRedirect(U("https://hamfirst.com/pricing/")), null);
  assert.equal(canonicalHostRedirect(U("https://hamfirst-staging.example.workers.dev/pricing/")), null);
  assert.equal(canonicalHostRedirect(U("http://127.0.0.1:8787/pricing/")), null);
  assert.deepEqual(resolvePage(U("https://www.hamfirst.com/a/b?c=d")), { kind: "redirect", location: "https://hamfirst.com/a/b?c=d" });
});

test("R17.1 /log/ → /logbook/ 301：query 保留，子路径映射，未知子路径回 hub", () => {
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log/")), { kind: "redirect", location: "/logbook/" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log")), { kind: "redirect", location: "/logbook/" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log/?q=1")), { kind: "redirect", location: "/logbook/?q=1" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log/first-30-days/?q=1")), { kind: "redirect", location: "/logbook/first-30-days/?q=1" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log/first-30-days")), { kind: "redirect", location: "/logbook/first-30-days/" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/log/nope?x=2")), { kind: "redirect", location: "/logbook/?x=2" });
  // /logbook 自身与 /logxxx（非 /log 前缀）不受影响
  assert.deepEqual(resolvePage(U("https://hamfirst.com/logbook/")), { kind: "shell" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/logx/")), { kind: "not-found" });
});

test("R17.1 真 404：未知路由 → not-found；/llms.txt → 显式 404（不回壳）；已知路由（含私有/无尾斜杠）→ 壳", () => {
  assert.deepEqual(resolvePage(U("https://hamfirst.com/nope-xyz-404")), { kind: "not-found" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/favicon.ico")), { kind: "not-found" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/assets/nope.js")), { kind: "not-found" });
  assert.deepEqual(resolvePage(U("https://hamfirst.com/llms.txt")), { kind: "not-found-text" });
  for (const r of SPA_ROUTES) {
    if (r === "/log/" || r === "/log/first-30-days/" || r === "/practice-exam/") continue; // 服务端 301 承接（上一用例 + R17.10）
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
  for (const r of ["/pricing", "/logbook", "/practice-exam/technician"]) {
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
  // 私有页与登录专属页回壳（由前端守卫），不被误判 404
  for (const r of ["/account/", "/account/subscription/", "/checkout/", "/practice-exam/technician/review/"]) {
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
});
