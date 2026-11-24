/**
 * R9.2 单测 — SEO 路由清单与 sitemap/robots 生成
 * 真源：scripts/gen-public-routes.mjs（清单生成规则）+ src/seo/sitemap.ts（XML/txt 生成）
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PUBLIC_ROUTES, PUBLIC_ROUTE_LASTMOD, SPA_ROUTES } from "../src/seo/public-routes.generated";
import { buildSitemapXml, buildRobotsTxt } from "../src/seo/sitemap";
import { canonicalHostRedirect, resolvePage } from "../src/seo/pages";

const U = (s: string) => new URL(s);

test("公开路由清单：60 条（58 存量 + R17.1 /practice-exam/ hub 强制项 + R17.2 /sitemap/ 页；路由表 − 通配/404×2 − 重定向×2 − 私有×3 − 登录专属 review − :level 展开×3）", () => {
  assert.equal(PUBLIC_ROUTES.length, 60);
});

test("清单不含私有/交易/重定向/通配/参数残留", () => {
  for (const r of PUBLIC_ROUTES) {
    assert.ok(!r.includes("*"), `wildcard leaked: ${r}`);
    assert.ok(!r.includes(":"), `param leaked: ${r}`);
    assert.ok(!r.startsWith("/account/"), `private leaked: ${r}`);
    assert.ok(!r.startsWith("/checkout/"), `trade leaked: ${r}`);
    // R17.1：/practice-exam/ hub 经老板批入 sitemap（HUB_FORCE_INCLUDE），不再视为重定向泄漏
    assert.ok(r !== "/log/", `redirect leaked: ${r}`);
    assert.ok(!r.endsWith("/review/"), `login-exclusive leaked: ${r}`);
  }
});

test("清单关键路由在场且 URL 形态规范（尾斜杠、非 //）", () => {
  for (const must of ["/", "/pricing/", "/practice-exam/", "/practice-exam/technician/", "/practice-exam/general/", "/practice-exam/extra/", "/logbook/", "/legal/terms/", "/morse-code/chart/"]) {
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
    assert.ok(lm <= new Date().toISOString().slice(0, 10), `lastmod in the future: ${lm}`);
    dates.add(lm);
  }
  assert.ok(dates.size > 1, "all lastmod identical → suspicious (deploy time masquerading as lastmod)");
  assert.ok(PUBLIC_ROUTE_LASTMOD["/study/iss-sstv/"] <= "2026-11-24", "study lastmod should be content-file date");
});

test("R17.1 sitemap：/practice-exam/ hub 在场，/log/* 不在场", () => {
  const xml = buildSitemapXml("https://hamfirst.com");
  assert.ok(xml.includes("<loc>https://hamfirst.com/practice-exam/</loc>"));
  assert.ok(!xml.includes("<loc>https://hamfirst.com/log/</loc>"));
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
    if (r === "/log/" || r === "/log/first-30-days/") continue; // 服务端 301 承接（上一用例）
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
  for (const r of ["/pricing", "/logbook", "/practice-exam/technician"]) {
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
  // 私有页与登录专属页回壳（由前端守卫），不被误判 404
  for (const r of ["/account/", "/account/subscription/", "/checkout/", "/practice-exam/technician/review/", "/practice-exam/"]) {
    assert.deepEqual(resolvePage(U("https://hamfirst.com" + r)), { kind: "shell" }, r);
  }
});
