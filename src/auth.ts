/** 会话与用户（OAuth 端点=账号阶段开做；本阶段提供会话校验 + dev 专用登录桩供自测） */

import { Env, err, getCookie, json, randomToken, sha256Hex, cookieHeader } from "./common";

export const SESSION_COOKIE = "hf_sess";
export const ANON_COOKIE = "hf_anon";
const SESSION_TTL_SEC = 30 * 24 * 3600;
const ANON_TTL_SEC = 365 * 24 * 3600;

export interface SessionUser {
  id: number;
  email: string;
  name: string | null;
  plan: "free" | "basic" | "pro";
  license_class: string | null;
  callsign: string | null;
}

export async function getSessionUser(request: Request, env: Env): Promise<SessionUser | null> {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.plan, u.license_class, u.callsign, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
  )
    .bind(tokenHash)
    .first<SessionUser & { expires_at: string }>();
  if (!row) return null;
  if (row.expires_at <= new Date().toISOString()) return null;
  const { expires_at: _drop, ...user } = row;
  return user;
}

/** dev 环境登录桩：POST /api/dev/login {email,name} → 建/取用户+发会话。staging/prod 一律 404。 */
export async function handleDevLogin(request: Request, env: Env): Promise<Response> {
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(404, "NOT_FOUND");
  let body: { email?: unknown; name?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return err(400, "VALIDATION_FAILED");
  }
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 100) : null;
  const googleSub = `dev:${email}`; // 桩账户，账号阶段换真 google_sub（同一行升级，不迁移数据）
  await env.DB.prepare(
    `INSERT INTO users (google_sub, email, name) VALUES (?, ?, ?)
     ON CONFLICT(google_sub) DO UPDATE SET updated_at = datetime('now')`,
  )
    .bind(googleSub, email, name)
    .run();
  const user = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(googleSub).first<{ id: number }>();
  if (!user) return err(500, "INTERNAL");
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString();
  await env.DB.prepare("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)")
    .bind(user.id, await sha256Hex(token), expiresAt)
    .run();
  return json(200, { ok: true, user_id: user.id, email }, cookieHeader(request, SESSION_COOKIE, token, SESSION_TTL_SEC));
}

export async function handleLogout(request: Request, env: Env): Promise<Response> {
  const token = getCookie(request, SESSION_COOKIE);
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
  }
  return json(200, { ok: true }, cookieHeader(request, SESSION_COOKIE, "", 0));
}

/** 账号阶段预告位（契约补丁口径：只列路由名不展开） */
export async function handleMe(request: Request, env: Env): Promise<Response> {
  const user = await getSessionUser(request, env);
  if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  return json(200, { user });
}
