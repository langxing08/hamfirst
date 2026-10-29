/** POST /api/billing/cancel —— 用户侧取消（R8.5b，契约 §8）
 *  - 无订阅 → 409 NO_SUBSCRIPTION；未登录 → 401（路由层判定）
 *  - mock 模式（无 WAFFO_API_KEY 且 dev）：立即生效，与 webhook canceled 走同一落地函数 applyWaffoEvent
 *    → tier free + readonly + export_until = canceled_at + 90 天（PRD §10.2 红线）
 *  - 幂等：已 canceled → 200 原样返回（防双击/重试重复事件）
 *  - 真 WAFFO_API_KEY 模式：取消须转发 Waffo 取消 API（R11 联调落地），当前一律 501 NOT_READY
 *  - CSRF：mutating 请求强制同源（契约 §0）
 */

import { Env, err, json, csrfOk, randomToken } from "../common";
import { applyWaffoEvent } from "./waffo";

export async function handleCancel(request: Request, env: Env, userId: number): Promise<Response> {
  if (request.method !== "POST") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "POST" } });
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");

  const sub = await env.DB.prepare(
    "SELECT waffo_sub_id, status, period_end, canceled_at FROM subscriptions WHERE user_id = ?",
  )
    .bind(userId)
    .first<{ waffo_sub_id: string; status: string; period_end: string; canceled_at: string | null }>();
  if (!sub) return err(409, "NO_SUBSCRIPTION");

  // 幂等：已取消原样返回，不再落第二个 canceled 事件
  if (sub.status === "canceled" && sub.canceled_at) {
    return json(200, { status: "canceled", period_end: sub.period_end, canceled_at: sub.canceled_at });
  }

  // 真 key 环境：转发 Waffo 取消 API 属 R11（凭据联调）范围，此前一律 501
  if (env.WAFFO_API_KEY) return err(501, "NOT_READY");
  if ((env.ENV_NAME ?? "dev") !== "dev") return err(501, "NOT_READY");

  // mock 立即取消：与 webhook subscription.canceled 同一落地函数（同一事件口径/同一幂等表留痕）
  await applyWaffoEvent(env, {
    id: `cancel-${randomToken().slice(0, 24)}`,
    type: "subscription.canceled",
    created_at: new Date().toISOString(),
    data: { waffo_sub_id: sub.waffo_sub_id, user_id: userId },
  });
  // 回读落库真值（applyWaffoEvent 内部自取时间戳），保证幂等重复取消返回同值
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
