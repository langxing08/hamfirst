/**
 * R9.2 单测 — SEO 路由清单与 sitemap/robots 生成
 * 真源：scripts/gen-public-routes.mjs（清单生成规则）+ src/seo/sitemap.ts（XML/txt 生成）
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PUBLIC_ROUTES } from "../src/seo/public-routes.generated";
import { buildSitemapXml, buildRobotsTxt } from "../src/seo/sitemap";

test("公开路由清单：58 条（43 基础 + R12 study 15；路由表 − 通配/404×2 − 重定向×3 − 私有×3 − 登录专属 review − :level 展开×3）", () => {
  assert.equal(PUBLIC_ROUTES.length, 58);
});

test("清单不含私有/交易/重定向/通配/参数残留", () => {
  for (const r of PUBLIC_ROUTES) {
    assert.ok(!r.includes("*"), `wildcard leaked: ${r}`);
    assert.ok(!r.includes(":"), `param leaked: ${r}`);
    assert.ok(!r.startsWith("/account/"), `private leaked: ${r}`);
    assert.ok(!r.startsWith("/checkout/"), `trade leaked: ${r}`);
    assert.ok(r !== "/log/" && r !== "/practice-exam/", `redirect leaked: ${r}`);
    assert.ok(!r.endsWith("/review/"), `login-exclusive leaked: ${r}`);
  }
});

test("清单关键路由在场且 URL 形态规范（尾斜杠、非 //）", () => {
  for (const must of ["/", "/pricing/", "/practice-exam/technician/", "/practice-exam/general/", "/practice-exam/extra/", "/logbook/", "/legal/terms/", "/morse-code/chart/"]) {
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
