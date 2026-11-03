# hamfirst 后端交接 · PayPal Subscriptions 切换（R11.1）

日期：2026-11-04 · 作者：墨枢（moshu）· 状态：代码+测试完成，已推送 master；staging/production 部署待 R11 统一执行

## 1. 变更范围

| 文件 | 变更 |
|---|---|
| src/billing/paypal.ts | 新建：OAuth2 token / createPayPalSubscription / verifyPayPalSignature（官方 verify-webhook-signature）/ applyBillingEvent / cancelPayPalSubscription / refundQuote / webhook_events 幂等 |
| src/billing/checkout.ts | 真模式=PayPal approval link（前端 checkout_url 形状不变）；mock 收银台仅 dev；confirm 走真实落地函数并留痕 price_paid/last_charged_at |
| src/billing/cancel.ts | 真模式先调远端 /v1/billing/subscriptions/{id}/cancel 再本地降档；dev mock 立即取消；幂等 |
| src/billing/waffo.ts | 删除（git rm） |
| src/billing/pricing.ts | 退款费率缺省 3.49%+$0.49（真源=env REFUND_FEE_PERCENT/FIXED，老板 2026-11-04 终裁） |
| migrations/0007_paypal.sql | subscriptions.waffo_sub_id → provider_sub_id（数据保留） |
| src/index.ts | 路由：/api/webhooks/paypal（无 CSRF，安全=PayPal 证书验签）、/api/dev/billing-event |
| wrangler.toml | staging/production：PAYPAL_MODE、费率、4×plan_id（已实跑回填，见 §3） |
| scripts/paypal-setup.mjs | 幂等建 Product+Plan（HamFirst 定价 4.9/49/9.9/99），产出 paypal-plans-<mode>.json |
| scripts/selftest-billing.py | 两阶段：A=dev 无凭据（mock 收银台+dev 注入器）；B=--var 注入凭据+本地 mock 上游（8788）验签/取消/幂等实测 |
| tests/paypal.test.ts | 25 用例（FakeD1+fetch 打桩），`npm run test:paypal` |

## 2. 落地口径（不变）

- ACTIVATED / SALE.COMPLETED → 升档/续期（users.plan 同步，entitlements 即时）
- CANCELLED / EXPIRED / REFUNDED → 立即 free + readonly + 90 天导出窗
- SUSPENDED → past_due（宽限至 period_end）
- 全站 7 天无理由退款（REFUND_WINDOW_DAYS=7）；quote = 3.49%+$0.49
- 幂等：webhook_events 按 PayPal 事件 id（WH-xxx）去重，重复投递 200 {duplicate:true}
- dev 缺凭据 → mock 收银台；staging/prod 缺凭据 → 501 NOT_READY（R8.5 纪律）

## 3. 已实跑产出（2026-11-04，非密，已在 wrangler.toml）

- sandbox Product PROD-4EG179474H9430221 / live Product PROD-0DX21401D83506714
- plan_id：staging P-7NP5…/P-8PU2…/P-6BM2…/P-0PM7…；production P-37W…/P-9BB…/P-44P…/P-5G5…
- webhook：staging `https://hamfirst-staging.dennis-donght.workers.dev/api/webhooks/paypal`、production `https://hamfirst.com/api/webhooks/paypal`（事件 BILLING.SUBSCRIPTION.ACTIVATED/CANCELLED/EXPIRED/SUSPENDED + PAYMENT.SALE.COMPLETED/REFUNDED）。webhook_id 见 /root/.hermes/profiles/moshu/.env 的 PAYPAL_HAMFIRST_SANDBOX/LIVE_WEBHOOK_ID（半密，不入库）

## 4. 验证证据

- `npm run test:paypal`：25/25 pass；`tsc --noEmit` 全绿
- `python3 scripts/selftest-billing.py`：87/87 pass（Phase A 60 + Phase B 27；验签拒/过、取消调远端、幂等、退款 quote 49→46.80 / 99→95.05）
- 真·沙箱 E2E：wrangler dev 注入真凭据 → checkout basic yearly / pro monthly 均 200，返回真订阅 id（I-YU07T1874E4T、I-PAF1G1W5B3RY）与 sandbox.paypal.com approval link

## 5. 部署清单（R11 / 墨帅）

1. 先 `wrangler d1 migrations apply DB`（0007 列改名）再切流量
2. staging secrets（SANDBOX 组）：PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET / PAYPAL_WEBHOOK_ID=PAYPAL_HAMFIRST_SANDBOX_WEBHOOK_ID
3. production secrets（LIVE 组）：同上，WEBHOOK_ID=PAYPAL_HAMFIRST_LIVE_WEBHOOK_ID
4. 已废弃勿注入：WAFFO_WEBHOOK_SECRET / WAFFO_API_KEY / WAFFO_API_BASE
5. live 扣款以老板令为准（R11 最后一关）

## 6. 前端影响

零改动：checkout_url 形状不变；新增返回字段 subscription_id 供调试。取消/退款入口仍走既有 /api/billing/cancel、/api/billing/refund-quote。
