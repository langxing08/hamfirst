/**
 * R17.1 SEO P0 后端：非 /api/* 页面路由的 Worker 侧裁决（真 404 / 规范域名 301 / 旧路由 301）
 * 真源：R17.1 任务卡 ｜ moyin-seo-geo-audit-v2.md P0-1/P0-2/P0-5
 *
 * 生效前提：wrangler [assets] not_found_handling = "none" + run_worker_first = ["/*", "!<静态资源>…"]——
 * 页面路径一律先进本模块（R17.3 预渲染后 /pricing/ 等已有静态文件，若资产层先命中，www→apex 301
 * 对这些页会失效）；哈希资产/字体/图标等静态资源走资产层直出（不进 Worker、不计费）。
 * 此前 "single-page-application" 让任何死链回 200 壳（软 404）。
 *
 * 裁决顺序：
 *   1. www.<host> → https://<host> + 原 path + 原 query（301；/api/* 含 OAuth 回调一并跳——从 www 发起的
 *      登录先落 apex 再起 state cookie，callback 仍走 apex URI）
 *   2. /log、/log/、/log/<sub> → /logbook/…（301，query 保留；子路径映射到存在的 /logbook/<sub>/，
 *      不存在的子路径回 /logbook/ —— 与路由表 Navigate 语义一致）
 *      不存在的子路径回 /logbook/ —— 与路由表 Navigate 语义一致）
 *   2b. /practice-exam、/practice-exam/ → /practice-exam/technician/（301，query 保留；R17.10）
 *      —— 路由表里是 <Navigate>（深链兜底），应用里没有 hub 页；墨帅复核撤回 R17.1「hub 入 sitemap」
 *   3. /llms.txt → 404 text/plain（不建真 llms.txt——老板已拍板；也不回 SPA 壳）
 *   4. 先问资产层：预渲染页（R17.3 build 时落盘的 <route>/index.html）或 html_handling 的规范化 307
 *      （/pricing → /pricing/、/index.html → /）原样返回；非路由不接受资产层 200；资产层 404 才落到 5/6
 *   5. 命中 SPA_ROUTES（路由表全量，含私有/重定向/:level 展开；容忍无尾斜杠）→ SPA 壳 200
 *   6. 其余 → 404 状态码 + SPA 壳（浏览器端渲染现有 NotFoundPage）+ X-Robots-Tag: noindex
 *
 * resolvePage 为纯函数（单测直测）；handlePage 负责取壳与响应头。
 */

import { SPA_ROUTES } from "./public-routes.generated";
import { Env } from "../common";

export type PageDecision =
  | { kind: "redirect"; location: string }
  | { kind: "shell" }
  | { kind: "not-found" }
  | { kind: "not-found-text" };

const SPA_SET: ReadonlySet<string> = new Set(SPA_ROUTES);

function isSpaRoute(path: string): boolean {
  return SPA_SET.has(path) || (path !== "/" && SPA_SET.has(path + "/"));
}

export function resolvePage(url: URL): PageDecision {
  const hostRedirect = canonicalHostRedirect(url);
  if (hostRedirect) return { kind: "redirect", location: hostRedirect };

  const p = url.pathname;
  if (p === "/log" || p.startsWith("/log/")) {
    const rest = p.slice("/log".length); // "" | "/" | "/sub..."（query 另接）
    let target = "/logbook" + rest;
    if (rest === "" || rest === "/") target = "/logbook/";
    else if (!SPA_SET.has(target)) target = SPA_SET.has(target + "/") ? target + "/" : "/logbook/";
    return { kind: "redirect", location: target + url.search };
  }

  if (p === "/practice-exam" || p === "/practice-exam/") {
    return { kind: "redirect", location: "/practice-exam/technician/" + url.search };
  }

  if (p === "/llms.txt") return { kind: "not-found-text" };
  if (isSpaRoute(p)) return { kind: "shell" };
  return { kind: "not-found" };
}

/**
 * 规范域名 301（对全部路径生效，含 /api/*——OAuth start/callback 从 www 进来先落 apex）。
 * 非 www 主机返回 null。
 */
export function canonicalHostRedirect(url: URL): string | null {
  const host = url.hostname;
  if (!host.startsWith("www.") || host.length <= 4) return null;
  return `https://${host.slice(4)}${url.pathname}${url.search}`;
}

async function spaShell(request: Request, env: Env, status: 200 | 404): Promise<Response> {
  // 取壳：显式请求静态文件（原请求是未命中路径，直接透传会再次落到 not_found_handling）。
  // R17.3 预渲染后 /index.html 已是首页正文（带首页 head），不能再当壳用——否则 /account/、
  // /checkout/ 与 404 响应会先吐出首页内容 + 首页 canonical（R17.2「404 不带 canonical」回退）。
  // 壳 = web/scripts/prerender.mjs 落盘的空 #root 模板 public/spa-shell.html（随 sync-public 进 public/）。
  const shellUrl = new URL("/spa-shell.html", request.url);
  const shellReq = new Request(shellUrl, { method: request.method === "HEAD" ? "HEAD" : "GET" });
  const res = await env.ASSETS.fetch(shellReq);
  return withAssetHeaders(res, status, status === 404 ? "noindex" : null);
}

/**
 * 生产 CSP（Change「统计标签补装到正式站」）：此前站点页面无 Content-Security-Policy（只带
 * nosniff/HSTS/X-Robots-Tag）。仅放行五家统计标签（GA4/Clarity/GTM/Cloudflare/Plausible，
 * id 真源 = web/src/lib/site-config.json 的 analyticsTags）及其上报端点；不设 default-src 等
 * 收紧指令——图片/样式/字体/iframe/表单行为一律不变，整页跳转（OAuth 登录等）不受 CSP 约束。
 *   script-src  'self'（站点自身打包脚本）+ 'unsafe-inline'（预渲染 head 内联照旧）
 *               + googletagmanager.com（GA4 gtag.js / GTM gtm.js）、clarity.ms、
 *                 static.cloudflareinsights.com（beacon）、plausible.shipsolo.io（script.js）
 *   connect-src 'self'（同源 /api/*）+ region1.google-analytics.com、*.clarity.ms、
 *                 cloudflareinsights.com、plausible.shipsolo.io/api/event
 * 除上述 vendor 端点外本策略不含其他 URL。
 */
const PAGE_CSP = [
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.clarity.ms https://static.cloudflareinsights.com https://plausible.shipsolo.io",
  "connect-src 'self' https://region1.google-analytics.com https://*.clarity.ms https://cloudflareinsights.com https://plausible.shipsolo.io/api/event"
].join("; ");

/**
 * 经 ASSETS 绑定取回的响应不再套 public/_headers（仅资产层直出生效）→ 在此补齐 _headers /* 的安全头（nosniff / HSTS / 生产 CSP），契约不变。
 * noindex 仅 404 壳需要（R17.1）；200 壳/预渲染页的头与资产层直出保持一致。
 * CSP 覆盖经本函数出站的全部页面响应：预渲染 200 / SPA 壳 200 / 404 壳 / 斜杠规范化 307；301（www→apex、旧路由）为纯跳转，不带 CSP。
 */
function withAssetHeaders(res: Response, status: number, robots: string | null): Response {
  const headers = new Headers(res.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (robots) headers.set("X-Robots-Tag", robots);
  headers.set("Content-Security-Policy", PAGE_CSP);
  return new Response(res.body, { status, headers });
}

export async function handlePage(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const d = resolvePage(url);
  switch (d.kind) {
    case "redirect":
      return new Response(null, { status: 301, headers: { Location: d.location } });
    case "not-found-text":
      return new Response("Not Found\n", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
      });
  }
  // R17.3：页面路径先进 Worker（run_worker_first "/*"），所以要先问资产层——命中的是预渲染页
  // （<route>/index.html，带完整 head/canonical/JSON-LD）或 html_handling 的斜杠规范化 307（/pricing → /pricing/），
  // 原样返回；资产层 404（not_found_handling = "none"）才轮到壳/真 404。
  const asset = await env.ASSETS.fetch(request);
  if (asset.status !== 404) {
    // 非路由只接受资产层的规范化 307（/index.html → /）；200 一律不认——否则 /spa-shell 这类
    // html_handling 补扩展名命中的模板文件会以 200 裸露成空白页（软 404）。
    if (d.kind === "shell" || (asset.status >= 300 && asset.status < 400)) {
      return withAssetHeaders(asset, asset.status, null);
    }
  }
  if (d.kind === "not-found") return await spaShell(request, env, 404);
  return await spaShell(request, env, 200);
}
