/**
 * 会话/账号 API 客户端（R8.6）
 * 端点照 moshu-backend-contract-v1.md §3/§7：
 *   GET  /api/auth/session        → { user } | 401（游客态，非错误态）
 *   PATCH /api/me                 → 更新 callsign/grid/license_class
 *   POST /api/billing/checkout     → { checkout_url }
 *   POST /api/billing/cancel       → { status, period_end, canceled_at }
 * R9 联调前静态站无后端：网络失败/404 一律按游客态降级，不抛错打断渲染。
 */

export type Plan = 'free' | 'basic' | 'pro'
export type LicenseClass = 'TECHNICIAN' | 'GENERAL' | 'EXTRA'

export interface SubscriptionInfo {
  plan: 'basic' | 'pro'
  status: 'active' | 'canceled' | 'past_due'
  /** ISO8601 UTC */
  period_end: string
  canceled_at: string | null
}

export interface User {
  id: number
  email: string
  callsign: string | null
  grid: string | null
  license_class: LicenseClass | null
  plan: Plan
  subscription: SubscriptionInfo | null
  has_migrated: boolean
}

export type SessionState =
  | { kind: 'loading' }
  | { kind: 'guest' }
  | { kind: 'user'; user: User }

async function api<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    })
    if (res.status === 401) return null
    if (!res.ok) throw new Error(`${path} → ${res.status}`)
    return (await res.json()) as T
  } catch (err) {
    // 后端未接入（静态预览 404/HTML）或网络失败：按游客态降级
    if (err instanceof Error && /→ \d{3}$/.test(err.message)) throw err
    return null
  }
}

export async function fetchSessionState(): Promise<SessionState> {
  try {
    const data = await api<{ user: User }>('/api/auth/session')
    return data ? { kind: 'user', user: data.user } : { kind: 'guest' }
  } catch {
    return { kind: 'guest' }
  }
}

export interface MePatch {
  callsign?: string
  grid?: string
  license_class?: LicenseClass | null
}

/** PATCH /api/me；成功返回更新后 User，校验失败返回服务端错误码 */
export async function patchMe(
  patch: MePatch,
): Promise<{ ok: true; user: User } | { ok: false; code: string }> {
  try {
    const res = await fetch('/api/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    if (res.ok) return { ok: true, user: (await res.json()) as User }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null
    return { ok: false, code: body?.error?.code ?? 'REQUEST_FAILED' }
  } catch {
    return { ok: false, code: 'NETWORK' }
  }
}

/* ---------- Waitlist（未上线功能「Notify me」邮箱收集，R17.6） ---------- */

/** 与后端 src/waitlist.ts 的 source 枚举逐字一致；多出的值后端回 400 SOURCE_INVALID */
export type WaitlistSource = 'exam_result' | 'log_placeholder' | 'journey'

/** 与后端 EMAIL_RE 同口径（简化 RFC 正则） */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * POST /api/waitlist {email, source}——首次 201 / 重复 200（库级幂等，响应体一致）。
 * 失败回后端错误码：EMAIL_INVALID / SOURCE_INVALID / RATE_LIMITED / CSRF_REJECTED；
 * 静态预览无后端或断网回 NETWORK。调用方必须据 ok 分支，失败不得假装成功。
 */
export async function joinWaitlist(
  email: string,
  source: WaitlistSource,
): Promise<{ ok: true } | { ok: false; code: string }> {
  try {
    const res = await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), source }),
    })
    if (res.ok) return { ok: true }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null
    return { ok: false, code: body?.error?.code ?? 'REQUEST_FAILED' }
  } catch {
    return { ok: false, code: 'NETWORK' }
  }
}

export interface CheckoutResult {
  checkout_url: string
}

/** POST /api/billing/checkout（PayPal）——请求体 {tier, billing_cycle}，字段名对齐仓内后端
 *  src/billing/checkout.ts handleCheckout（billing_cycle 缺省=yearly）。
 *  R17.4 修复：此前发 {plan: cycle, tier}，后端读不到 billing_cycle → 月付被按年付下单（金额错 10 倍）。 */
export async function startCheckout(
  tier: 'basic' | 'pro',
  cycle: 'monthly' | 'yearly',
): Promise<{ ok: true; url: string } | { ok: false; code: string }> {
  try {
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier, billing_cycle: cycle }),
    })
    if (res.ok) {
      const data = (await res.json()) as CheckoutResult
      return { ok: true, url: data.checkout_url }
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null
    return { ok: false, code: body?.error?.code ?? `HTTP_${res.status}` }
  } catch {
    return { ok: false, code: 'NETWORK' }
  }
}

/** 卡支付入口（R15.2 Waffo Pancake）：POST /api/billing/checkout provider=waffo
 *  请求体对齐仓内后端 src/billing/checkout.ts（R15.1）：{tier, billing_cycle, provider} → {checkout_url}。
 *  startCheckout（PayPal）自 R17.4 起同口径传 billing_cycle，两条链路请求体字段名一致（仅 provider 不同）。 */
export async function startCardCheckout(
  tier: 'basic' | 'pro',
  cycle: 'monthly' | 'yearly',
): Promise<{ ok: true; url: string } | { ok: false; code: string }> {
  try {
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier, billing_cycle: cycle, provider: 'waffo' }),
    })
    if (res.ok) {
      const data = (await res.json()) as CheckoutResult
      return { ok: true, url: data.checkout_url }
    }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null
    return { ok: false, code: body?.error?.code ?? `HTTP_${res.status}` }
  } catch {
    return { ok: false, code: 'NETWORK' }
  }
}

/* ---------- 支付方式能力端点（R17.8；后端 R17.7 墨枢） ---------- */

/** GET /api/billing/methods 响应体——字段名即契约：{paypal, waffo} */
export interface BillingMethods {
  paypal: boolean
  waffo: boolean
}

/** 请求超时（任务卡口径 2s）：超时/失败/形状不对一律按「都不可用」处理 */
export const BILLING_METHODS_TIMEOUT_MS = 2000;

/** 两个通道都不可用（失败兜底值） */
export const NO_BILLING_METHODS: BillingMethods = { paypal: false, waffo: false };

/**
 * GET /api/billing/methods → {paypal, waffo}。
 * 任何异常（断网 / 非 2xx / 超 2s / 响应体不是两个布尔）都回 NO_BILLING_METHODS：
 * 钱的入口宁可少显示，绝不因为探测失败亮出点了会报错的按钮。
 * 不缓存（后端 no-store），每次进页现问。
 */
export async function fetchBillingMethods(): Promise<BillingMethods> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), BILLING_METHODS_TIMEOUT_MS);
  try {
    const res = await fetch('/api/billing/methods', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) return NO_BILLING_METHODS;
    return parseBillingMethods(await res.json());
  } catch {
    return NO_BILLING_METHODS;
  } finally {
    clearTimeout(timer);
  }
}

/** 响应体必须是 {paypal: boolean, waffo: boolean}；缺字段/非布尔一律视为未开放 */
export function parseBillingMethods(body: unknown): BillingMethods {
  if (typeof body !== 'object' || body === null) return NO_BILLING_METHODS;
  const b = body as Record<string, unknown>;
  if (typeof b.paypal !== 'boolean' || typeof b.waffo !== 'boolean') return NO_BILLING_METHODS;
  return { paypal: b.paypal, waffo: b.waffo };
}

/** 付款页支付区的三种展示态 */
export type CheckoutPaymentView = 'loading' | 'closed' | 'ready';

/** undefined=请求进行中（占位）；两个都不可用=诚实面板；其余=按 enabled 渲染按钮 */
export function checkoutPaymentView(methods: BillingMethods | undefined): CheckoutPaymentView {
  if (!methods) return 'loading';
  return methods.paypal || methods.waffo ? 'ready' : 'closed';
}

export interface CancelResult {
  status: 'canceled'
  period_end: string
  canceled_at: string
}

export async function cancelSubscription(): Promise<
  { ok: true; data: CancelResult } | { ok: false; code: string }
> {
  try {
    const res = await fetch('/api/billing/cancel', { method: 'POST' })
    if (res.ok) return { ok: true, data: (await res.json()) as CancelResult }
    const body = (await res.json().catch(() => null)) as { error?: { code?: string } } | null
    return { ok: false, code: body?.error?.code ?? `HTTP_${res.status}` }
  } catch {
    return { ok: false, code: 'NETWORK' }
  }
}

/** Google OAuth 唯一登录入口（契约 §3：302 授权页） */
export const SIGNIN_URL = '/api/auth/google/start'

/** 退出登录（契约 §3：POST /api/auth/logout 清 hf_sess 服务端会话 + cookie） */
export const LOGOUT_URL = '/api/auth/logout'

/** POST /api/auth/logout；成功（会话已清）返回 true */
export async function signOut(): Promise<boolean> {
  try {
    const res = await fetch(LOGOUT_URL, { method: 'POST', credentials: 'same-origin' })
    return res.ok
  } catch {
    return false
  }
}

/**
 * 探测 Google 登录端点（R11.3 登录直连）：redirect:'manual' 先探——
 * 真授权（302）→ opaqueredirect，改顶级导航拿 state cookie；
 * JSON 错误（NOT_READY 501 等）/ 网络失败 → 'degraded'（前端弹降级卡）。
 */
export async function probeGoogleStart(): Promise<'redirect' | 'degraded'> {
  try {
    const res = await fetch(SIGNIN_URL, { credentials: 'same-origin', redirect: 'manual' })
    if (res.type === 'opaqueredirect' || [301, 302, 303, 307, 308].includes(res.status)) {
      return 'redirect'
    }
  } catch {
    /* 网络失败与错误响应同路：降级 */
  }
  return 'degraded'
}

/* ---------- 客户端校验（与服务端同口径，契约 /api/me 400 规则） ---------- */

export const CALLSIGN_RE = /^[A-Z0-9]{3,10}$/
export const GRID_RE = /^[A-R]{2}\d{2}([A-X]{2})?$/

export function validateCallsign(v: string): string | null {
  const s = v.trim().toUpperCase()
  if (!s) return null
  return CALLSIGN_RE.test(s) ? null : '3–10 letters and digits, e.g. KE0ABC'
}

export function validateGrid(v: string): string | null {
  const s = v.trim().toUpperCase()
  if (!s) return null
  return GRID_RE.test(s) ? null : '4 or 6 character grid, e.g. DN70'
}
