/** POST /api/_site/events — 站点事件记录（Events 契约：read_plan("owner-accounts.md")「Events」章节）
 * 浏览器遥测落 D1 shipsite_events：id=evt_+16 位小写 hex、name/path/props/occurred_at/sid（occurred_at=Worker ISO 时间）。
 * 校验：name 必填且匹配 ^[a-z][a-z0-9_]{1,39}$；path/props/sid 可选（在位但类型/长度不对 → 400）。
 * 结算四名（purchase/refund/checkout_started/checkout_completed）只由结算代码以 evs_ 直写本表，
 * 浏览器事件对这四个名字一律 400、不落任何行（页面报的「付款」不是付款）。
 * 匿名端点：无会话/无 Cookie/无 CSRF（sendBeacon 不带凭据；QA 的直接 POST 也须到达校验层拿到约定 400）；
 * 滥用面由字段校验 + 每访客频控兜住（QA 的 x-shipsite-qa-visit 头在位时优先作访客键，否则 IP；
 * KV 只存加盐哈希，D1 不落 IP，同 ADR-2）。行保留 90 天，低概率顺带清理。
 * 纪律：错误码只用 VALIDATION_FAILED/RATE_LIMITED，不泄露配额或内部计数。
 */

import { Env, err, json, methodNotAllowed, rateLimit, clientIp } from "./common";

const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const PATH_MAX = 512;
const PROPS_MAX = 2048;
const SID_MAX = 64;
const EV_LIMIT = 600; // 600 次/时/访客（page_view + 关键动作的富余上限）
const EV_WINDOW = 3600;
const RETAIN_DAYS = 90; // 事件行保留 90 天
const RESERVED_NAMES = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);

function eventId(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return "evt_" + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function handleSiteEvent(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const { name, path, props, sid } = (body ?? {}) as {
    name?: unknown;
    path?: unknown;
    props?: unknown;
    sid?: unknown;
  };
  if (typeof name !== "string" || !NAME_RE.test(name) || RESERVED_NAMES.has(name)) {
    return err(400, "VALIDATION_FAILED");
  }
  let pathOut: string | null = null;
  if (path !== undefined && path !== null) {
    if (typeof path !== "string" || path.length > PATH_MAX) return err(400, "VALIDATION_FAILED");
    if (path.length > 0) pathOut = path;
  }
  let propsOut: string | null = null;
  if (props !== undefined && props !== null) {
    if (typeof props !== "object" || props === null || Array.isArray(props)) {
      return err(400, "VALIDATION_FAILED");
    }
    const s = JSON.stringify(props);
    if (s.length > PROPS_MAX) return err(400, "VALIDATION_FAILED");
    propsOut = s;
  }
  let sidOut: string | null = null;
  if (sid !== undefined && sid !== null) {
    if (typeof sid !== "string" || sid.length > SID_MAX) return err(400, "VALIDATION_FAILED");
    if (sid.length > 0) sidOut = sid;
  }
  // 每访客频控（校验之后才计，QA 的约定 400 不受频控影响）
  const visitor = request.headers.get("x-shipsite-qa-visit") ?? clientIp(request);
  if (!(await rateLimit(env, "ev", visitor, EV_LIMIT, EV_WINDOW))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": String(EV_WINDOW) } });
  }
  const id = eventId();
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(id, name, pathOut, propsOut, new Date().toISOString(), sidOut)
    .run();
  // 90 天保留期：~1% 概率顺带清理旧行（避免每次插入全表删，行数有界即可）
  if (Math.random() < 0.01) {
    await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
      .bind(new Date(Date.now() - RETAIN_DAYS * 86400_000).toISOString())
      .run();
  }
  return json(201, { id });
}
