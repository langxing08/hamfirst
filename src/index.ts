/**
 * hamfirst.com Worker 入口 — R8.1（考证引擎阶段）
 * 真源：PRD moce-prd-ham-v0.4.md ｜ R8.1 任务卡 ｜ v1 契约 moshu-backend-contract-v1.md §0/§1
 * 红线：不部署（package.json deploy=exit 1）；routes 注释锁定 R10.5；staging 独立域+独立 D1（ADR-9）。
 */

import { Env, err, json, methodNotAllowed, rateLimit, clientIp } from "./common";
import { handleDevLogin, handleLogout, handleMe, getSessionUser } from "./auth";
import { handleWaitlist } from "./waitlist";
import { handleTools } from "./api/tools";
import { handlePropagation } from "./api/propagation";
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) {
      // 静态层兜底（正常情况下 assets 层先行，此处仅 run_worker_first 未覆盖时的安全网）
      return env.ASSETS.fetch(request);
    }
    try {
      if (path === "/api/health") return await handleHealth(request, env);
      if (path === "/api/waitlist") return await handleWaitlist(request, env);

      // --- 工具簇（R8.4：calc/bands/morse/phonetics/abbreviations/propagation，全公开） ---
      if (path === "/api/propagation") return await handlePropagation(request, env);
      if (path.startsWith("/api/tools/")) return await handleTools(request, env, path);

      // --- 账号（OAuth 端点=账号阶段开做；dev 桩仅 dev 环境） ---
      if (path === "/api/dev/login") return await handleDevLogin(request, env);
      if (path === "/api/auth/logout") {
        if (request.method !== "POST") return methodNotAllowed(["POST"]);
        return await handleLogout(request, env);
      }
      if (path === "/api/me") return await handleMe(request, env);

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
