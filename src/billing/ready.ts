/** 支付通道可用性判据 + 能力端点（R17.7）
 *  - billingProviderReady(env, provider)：handleCheckout「对该 provider 不会返回 501 NOT_READY」的**唯一真源**
 *    （checkout 与 /api/billing/methods 共用，禁止再抄第二份判据）
 *  - GET /api/billing/methods → { paypal: boolean, waffo: boolean }：公开只读、无登录、无 CSRF、不落 DB、no-store
 *    前端据此只渲染真正可用的支付按钮（背景：Pay with card 按钮上线后点了得 501）
 *
 * 判据（与 checkout 降级纪律同口径）：
 *  - test 模式（PAYMENT_TEST_* secrets 绑定，waffo-test-wiring）：waffo → ready（沙箱收银台真实可用；
 *    test SKU=waffo-products.json test 环境镜像恒齐四档；live 密钥判据与 PayPal 判据零改动）
 *  - 有凭据：产品/plan vars 四档齐 → ready；缺任一 → 不 ready（配置不齐=不猜，哪怕 dev）
 *  - 无凭据：ENV_NAME=dev → ready（mock 收银台）；staging/prod → 不 ready
 *  - 不含运行时上游故障（PayPal 5xx / 私钥无效=502），那是「已配但不通」，不属于能力位
 */

import { Env, json, methodNotAllowed } from "../common";
import { hasPayPalCreds, paypalPlansConfigured } from "./paypal";
import { hasWaffoCreds, hasWaffoTestCreds, waffoProductsConfigured } from "./waffo-pancake";

export type BillingProvider = "paypal" | "waffo";

export const BILLING_PROVIDERS: readonly BillingProvider[] = ["paypal", "waffo"];

export function billingProviderReady(env: Env, provider: BillingProvider): boolean {
  if (provider === "waffo") {
    // test 模式（PAYMENT_TEST_* 绑定）：沙箱收银台真实可用（test SKU=waffo-products.json test 环境镜像恒齐四档）
    if (hasWaffoTestCreds(env)) return true;
    return hasWaffoCreds(env) ? waffoProductsConfigured(env) : (env.ENV_NAME ?? "dev") === "dev";
  }
  return hasPayPalCreds(env) ? paypalPlansConfigured(env) : (env.ENV_NAME ?? "dev") === "dev";
}

export function billingMethods(env: Env): Record<BillingProvider, boolean> {
  return { paypal: billingProviderReady(env, "paypal"), waffo: billingProviderReady(env, "waffo") };
}

/** GET /api/billing/methods —— 鉴权/CSRF 白名单方式同 /api/health（路由层不套会话、不套 CSRF） */
export async function handleBillingMethods(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed(["GET", "HEAD"]);
  return json(200, billingMethods(env), { "Cache-Control": "no-store" });
}
