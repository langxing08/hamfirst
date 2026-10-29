/** POST /api/waitlist — v1 契约 §2.4 原样移植（R8-v1b），source 枚举按 PRD v0.4 增补 journey */

import { Env, err, json, methodNotAllowed, csrfOk, rateLimit, clientIp } from "./common";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // 简化 RFC 正则
const EMAIL_MAX = 254;
const SOURCES = new Set(["exam_result", "log_placeholder", "journey"]);
const WL_LIMIT = 5; // 5 次/时/IP
const WL_WINDOW = 3600;

export async function handleWaitlist(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  if (!(await rateLimit(env, "wl", clientIp(request), WL_LIMIT, WL_WINDOW))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": String(WL_WINDOW) } });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const { email, source } = (body ?? {}) as { email?: unknown; source?: unknown };
  if (typeof email !== "string" || email.length > EMAIL_MAX || !EMAIL_RE.test(email.trim())) {
    return err(400, "EMAIL_INVALID");
  }
  if (typeof source !== "string" || !SOURCES.has(source)) {
    return err(400, "SOURCE_INVALID");
  }
  const r = await env.DB.prepare("INSERT OR IGNORE INTO waitlist (email, source) VALUES (?, ?)")
    .bind(email.trim(), source)
    .run();
  // 库级幂等（UNIQUE(email)）：首次 201 / 重复 200，响应体一致，不暴露存在性
  return json(r.meta.changes === 1 ? 201 : 200, { ok: true });
}
