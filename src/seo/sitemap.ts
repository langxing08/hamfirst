/**
 * R9.2 SEO：/sitemap.xml + /robots.txt（Worker 生成，按环境取 <loc> 域名）
 * 真源：R9.2 任务卡 ｜ 路由清单 src/seo/public-routes.generated.ts（生成器 scripts/gen-public-routes.mjs）
 *
 * 域名规则（读 env，不硬编码分支）：
 *   env.SITE_BASE_URL 有值（生产定域后 wrangler.toml [env.production.vars] 注入 https://hamfirst.com）
 *   → 用之；缺位（dev/staging）→ 用请求 origin（staging workers.dev 域自动正确）。
 */

import { PUBLIC_ROUTES, PUBLIC_ROUTE_LASTMOD } from "./public-routes.generated";
import { Env, methodNotAllowed } from "../common";

function baseUrl(request: Request, env: Env): string {
  const configured = env.SITE_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(request.url).origin;
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * 每条 <url> 的 <lastmod>（R17.1）：生成器按源文件 git 最近提交日产出（PUBLIC_ROUTE_LASTMOD）；
 * 缺位（不应发生）则省略该标签，绝不写入构建/部署时间。
 */
export function buildSitemapXml(base: string): string {
  const urls = PUBLIC_ROUTES.map((p) => {
    const lm = PUBLIC_ROUTE_LASTMOD[p];
    return (
      `  <url>\n    <loc>${xmlEscape(base + p)}</loc>\n` +
      (lm ? `    <lastmod>${lm}</lastmod>\n` : "") +
      `  </url>`
    );
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function buildRobotsTxt(base: string): string {
  return (
    `User-agent: *\n` +
    `Allow: /\n` +
    `Disallow: /account/\n` +
    `Disallow: /checkout/\n` +
    `Disallow: /api/\n` +
    `\n` +
    `Sitemap: ${base}/sitemap.xml\n`
  );
}

export async function handleSitemap(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed(["GET", "HEAD"]);
  }
  return new Response(buildSitemapXml(baseUrl(request, env)), {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export async function handleRobots(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed(["GET", "HEAD"]);
  }
  return new Response(buildRobotsTxt(baseUrl(request, env)), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
