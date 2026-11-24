/**
 * R17.1 SEO P0 后端：非 /api/* 页面路由的 Worker 侧裁决（真 404 / 规范域名 301 / 旧路由 301）
 * 真源：R17.1 任务卡 ｜ moyin-seo-geo-audit-v2.md P0-1/P0-2/P0-5
 *
 * 生效前提：wrangler [assets] not_found_handling = "none" —— 命中静态文件由资产层直接回（不进 Worker、
 * 不计费），未命中（SPA 深链/死链）才进本模块。此前 "single-page-application" 让任何死链回 200 壳（软 404）。
 *
 * 裁决顺序：
 *   1. www.<host> → https://<host> + 原 path + 原 query（301；/api/* 含 OAuth 回调一并跳——从 www 发起的
 *      登录先落 apex 再起 state cookie，callback 仍走 apex URI）
 *   2. /log、/log/、/log/<sub> → /logbook/…（301，query 保留；子路径映射到存在的 /logbook/<sub>/，
 *      不存在的子路径回 /logbook/ —— 与路由表 Navigate 语义一致）
 *   3. /llms.txt → 404 text/plain（不建真 llms.txt——老板已拍板；也不回 SPA 壳）
 *   4. 命中 SPA_ROUTES（路由表全量，含私有/重定向/:level 展开；容忍无尾斜杠）→ SPA 壳 200
 *   5. 其余 → 404 状态码 + SPA 壳（浏览器端渲染现有 NotFoundPage）+ X-Robots-Tag: noindex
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
  // 取壳：显式请求 /index.html（原请求是未命中路径，直接透传会再次落到 not_found_handling）
  const shellUrl = new URL("/index.html", request.url);
  const shellReq = new Request(shellUrl, { method: request.method === "HEAD" ? "HEAD" : "GET" });
  const res = await env.ASSETS.fetch(shellReq);
  const headers = new Headers(res.headers);
  // 经 ASSETS 绑定取回的响应不再套 public/_headers（仅资产层直出生效）→ 在此补齐 _headers /* 的两条安全头，契约不变
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (status === 404) headers.set("X-Robots-Tag", "noindex");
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
    case "not-found":
      return await spaShell(request, env, 404);
    default:
      return await spaShell(request, env, 200);
  }
}
