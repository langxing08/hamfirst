/**
 * hamfirst.com Worker 入口 — R8.1（考证引擎阶段）
 * 真源：PRD moce-prd-ham-v0.4.md ｜ R8.1 任务卡 ｜ v1 契约 moshu-backend-contract-v1.md §0/§1
 * 红线：不部署（package.json deploy=exit 1）；routes 注释锁定 R10.5；staging 独立域+独立 D1（ADR-9）。
 */

import { Env, err, json, methodNotAllowed, rateLimit, clientIp, csrfOk } from "./common";
import { handleDevLogin, handleLogout, handleMe, handleSession, getSessionUser, handleGoogleStart, handleCallback, handleMockConsent } from "./auth";
import { handlePlans } from "./billing/pricing";
import { handleBillingMethods } from "./billing/ready";
import { handleCheckout, handleMockCheckoutPage, handleMockCheckoutConfirm, handleDevBillingEvent } from "./billing/checkout";
import { handleCancel } from "./billing/cancel";
import { handlePayPalWebhook, handleRefundQuote } from "./billing/paypal";
import { handleWaffoWebhook } from "./billing/waffo-pancake";
import { handlePayStatus, handlePayCheckout, handlePayReturn, handlePayPortal } from "./api/pay";
import { handleSiteEvent, handleSiteSettings } from "./events";
import { handleWaitlist } from "./waitlist";
import { handleTools } from "./api/tools";
import { handlePropagation } from "./api/propagation";
import { handleEntriesList, handleEntryCreate, handleEntryGet, handleEntryPatch, handleEntryDelete } from "./logbook/entries";
import { handleStats } from "./logbook/stats";
import { handleAdifExport, handleAdifImport } from "./logbook/adif-api";
import { handleSyncOverview, handleSyncQueue, handleSyncRun, handleSyncCredPut, handleSyncCredDelete, SYNC_SERVICES } from "./logbook/sync";
import { handleVoiceUsage } from "./logbook/voice";
import { handleSitemap, handleRobots } from "./seo/sitemap";
import { canonicalHostRedirect, handlePage } from "./seo/pages";
import {
  handlePools,
  handleExamStart,
  handleAnswer,
  handleFinish,
  handleReview,
  handleExplanation,
  handleHistory,
  handleReadiness,
} from "./exam";

const HL_LIMIT = 60; // health 60 次/分/IP
const HL_WINDOW = 60;

async function handleHealth(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed(["GET", "HEAD"]);
  }
  if (!(await rateLimit(env, "hl", clientIp(request), HL_LIMIT, HL_WINDOW))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": String(HL_WINDOW) } });
  }
  return json(200, { ok: true, version: env.VERSION ?? "dev-local", env: env.ENV_NAME ?? "dev" });
}

const EXAM_RE = /^\/api\/exams\/([0-9a-f]{16})(\/(answers|finish|review))?$/;
const QID_RE = /^\/api\/questions\/([A-Z]\d[A-Z]\d{2})\/explanation$/;
const ENTRY_RE = /^\/api\/logbook\/entries\/(\d+)$/;
const SYNC_RUN_RE = /^\/api\/logbook\/sync\/run\/([a-z]+)$/;
const SYNC_CRED_RE = /^\/api\/logbook\/sync\/credentials\/([a-z]+)$/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    // --- R17.1：www → apex 301（全路径含 /api/*，query 保留；CF 规则接口 token 无权限，故在 Worker 实现） ---
    const hostRedirect = canonicalHostRedirect(url);
    if (hostRedirect) return new Response(null, { status: 301, headers: { Location: hostRedirect } });
    // --- /terms → /legal/terms/ 301（KYB 条款审核直达；精确匹配 /terms 与 /terms/ 两种写法，query 保留；不影响其余路由/canonical 与 /legal/terms/ 本页） ---
    if (path === "/terms" || path === "/terms/") {
      const target = new URL("/legal/terms/", url); // Workers 的 Response.redirect 需绝对 URL；替换 path 后 search 丢失，故单独回填以保留查询参数
      target.search = url.search;
      return Response.redirect(target.toString(), 301);
    }
    // --- R9.2 SEO：sitemap/robots 由 Worker 按环境生成（run_worker_first 已含此二路径） ---
    if (path === "/sitemap.xml") return await handleSitemap(request, env);
    if (path === "/robots.txt") return await handleRobots(request, env);
    if (!path.startsWith("/api/")) {
      // --- R17.1：未命中静态文件的页面路径进 Worker 裁决（真 404 / www→apex 301 / /log→/logbook 301 / SPA 壳） ---
      return await handlePage(request, env);
    }
    try {
      if (path === "/api/health") return await handleHealth(request, env);
      if (path === "/api/waitlist") return await handleWaitlist(request, env);

      // --- 站点事件（Events 契约）：浏览器遥测落 D1 shipsite_events；匿名端点由校验+频控兜住（见 src/events.ts） ---
      if (path === "/api/_site/events") return await handleSiteEvent(request, env);

      // --- 站点设置（Change「统计装到正式站：clarity」）：GET /api/_site/settings 仅暴露 analyticsTags（公开只读，无会话/无 CSRF；实现见 src/events.ts） ---
      if (path === "/api/_site/settings") {
        if (request.method === "GET") return await handleSiteSettings(request, env);
        return methodNotAllowed(["GET"]);
      }

      // --- 工具簇（R8.4：calc/bands/morse/phonetics/abbreviations/propagation，全公开） ---
      if (path === "/api/propagation") return await handlePropagation(request, env);
      if (path.startsWith("/api/tools/")) return await handleTools(request, env, path);

      // --- 账号（R8.5：Google OAuth 真+mock 同码；dev 桩保留给考试引擎回归） ---
      if (path === "/api/dev/login") return await handleDevLogin(request, env);
      if (path === "/api/auth/google/start") {
        if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed(["GET", "HEAD"]);
        return await handleGoogleStart(request, env);
      }
      if (path === "/api/auth/callback") {
        if (request.method !== "GET") return methodNotAllowed(["GET"]);
        return await handleCallback(request, env);
      }
      if (path === "/api/auth/mock/consent") return await handleMockConsent(request, env);
      if (path === "/api/auth/session") {
        if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed(["GET", "HEAD"]);
        return await handleSession(request, env);
      }
      if (path === "/api/auth/logout") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        return await handleLogout(request, env);
      }
      if (path === "/api/me") return await handleMe(request, env);

      // --- 订阅与计费（R8.5） ---
      if (path === "/api/billing/plans") return await handlePlans(request, env);
      if (path === "/api/billing/methods") return await handleBillingMethods(request, env); // R17.7：公开只读能力位（同 /api/health：无会话/无 CSRF）
      if (path === "/api/billing/cancel") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        const user = await getSessionUser(request, env);
        if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
        return await handleCancel(request, env, user.id);
      }
      if (path === "/api/webhooks/paypal") return await handlePayPalWebhook(request, env); // 无 CSRF：安全=PayPal 证书签名验证
      if (path === "/api/webhooks/waffo") return await handleWaffoWebhook(request, env); // R15.1：安全=SDK 内嵌公钥 RSA-SHA256 验签
      if (path === "/api/billing/checkout") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
        const user = await getSessionUser(request, env);
        if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
        return await handleCheckout(request, env, user.id);
      }
      if (path === "/api/billing/mock/checkout") {
        if (request.method !== "GET") return methodNotAllowed(["GET"]);
        return await handleMockCheckoutPage(request, env);
      }
      if (path === "/api/billing/mock/checkout/confirm") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
        return await handleMockCheckoutConfirm(request, env);
      }
      if (path === "/api/billing/refund-quote") {
        const user = await getSessionUser(request, env);
        if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
        return await handleRefundQuote(request, env, user.id);
      }
      if (path === "/api/dev/billing-event") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
        return await handleDevBillingEvent(request, env);
      }

      // --- /api/pay/*（结账直达链路：/pricing 四档 CTA → Waffo 托管收银台 302；status/回跳/管理入口。实现见 src/api/pay.ts） ---
      if (path === "/api/pay/status") return await handlePayStatus(request, env); // 公开只读（同 /api/billing/methods）
      if (path === "/api/pay/checkout") return await handlePayCheckout(request, env); // GET 直达；登录/购买邮箱兜底在实现内
      if (path === "/api/pay/return") return await handlePayReturn(request, env); // successUrl 常量落点；权益走验签 webhook
      if (path === "/api/pay/portal") return await handlePayPortal(request, env); // 订阅管理入口（未登录 401+登录 cta）

      // --- 日志工作台（R8.7：entries CRUD/统计/ADIF 双向/同步中心骨架/语音额度） ---
      if (path === "/api/logbook/entries") {
        if (request.method === "GET") return await handleEntriesList(request, env);
        if (request.method === "POST") return await handleEntryCreate(request, env);
        return methodNotAllowed(["GET", "POST"]);
      }
      const enm = path.match(ENTRY_RE);
      if (enm) {
        if (request.method === "GET") return await handleEntryGet(request, env, enm[1]);
        if (request.method === "PATCH") return await handleEntryPatch(request, env, enm[1]);
        if (request.method === "DELETE") return await handleEntryDelete(request, env, enm[1]);
        return methodNotAllowed(["GET", "PATCH", "DELETE"]);
      }
      if (path === "/api/logbook/stats") {
        if (request.method === "GET") return await handleStats(request, env);
        return methodNotAllowed(["GET"]);
      }
      if (path === "/api/logbook/adif/export") {
        if (request.method === "GET") return await handleAdifExport(request, env);
        return methodNotAllowed(["GET"]);
      }
      if (path === "/api/logbook/adif/import") {
        if (request.method === "POST") return await handleAdifImport(request, env);
        return methodNotAllowed(["POST"]);
      }
      if (path === "/api/logbook/sync/overview") {
        if (request.method === "GET") return await handleSyncOverview(request, env);
        return methodNotAllowed(["GET"]);
      }
      if (path === "/api/logbook/sync/queue") {
        if (request.method === "POST") return await handleSyncQueue(request, env);
        return methodNotAllowed(["POST"]);
      }
      const srm = path.match(SYNC_RUN_RE);
      if (srm) {
        if (request.method === "POST") return await handleSyncRun(request, env, srm[1]);
        return methodNotAllowed(["POST"]);
      }
      const scm = path.match(SYNC_CRED_RE);
      if (scm) {
        if (request.method === "PUT") return await handleSyncCredPut(request, env, scm[1]);
        if (request.method === "DELETE") return await handleSyncCredDelete(request, env, scm[1]);
        return methodNotAllowed(["PUT", "DELETE"]);
      }
      if (path === "/api/logbook/voice/usage") {
        if (request.method === "POST") return await handleVoiceUsage(request, env);
        return methodNotAllowed(["POST"]);
      }

      // --- 题池与考证引擎 ---
      if (path === "/api/pools") return await handlePools(request, env);
      if (path === "/api/exams") return await handleExamStart(request, env, await getSessionUser(request, env));
      if (path === "/api/history") return await handleHistory(request, env, await getSessionUser(request, env));
      if (path === "/api/readiness") return await handleReadiness(request, env, await getSessionUser(request, env));

      const em = path.match(EXAM_RE);
      if (em) {
        const user = await getSessionUser(request, env);
        const sub = em[3];
        if (sub === "answers") return await handleAnswer(request, env, user, em[1]);
        if (sub === "finish") return await handleFinish(request, env, user, em[1]);
        if (sub === "review") return await handleReview(request, env, user, em[1]);
        // GET /api/exams/:id = 卷面复盘别名（同 review 语义）
        if (request.method === "GET") return await handleReview(request, env, user, em[1]);
        return methodNotAllowed(["GET", "POST"]);
      }
      const qm = path.match(QID_RE);
      if (qm) return await handleExplanation(request, env, await getSessionUser(request, env), qm[1]);

      return err(404, "NOT_FOUND"); // 未知 /api/* 一律 404 JSON（契约 §1）
    } catch (e) {
      console.error("unhandled", e);
      return err(500, "INTERNAL");
    }
  },
};
