/** 定价唯一真源（R8.5 任务 4）——与 PRD v0.4 §0-3/§2.5 终值逐字一致，全站其他处只引用不改写
 *  红线：$4.9/$49/$9.9/$99（老板 10-25 原话，非 .99 尾数）；默认年付；话术统一 Save 17% annually。
 *  纪律：对外零免费承诺句、unlimited 禁词（features 文案归前端，本模块只出数字）。
 */

import { Env, err, json, methodNotAllowed } from "../common";

export type PaidTier = "basic" | "pro";
export type BillingCycle = "monthly" | "yearly";

export const PRICING: Record<PaidTier, { monthly: number; yearly: number }> = {
  basic: { monthly: 4.9, yearly: 49 },
  pro: { monthly: 9.9, yearly: 99 },
};

/** 付款页默认年付（老板 10-25 终裁；月付显式可选） */
export const DEFAULT_BILLING_CYCLE: BillingCycle = "yearly";

/** 年付省 16.7%，对外话术统一「Save 17% annually」（§0-3） */
export const SAVE_PHRASE = "Save 17% annually";

/** 全站订阅 7 天无理由退款（老板 10-25 终裁）。退款扣除已产生支付手续费
 *  —— 费率 env 配置化（R11.1）：REFUND_FEE_PERCENT / REFUND_FEE_FIXED（wrangler vars 或 .dev.vars）。
 *  老板 2026-11-04 终裁定稿：PayPal Checkout 3.49% + $0.49（官方 US 商户费率表 2026-09 版；
 *  PayPal 退款不退原始手续费）。此处仅为缺省回落值，真源=env。 */
export const REFUND_WINDOW_DAYS = 7;
export const REFUND_FEE_PERCENT_DEFAULT = 3.49;
export const REFUND_FEE_FIXED_DEFAULT = 0.49;

/** 取消=立即只读+90 天可导出（红线 §10.2） */
export const CANCEL_EXPORT_WINDOW_DAYS = 90;

export function isPaidTier(t: unknown): t is PaidTier {
  return t === "basic" || t === "pro";
}

export function isBillingCycle(c: unknown): c is BillingCycle {
  return c === "monthly" || c === "yearly";
}

export function priceOf(tier: PaidTier, cycle: BillingCycle): number {
  return PRICING[tier][cycle];
}

/** GET /api/billing/plans（公开）——定价数字服务端唯一出口，前端价格展示以此为准 */
export async function handlePlans(request: Request, _env: Env): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  return json(200, {
    plans: {
      free: { price: 0 },
      basic: { price: PRICING.basic.monthly, unit: "USD/month", yearly_price: PRICING.basic.yearly },
      pro: { price: PRICING.pro.monthly, unit: "USD/month", yearly_price: PRICING.pro.yearly },
    },
    default_billing_cycle: DEFAULT_BILLING_CYCLE,
    save_phrase: SAVE_PHRASE,
    refund: { window_days: REFUND_WINDOW_DAYS, fee_note: "processing fee applies" },
  });
}

export function invalidTierErr(): Response {
  return err(400, "VALIDATION_FAILED");
}
