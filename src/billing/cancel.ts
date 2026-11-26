/** POST /api/billing/cancel —— 用户侧取消（R8.5b 契约 §8；R11.1 改调 PayPal；R19.2 改口径）
 *  - 无订阅 → 409 NO_SUBSCRIPTION；未登录 → 401（路由层判定）
 *  - 有 PayPal 凭据：先 GET 订阅详情取周期末真值，再调 POST /v1/billing/subscriptions/{id}/cancel
 *    （reason USER_REQUESTED），成功后本地走同一落地函数 applyBillingEvent(CANCELLED)
 *  - Waffo：customer session token + cancelSubscription（Waffo 侧 active 订阅取消后保留到期末）
 *  - 落地口径（R19.2，老板 2026-11-26 批准）：取消=不再续费，**已付的当期结束前保持付费权益**；
 *    到达 period_end 后由 entitlements 兜底降档 Free + 只读 + 导出窗口 90 天（从 period_end 起算）
 *  - 无凭据且 dev：mock 立即取消（同一落地函数）；无凭据且 staging/prod：501 NOT_READY
 *  - 幂等：已 canceled → 200 原样返回（防双击/重试重复事件，不再触远端）
 *  - CSRF：mutating 请求强制同源（契约 §0）
 */

import { Env, err, json, csrfOk, randomToken } from "../common";
import { applyBillingEvent, cancelPayPalSubscription, hasPayPalCreds } from "./paypal";
import { cancelWaffoSubscription } from "./waffo-pancake";
import { getEntitlements } from "./entitlements";

/** 响应体：订阅行真值 + 当前权益（保留期 access_mode=full / 到期后 readonly；字段语义同 /api/me 的 entitlements） */
async function cancelResponseBody(env: Env, userId: number) {
  const ent = await getEntitlements(env, userId);
  const s = ent.subscription;
  return {
    status: s?.status ?? "canceled",
    period_end: s?.period_end ?? null,
    canceled_at: s?.canceled_at ?? null,
    tier: ent.tier,
    access_mode: ent.access_mode,
    export_until: ent.export_until,
  };
}

export async function handleCancel(request: Request, env: Env, userId: number): Promise<Response> {
  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "POST" } });
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");

  const sub = await env.DB.prepare(
    "SELECT provider_sub_id, status, period_end, canceled_at, provider FROM subscriptions WHERE user_id = ?",
  )
    .bind(userId)
    .first<{ provider_sub_id: string; status: string; period_end: string; canceled_at: string | null; provider: string | null }>();
  if (!sub) return err(409, "NO_SUBSCRIPTION");

  // 幂等：已取消原样返回，不再落第二个 CANCELLED 事件
  if (sub.status === "canceled" && sub.canceled_at) {
    return json(200, await cancelResponseBody(env, userId));
  }

  // 周期末真值候选（PayPal 订阅详情；Waffo cancelSubscription 不返回周期末，用订阅行 period_end）
  const truth: { period_end?: string; last_charged_at?: string } = {};
  if (sub.provider === "waffo") {
    // Waffo（R15.1）：customer session token + 自助取消接口（buyerIdentity 取本地会话用户 id）
    // 远端取消成功才本地落 canceled（远端失败=502，本地不动，防状态漂移）
    try {
      await cancelWaffoSubscription(env, userId, sub.provider_sub_id);
    } catch {
      return err(502, "INTERNAL");
    }
  } else if (hasPayPalCreds(env)) {
    // 真 PayPal：远端取消成功才本地落 canceled（远端失败=502，本地不动，防状态漂移）
    try {
      Object.assign(truth, await cancelPayPalSubscription(env, sub.provider_sub_id));
    } catch {
      return err(502, "INTERNAL");
    }
  } else if ((env.ENV_NAME ?? "dev") !== "dev") {
    return err(501, "NOT_READY");
  }

  // 本地落地：与 webhook 同一落地函数（同一事件口径/同一幂等表留痕；provider=waffo 走事件同型）
  await applyBillingEvent(env, {
    id: `cancel-${randomToken().slice(0, 24)}`,
    type: "CANCELLED",
    created_at: new Date().toISOString(),
    ...(sub.provider === "waffo" ? { provider: "waffo" as const } : {}),
    data: { sub_id: sub.provider_sub_id, user_id: userId, ...truth },
  });
  // 回读落库真值 + 当前权益（保证幂等重复取消返回同值）
  return json(200, await cancelResponseBody(env, userId));
}
