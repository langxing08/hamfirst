/** 通用：响应/错误体/CSRF/KV 频控/Cookie（自 moshu-backend-contract-v1 §0 承接） */

export interface Env {
  DB: D1Database;
  WL_KV: KVNamespace;
  BUCKET: R2Bucket;
  RATELIMIT_SALT: string;
  /** 可选：SWPC 上游覆盖（降级实测/私有镜像用）；缺省 services.swpc.noaa.gov */
  SWPC_BASE?: string;
  /** R8.5 账号+订阅：全部可选 secret（R11 wrangler secret put 注入；.dev.vars 本地自测值已 gitignore）
   *  纪律：GOOGLE_CLIENT_ID 缺位+ENV_NAME=dev → OAuth 走 mock client；staging/prod 缺位=501 */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string; // 缺省=请求 origin + /api/auth/callback（R11 定域后可显式覆盖）
  /** R11.1 PayPal（Subscriptions API）：staging=sandbox key / production=live key
   *  缺 PAYPAL_CLIENT_ID/SECRET（或 webhook 缺 PAYPAL_WEBHOOK_ID）→ checkout/webhook/cancel 501 NOT_READY；
   *  dev 缺位 → mock 收银台（沿用 R8.5 降级模式）。已废弃：WAFFO_WEBHOOK_SECRET/WAFFO_API_KEY/WAFFO_API_BASE（R11.1 下线）*/
  PAYPAL_MODE?: string; // "sandbox" | "live"（决定 api-m 域名）
  PAYPAL_API_BASE?: string; // 可选上游覆盖（本地自测 mock，同 SWPC_BASE 纪律）
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  PAYPAL_WEBHOOK_ID?: string; // /v1/notifications/verify-webhook-signature 必填
  PAYPAL_PLAN_BASIC_MONTHLY?: string; // scripts/paypal-setup.mjs 产出后回填（vars 非密）
  PAYPAL_PLAN_BASIC_YEARLY?: string;
  PAYPAL_PLAN_PRO_MONTHLY?: string;
  PAYPAL_PLAN_PRO_YEARLY?: string;
  /** R15.1 Waffo Pancake（MoR 卡支付，与 PayPal 并存）：
   *  缺 WAFFO_MERCHANT_ID/PRIVATE_KEY（或产品 vars 未回填）→ checkout(webhook 同理) 501 NOT_READY；
   *  dev 缺位 → mock 收银台（与 PayPal 同一降级模式）。
   *  私钥支持 PEM/base64 两种格式（SDK 自动归一）；凭据=secrets，产品/店铺 id=vars 非密。 */
  WAFFO_MERCHANT_ID?: string;
  WAFFO_PRIVATE_KEY?: string;
  WAFFO_STORE_ID?: string; // 现有店铺 STO_3FqprCiCm5qMGZGdSGYqEe（勿再建店）
  WAFFO_PROD_BASIC_MONTHLY?: string; // scripts/waffo-setup.mjs 产出后回填
  WAFFO_PROD_BASIC_YEARLY?: string;
  WAFFO_PROD_PRO_MONTHLY?: string;
  WAFFO_PROD_PRO_YEARLY?: string;
  /** 退款费率 env 配置（老板 2026-11-04 终裁：PayPal Checkout 3.49%+$0.49，退款不退原始手续费）；
   *  缺省回落 pricing.ts 默认值（同为 3.49/0.49，代码不散写） */
  REFUND_FEE_PERCENT?: string;
  REFUND_FEE_FIXED?: string;
  ENV_NAME?: string;
  VERSION?: string;
  /** R8.7 同步中心：凭据加密主密钥（Workers Secret；缺位 dev=本地派生桩自测，staging/prod=501） */
  SYNC_MASTER_KEY?: string;
  /** R9.2 SEO：<loc>/Sitemap 绝对域名；生产 [env.production.vars] 注入 https://hamfirst.com，
   *  dev/staging 缺位 → 用请求 origin（staging workers.dev 自动正确） */
  SITE_BASE_URL?: string;
  ASSETS: Fetcher;
}

export type ErrCode =
  | "EMAIL_INVALID"
  | "SOURCE_INVALID"
  | "RATE_LIMITED"
  | "CSRF_REJECTED"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "VALIDATION_FAILED"
  | "LOGIN_REQUIRED"
  | "QUOTA_EXCEEDED"
  | "TRIAL_USED"
  | "NOT_READY"
  | "SIGNATURE_INVALID"
  | "UNAUTHENTICATED" // R8.5b：/api/auth/session 游客态 401（契约 §3：401 非错误态）
  | "CALLSIGN_INVALID" // R8.5b：PATCH /api/me 呼号校验失败（契约 §4）
  | "GRID_INVALID" // R8.5b：PATCH /api/me 网格校验失败（契约 §4）
  | "LICENSE_INVALID" // R8.5b：PATCH /api/me 执照档枚举外（契约 §4）
  | "NO_SUBSCRIPTION" // R8.5b：POST /api/billing/cancel 无订阅（契约 §8）
  | "ALREADY_SUBSCRIBED" // R17.5：POST /api/billing/checkout 已有 active/past_due 订阅（契约 §8 → 409；换档走 /api/billing/cancel 再订，不开新 checkout）
  | "READ_ONLY" // R8.5b+R8.7 收敛：取消后只读写入口统一 403（契约 §8；R8.7 日志写入口同用此码）
  | "UPGRADE_REQUIRED" // R8.7：档位门（Pro 工作台/同步/语音）——free 档触点给升级引导
  | "EXPORT_WINDOW_CLOSED" // R8.7：取消后 90 天导出窗口已过（§10.2）
  | "INTERNAL";

const ERR_MSG: Record<ErrCode, string> = {
  EMAIL_INVALID: "Please enter a valid email address.",
  SOURCE_INVALID: "Invalid submission source.",
  RATE_LIMITED: "Too many attempts, try again later.",
  CSRF_REJECTED: "Request rejected.",
  NOT_FOUND: "Not found.",
  METHOD_NOT_ALLOWED: "Method not allowed.",
  VALIDATION_FAILED: "Invalid request body.",
  LOGIN_REQUIRED: "Sign in to continue.",
  QUOTA_EXCEEDED: "Monthly free limit reached.",
  TRIAL_USED: "Free trial already used on this device.",
  NOT_READY: "This content is not available yet.",
  SIGNATURE_INVALID: "Invalid signature.",
  UNAUTHENTICATED: "Not signed in.",
  CALLSIGN_INVALID: "Callsign must be 3-10 letters and digits, e.g. KE0ABC.",
  GRID_INVALID: "Grid must be a 4 or 6 character Maidenhead locator, e.g. DN70.",
  LICENSE_INVALID: "License class must be Technician, General, or Extra.",
  NO_SUBSCRIPTION: "No subscription to cancel.",
  ALREADY_SUBSCRIBED: "You already have an active subscription — manage it from Account.",
  READ_ONLY: "Your paid plan has ended, so your account is read-only. Resubscribe to keep editing.", // R19.2：只读从到期日起，不是取消当下
  UPGRADE_REQUIRED: "This feature is part of a paid plan.",
  EXPORT_WINDOW_CLOSED: "Your 90-day export window has closed.",
  INTERNAL: "Something went wrong. Please try again.",
};

export function baseHeaders(extra?: Record<string, string>): Headers {
  const h = new Headers(extra);
  h.set("content-type", "application/json; charset=utf-8");
  h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  h.set("X-Content-Type-Options", "nosniff");
  return h;
}

export function json(status: number, body: unknown, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: baseHeaders(extra) });
}

/**
 * 统一错误体。owner 全站原则：一切 limit/门控触点先给升级引导——
 * action 字段固定 {kind, url}，前端照此渲染引导卡（登录墙或 Upgrade CTA）。
 * kind=manage（R17.5）：已有订阅的 checkout 拒绝 → 引到账户页管理入口（非升级、非登录）。
 */
export function err(
  status: number,
  code: ErrCode,
  opts?: { cta?: { kind: "login" | "upgrade" | "manage"; url: string }; headers?: Record<string, string> },
): Response {
  return json(status, { error: { code, message: ERR_MSG[code], ...(opts?.cta ? { action: opts.cta } : {}) } }, opts?.headers);
}

export function methodNotAllowed(allow: string[]): Response {
  return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: allow.join(", ") } });
}

/** mutating 请求强制 Origin/Sec-Fetch-Site 同源（契约 §0） */
export function csrfOk(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (origin !== null) return origin === new URL(request.url).origin;
  const sfs = request.headers.get("Sec-Fetch-Site");
  if (sfs !== null) return sfs === "same-origin";
  return false;
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "127.0.0.1";
}

/** KV 频控：只存加盐哈希计数，D1 不落 IP（ADR-2） */
export async function rateLimit(
  env: Env,
  prefix: string,
  ip: string,
  limit: number,
  windowSec: number,
): Promise<boolean> {
  const key = `${prefix}:${await sha256Hex(ip + env.RATELIMIT_SALT)}`;
  const cur = parseInt((await env.WL_KV.get(key)) ?? "0", 10);
  if (cur >= limit) return false;
  await env.WL_KV.put(key, String(cur + 1), { expirationTtl: windowSec });
  return true;
}

// ---------- Cookie ----------

export function getCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("Cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function cookieHeader(
  request: Request,
  name: string,
  value: string,
  maxAgeSec: number,
): Record<string, string> {
  const secure = new URL(request.url).protocol === "https:";
  return { "Set-Cookie": `${name}=${value}; Max-Age=${maxAgeSec}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}` };
}

export function randomToken(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** 当前自然月 'YYYY-MM'（按 UTC；配额重置口径进 API 文档） */
export function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}
