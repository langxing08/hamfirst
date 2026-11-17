/** POST /api/billing/cancel —— 用户侧取消（R8.5b 契约 §8；R11.1 改调 PayPal）
 *  - 无订阅 → 409 NO_SUBSCRIPTION；未登录 → 401（路由层判定）
 *  - 有 PayPal 凭据：调 POST /v1/billing/subscriptions/{id}/cancel（reason USER_REQUESTED），
 *    成功后本地走同一落地函数 applyBillingEvent(CANCELLED)
 *    → tier free + readonly + export_until = canceled_at + 90 天（PRD §10.2 红线；取消即生效口径不变）
 *  - 无凭据且 dev：mock 立即取消（同一落地函数）
 *  - 无凭据且 staging/prod：501 NOT_READY
 *  - 幂等：已 canceled → 200 原样返回（防双击/重试重复事件）
 *  - CSRF：mutating 请求强制同源（契约 §0）
 */

import { Env, err, json, csrfOk, randomToken } from "../common";
import { applyBillingEvent, cancelPayPalSubscription, hasPayPalCreds } from "./paypal";
import { cancelWaffoSubscription } from "./waffo-pancake";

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
    return json(200, { status: "canceled", period_end: sub.period_end, canceled_at: sub.canceled_at });
  }

  if (sub.provider === "waffo") {
    // Waffo（R15.1）：customer session token + 自助取消接口（buyerIdentity 取本地会话用户 id）
    // 远端取消成功才本地降档（远端失败=502，本地不动，防状态漂移）
    try {
      await cancelWaffoSubscription(env, userId, sub.provider_sub_id);
    } catch {
      return err(502, "INTERNAL");
    }
  } else if (hasPayPalCreds(env)) {
    // 真 PayPal：远端取消成功才本地降档（远端失败=502，本地不动，防状态漂移）
    try {
      await cancelPayPalSubscription(env, sub.provider_sub_id);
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
    ...(sub.provider === "waffo" ? { provider: "waffo" } : {}),
    data: { sub_id: sub.provider_sub_id, user_id: userId },
  });
  // 回读落库真值（applyBillingEvent 内部自取时间戳），保证幂等重复取消返回同值
  const row = await env.DB.prepare(
    "SELECT period_end, canceled_at FROM subscriptions WHERE user_id = ?",
  )
    .bind(userId)
    .first<{ period_end: string; canceled_at: string | null }>();
  return json(200, {
    status: "canceled",
    period_end: row?.period_end ?? sub.period_end,
    canceled_at: row?.canceled_at ?? new Date().toISOString(),
  });
}
