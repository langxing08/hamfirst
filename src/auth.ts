/** 会话与用户 + Google OAuth（R8.5 任务 1）
 *  真流：/api/auth/google/start → Google authorize（state+PKCE）→ /api/auth/callback → code 交换 + id_token 验签 → 会话
 *  mock：GOOGLE_CLIENT_ID 缺位且 ENV_NAME=dev → /api/auth/mock/consent 模拟 consent 页，code 走同形 KV 交换（全流程可自测）
 *  凭据到位=只改 env（wrangler secret put / .dev.vars），零代码改动。
 */

import { Env, err, getCookie, json, randomToken, sha256Hex, cookieHeader, csrfOk, rateLimit, clientIp } from "./common";
import { getEntitlements } from "./billing/entitlements";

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
  const ent = await getEntitlements(env, user.id);
  return json(200, { user, entitlements: ent });
}

// ====================== Google OAuth（R8.5） ======================

const OAUTH_STATE_COOKIE = "hf_oauth_state";
const OAUTH_STATE_TTL = 600; // 10 分钟
const OAUTH_CODE_TTL = 120;
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";
const AUTH_RATE_LIMIT = 10; // 次/分/IP

const b64url = (b: Uint8Array): string => {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

function isMockMode(env: Env): boolean {
  // 凭据未到位：dev 环境 mock client；staging/prod 缺凭据=明确 501（不开 mock 后门）
  return !env.GOOGLE_CLIENT_ID && (env.ENV_NAME ?? "dev") === "dev";
}

function redirectUri(request: Request, env: Env): string {
  return env.GOOGLE_REDIRECT_URI ?? `${new URL(request.url).origin}/api/auth/callback`;
}

function safeNextFrom(url: URL): string {
  const next = url.searchParams.get("next");
  if (next && /^\/[^/]/.test(next)) return next;
  return "/";
}

/** GET /api/auth/google/start —— 302 到 Google authorize；mock 模式 302 到站内 mock consent */
export async function handleGoogleStart(request: Request, env: Env): Promise<Response> {
  if (!(await rateLimit(env, "oa", clientIp(request), AUTH_RATE_LIMIT, 60))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": "60" } });
  }
  const url = new URL(request.url);
  const next = safeNextFrom(url);
  const state = randomToken();
  const verifier = randomToken();
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const nonce = randomToken().slice(0, 32);
  await env.WL_KV.put(`oa:${state}`, JSON.stringify({ verifier, nonce, next }), { expirationTtl: OAUTH_STATE_TTL });

  const authorizeUrl = env.GOOGLE_CLIENT_ID
    ? `${GOOGLE_AUTH}?${new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri(request, env),
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: "S256",
        prompt: "select_account",
      })}`
    : `/api/auth/mock/consent?${new URLSearchParams({ state, next })}`;

  if (!env.GOOGLE_CLIENT_ID && !isMockMode(env)) {
    return err(501, "NOT_READY"); // staging/prod 凭据未配
  }
  return new Response(null, {
    status: 302,
    headers: { Location: authorizeUrl, ...cookieHeader(request, OAUTH_STATE_COOKIE, state, OAUTH_STATE_TTL) },
  });
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** GET/POST /api/auth/mock/consent —— mock consent 页（dev only；零色值） */
export async function handleMockConsent(request: Request, env: Env): Promise<Response> {
  if (!isMockMode(env)) return err(404, "NOT_FOUND");
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";

  if (request.method === "GET") {
    if (!/^[0-9a-f]{64}$/.test(state)) return err(400, "VALIDATION_FAILED");
    if (!(await env.WL_KV.get(`oa:${state}`))) return err(400, "VALIDATION_FAILED");
    const next = safeNextFrom(url);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Mock Google sign-in (dev)</title></head>
<body><h1>Mock Google sign-in — dev only</h1>
<form method="POST" action="/api/auth/mock/consent">
  <input type="hidden" name="state" value="${esc(state)}">
  <input type="hidden" name="next" value="${esc(next)}">
  <label>Email <input type="email" name="email" required placeholder="you@example.com"></label><br>
  <label>Name <input type="text" name="name" placeholder="Test User"></label><br>
  <button type="submit">Continue (mock Google)</button>
</form></body></html>`;
    return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "GET, POST" } });
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  const form = await request.formData();
  const st = String(form.get("state") ?? "");
  const nextParam = String(form.get("next") ?? "/");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nameRaw = String(form.get("name") ?? "").trim();
  if (!/^[0-9a-f]{64}$/.test(st)) return err(400, "VALIDATION_FAILED");
  const stored = await env.WL_KV.get(`oa:${st}`);
  if (!stored) return err(400, "VALIDATION_FAILED"); // state 一次性，过期/重放拒绝
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return err(400, "VALIDATION_FAILED");
  const name = nameRaw ? nameRaw.slice(0, 100) : null;

  const code = randomToken();
  // 注意：state 只在 callback 一次性消费（consent 不删，供 callback 校验+删除）
  await env.WL_KV.put(`oac:${code}`, JSON.stringify({ email, name }), { expirationTtl: OAUTH_CODE_TTL });
  const next = /^\/[^/]/.test(nextParam) ? nextParam : JSON.parse(stored).next ?? "/";
  return new Response(null, { status: 302, headers: { Location: `/api/auth/callback?code=${code}&state=${st}&next=${encodeURIComponent(next)}` } });
}

async function verifyGoogleIdToken(idToken: string, env: Env, expectedNonce: string): Promise<{ sub: string; email: string; name: string | null } | null> {
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  const b64pad = (s: string): string => s.padEnd(Math.ceil(s.length / 4) * 4, "=");
  const dec = (s: string): unknown => JSON.parse(atob(b64pad(s.replace(/-/g, "+").replace(/_/g, "/"))));
  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = dec(parts[0]) as typeof header;
    payload = dec(parts[1]) as typeof payload;
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || !header.kid) return null;

  // JWKS 取 key（Google 轮换；每次回调取一次，量级足够）
  const jwks = (await (await fetch(GOOGLE_JWKS)).json()) as { keys: Array<Record<string, string>> };
  const jwk = jwks.keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk as unknown as JsonWebKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const sigB64 = parts[2].replace(/-/g, "+").replace(/_/g, "/");
  const sigBin = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));
  const okSig = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sigBin, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!okSig) return null;

  const iss = payload.iss === "https://accounts.google.com" || payload.iss === "accounts.google.com";
  const aud = payload.aud === env.GOOGLE_CLIENT_ID;
  const exp = typeof payload.exp === "number" && payload.exp > Date.now() / 1000 - 60;
  const nonce = payload.nonce === expectedNonce;
  const emailVerified = payload.email_verified === true;
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
  if (!(iss && aud && exp && nonce && emailVerified && sub && email)) return null;
  return { sub, email, name: typeof payload.name === "string" ? payload.name.slice(0, 100) : null };
}

async function upsertGoogleUser(env: Env, googleSub: string, email: string, name: string | null): Promise<number | null> {
  await env.DB.prepare(
    `INSERT INTO users (google_sub, email, name) VALUES (?, ?, ?)
     ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, name = COALESCE(excluded.name, users.name), updated_at = datetime('now')`,
  )
    .bind(googleSub, email, name)
    .run();
  const row = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(googleSub).first<{ id: number }>();
  return row?.id ?? null;
}

async function issueSession(request: Request, env: Env, userId: number): Promise<{ "Set-Cookie": string }> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString();
  await env.DB.prepare("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)")
    .bind(userId, await sha256Hex(token), expiresAt)
    .run();
  return { "Set-Cookie": cookieHeader(request, SESSION_COOKIE, token, SESSION_TTL_SEC)["Set-Cookie"] };
}

/** GET /api/auth/callback —— code 交换（真 Google token endpoint / mock KV）+ 建会话 + 302 next */
export async function handleCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const cookieState = getCookie(request, OAUTH_STATE_COOKIE);
  if (!code || !/^[0-9a-f]{64}$/.test(state) || !cookieState || cookieState !== state) {
    return err(400, "VALIDATION_FAILED"); // state 不匹配=CSRF/重放，拒
  }
  const storedRaw = await env.WL_KV.get(`oa:${state}`);
  if (!storedRaw) return err(400, "VALIDATION_FAILED");
  const stored = JSON.parse(storedRaw) as { verifier: string; nonce: string; next: string };
  await env.WL_KV.delete(`oa:${state}`);

  let userId: number | null = null;
  if (env.GOOGLE_CLIENT_ID) {
    // ---- 真 code 交换 ----
    const tokResp = await fetch(GOOGLE_TOKEN, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri(request, env),
        grant_type: "authorization_code",
        code_verifier: stored.verifier,
      }),
    });
    if (!tokResp.ok) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
    const tok = (await tokResp.json()) as { id_token?: string };
    if (!tok.id_token) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
    const ident = await verifyGoogleIdToken(tok.id_token, env, stored.nonce);
    if (!ident) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
    userId = await upsertGoogleUser(env, ident.sub, ident.email, ident.name);
  } else if (isMockMode(env)) {
    // ---- mock code 交换（同形：一次性票据 + 交换后失效） ----
    const raw = await env.WL_KV.get(`oac:${code}`);
    if (!raw) return err(400, "VALIDATION_FAILED");
    await env.WL_KV.delete(`oac:${code}`);
    const ident = JSON.parse(raw) as { email: string; name: string | null };
    userId = await upsertGoogleUser(env, `mock:${ident.email}`, ident.email, ident.name);
  } else {
    return err(501, "NOT_READY");
  }
  if (!userId) return err(500, "INTERNAL");

  const sess = await issueSession(request, env, userId);
  const headers = new Headers({ Location: stored.next ?? "/" });
  headers.append("Set-Cookie", Object.values(sess)[0]);
  headers.append("Set-Cookie", `${OAUTH_STATE_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`);
  return new Response(null, { status: 302, headers });
}
