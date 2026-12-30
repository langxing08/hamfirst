/** 定价唯一真源（R8.5 任务 4）——与 PRD v0.4 §0-3/§2.5 终值逐字一致，全站其他处只引用不改写
 * 红线：$4.9/$49/$9.9/$99（老板 10-25 原话，非 .99 尾数）；默认年付；话术统一 Save 17% annually。
 * 纪律：对外零免费承诺句、unlimited 禁词（features 文案归前端，本模块只出数字；
 *   officialPricingOffers 的 description=定价 offer 自身的周期话术，由下方真源派生、
 *   与 /pricing 页 JSON-LD 逐字同构，非新增营销文案）。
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

/** 年付折算月价（年付展示改版口径；数字真源同源派生，不手抄第二份）：
 *  年付实收 ÷ 12 向下保留两位小数 → BASIC $4.08/month、PRO $8.25/month。
 *  与前端 web/src/data/pricing.ts ANNUAL_MONTHLY_DISPLAY 及 /pricing 页 JSON-LD description
 *  的展示值分文不差（4.08/4.9/49、8.25/9.9/99）。 */
export function annualMonthlyPriceOf(tier: PaidTier): number {
  return Math.floor((PRICING[tier].yearly / 12) * 100) / 100;
}

/** 正式版定价快照（live-setup 平台核实口径）——后端代码内可核数据源：
 *  月付/年付实收取自 PRICING（结账实收真源，金额↔周期一一对应，无映射错误），折算月价由 annualMonthlyPriceOf 派生；
 *  price 与 /pricing schema.org Offer JSON-LD 的 price 同值（年付实收 "49"/"99"），description 与该 JSON-LD
 *  description 逐字同构（周期话术=页面「billed $49/$99 a year」「or $4.9/$9.9 per month, billed monthly」小字，
 *  不出现页说月价、schema 说年价的矛盾）。纯定价数据导出，不改任何 API 行为。 */
export interface OfficialPricingOffer {
  tier: PaidTier;
  name: string; // 与 /pricing 卡名逐字一致（BASIC/PRO）
  currency: "USD";
  monthly: number; // 月付实收（4.9/9.9）
  yearly: number; // 年付实收（49/99）
  annualMonthly: number; // 年付折算月价（4.08/8.25）
  price: string; // schema.org Offer price 同值（年付实收："49"/"99"）
  description: string; // schema.org Offer description 同串
}

export function officialPricingOffers(): OfficialPricingOffer[] {
  const saveBadge = SAVE_PHRASE.replace(" annually", ""); // "Save 17%"（与前端 SAVE_BADGE 同串）
  return (["basic", "pro"] as const).map((tier): OfficialPricingOffer => {
    const annualMonthly = annualMonthlyPriceOf(tier);
    const name = tier.toUpperCase();
    return {
      tier,
      name,
      currency: "USD",
      monthly: PRICING[tier].monthly,
      yearly: PRICING[tier].yearly,
      annualMonthly,
      price: String(PRICING[tier].yearly),
      description:
        `${name} — ${annualMonthly.toFixed(2)}/month, billed ${PRICING[tier].yearly} a year (${saveBadge}). ` +
        `or ${PRICING[tier].monthly}/month, billed monthly.`,
    };
  });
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
