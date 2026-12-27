# Report — Waffo test 侧接线固化与平台操作回执（waffo-test-wiring）

Task：`固化 Waffo test 环境配置并产出接线回执`（task_650c9dd1b387479dbb17，medium risk）。

结论先行：**仓内固化已完成**（wrangler.toml 的 PAYMENT_TEST_* 声明 + waffo-products.json test 恰 4 SKU 定义 + 本回执）；
**平台侧三步（test 密钥绑定生产 Worker / test webhook 注册 / 线上生效核验）属仓外操作**，本报告给出可直接照做的操作清单（§3/§4），
在清单被执行并部署前**不声称任何绑定已生效**——当前线上 `GET /api/pay/status` 仍为 `keysBound:false`、四个 product_id 全 null，与站长 12-26 实测一致。

## 1. 本次仓内改动

| 文件 | 改动 |
| --- | --- |
| `wrangler.toml` | 追加 PAYMENT_TEST_* secrets 占位声明 + test 环境标注（沙箱收银台）+ test webhook URL；`package.json` 的 `deploy=exit 1` 红线与 wrangler.toml 全部 `PLACEHOLDER_R11*` 锁定注释**零改动** |
| `waffo-products.json` | `environments.test` 固化为恰 4 个激活订阅 SKU 定义（价格/周期/metadata/active），记录清理前后 ID；`live` 段保持原样（live 接线随后同线继续） |
| `docs/shipsite/changes/waffo-test-wiring/report.md` | 本回执 |
| `src/**` | **未改**：PAYMENT_TEST_* 的代码消费与 test 模式路由（沙箱收银台 + 测试横幅）归 Plan v1 第②步后端 Task，本 Task 不越界 |

## 2. test 店铺/商品对照表（清理前后 ID）

店铺：**HamFirst**，store_id `STO_3FqprCiCm5qMGZGdSGYqEe`（test 侧 2026-11-17 `scripts/waffo-setup.mjs` 实跑留档，本次核对沿用）；
商品组 "HamFirst Plans"（`015dc410-e9d4-45e4-95f8-2fcba9fe1d08`）。每个商品 metadata 携带
`shipsite_project_id=prj_474dde669daa8ef93d947961` + `shipsite_tier_id`。

| shipsite_tier_id | 商品名 | 价格（USD 订阅） | test product_id（清理前 = 清理后） | 状态 |
| --- | --- | --- | --- | --- |
| `basic` | HamFirst Basic Monthly | $4.9/月 | `PROD_474jQIO7bnpJZVmRRXUsBM` | 激活 |
| `basic-annual` | HamFirst Basic Yearly | $49/年 | `PROD_1v6V8boz4R7zfyChqpIpSt` | 激活 |
| `pro` | HamFirst Pro Monthly | $9.9/月 | `PROD_2jR7Q9CQoe8qEpsRcVYHxx` | 激活 |
| `pro-annual` | HamFirst Pro Yearly | $99/年 | `PROD_7luD977OpJ0WhH6GaXOS3L` | 激活 |

**清理记录**：仓内快照 `before_ids` = `after_ids` = 上表 4 个 id，`deleted_ids` = []——快照内恰好 4 个 SKU、无多余商品记录。
店内**实际**多余商品的查/删由运维按 §3 第 4 步在 Waffo 后台/API 实跑核验；如有删除，请把被删 id 回填本节与
`waffo-products.json` 的 `environments.test.cleanup.deleted_ids`。

## 3. PAYMENT_TEST_* 密钥绑定操作清单（站长/运维执行）

前提：工作区已验证的 Waffo **test** 商户号 + **test** 私钥（PEM）。目标：生产 Worker `hamfirst`（wrangler.toml `[env.production]`，name="hamfirst"）。全程不落明文入仓。

```bash
# ① 绑定 test 密钥对（secrets，交互输入值；值不回显不入仓）
wrangler secret put PAYMENT_TEST_MERCHANT_ID --env production   # 值 = Waffo test 商户号
wrangler secret put PAYMENT_TEST_PRIVATE_KEY --env production   # 值 = Waffo test 私钥（PEM/base64，SDK 自动归一）

# ② 绑定核验：两键应出现在列表中
wrangler secret list --env production | grep PAYMENT_TEST
```

**生效边界（诚实口径）**：现有 `src/billing/waffo-pancake.ts` 的 `keysBound` 判据仍读 `WAFFO_MERCHANT_ID/WAFFO_PRIVATE_KEY`
与 `WAFFO_PROD_*` 四产品 var；PAYMENT_TEST_* 的**代码消费**（test 模式：`/api/pay/status` keysBound:true、四 product_id
从 waffo-products.json 解析非 null、checkout 302 到沙箱收银台并带测试横幅）归 Plan v1 第②步后端 Task。绑定后在线验收以该 Task 部署为准。

## 4. test webhook 注册与验证步骤（站长/运维执行）

1. Waffo 后台（**test 密钥侧**）→ Developers/Webhooks → 新建 webhook：
   - URL：`https://hamfirst.com/api/webhooks/waffo`（与 `src/billing/waffo-pancake.ts` 的 `WAFFO_WEBHOOK_URL` 常量一致）
   - 事件：`subscription.activated / renewed / recovered / canceling / uncanceled / canceled / past_due / plan_changed / plan_change_scheduled / plan_change_failed / payment_succeeded`、`refund.succeeded / refund.failed`、`order.completed`
2. 回跳口径：收银台成功跳转/回跳**恒 `https://hamfirst.com`**（success_url 代码常量 `https://hamfirst.com/api/pay/return` 钉死），禁任何 preview/workers.dev 域。
3. 验证：后台 Send test → 密钥绑定生效后期望 Worker 返回 HTTP 200 `"ok":true`（已知事件无动作时为 `"ignored":true`，同样算通）；
   未绑密钥时 Worker 返回 501 NOT_READY、坏签返回 403 SIGNATURE_INVALID——按此判读，不算成功也不算故障。

## 5. 沙箱测试入口（供 ZCode 全量测试矩阵）

- **现成入口（今天可用）**：staging Worker `hamfirst-staging`（wrangler.toml `env.staging` `workers_dev=true`）已注入 Waffo
  **test** 密钥对（见 `../waffo-pay-wiring/evidence.json` `secrets.targets[0]`），client `environment=test` → 收银台即 Waffo 沙箱。
  入口 = `https://hamfirst-staging.<账户子域>.workers.dev`（workers.dev 子域不入仓；CF 控制台 → Workers → hamfirst-staging → Domains 查看确切域）。
- **production test 模式入口（第②步后端 Task 部署后）**：`https://hamfirst.com/api/pay/checkout?plan=<basic|basic-annual|pro|pro-annual>&email=<qa 邮箱>`，
  预期 302 至 Waffo 沙箱收银台（email 中 `+` 必须写 `%2B`；probe 命令同 `../waffo-pay-wiring/report.md` §6.3；不输卡不扣款）。
- 状态复核：`curl -s https://hamfirst.com/api/pay/status`（test 模式生效后应 `keysBound:true` 且四 `product_id` 非 null）。
- 沙箱测试卡：`4576 7500 0000 0110`。

## 6. 验收对照与诚实边界

| 验收项 | 状态 |
| --- | --- |
| waffo-products.json 恰 4 个激活订阅 SKU（4.9/49/9.9/99 USD，metadata 双键） | ✅ 本次固化（product_id 为实跑留档真值） |
| wrangler.toml 含 PAYMENT_TEST_* 声明 + test webhook URL；deploy=exit 1 与 PLACEHOLDER_R11 未动 | ✅ 本次固化 |
| report.md 给出前后 ID 对照 / 密钥绑定步骤 / webhook 验证步骤 / 沙箱入口 | ✅ 本文 §2/§3/§4/§5 |
| PAYMENT_TEST_* 实际绑定生产 Worker、test webhook 实际注册、/api/pay/status keysBound:true、四档 checkout 真 302 沙箱 | ⏳ 仓外平台操作：运维按 §3/§4 执行 + 第②步后端 Task 部署后由运行时实测留证，本报告不代填 |

live 侧接线随后同线继续（本文件 live 相关段暂不回填，防误导）。

## 7. test 侧实跑回执（scripts/waffo-setup.mjs test-* 子命令自动追加，勿手改）

> 本节由 `scripts/waffo-setup.mjs` 的 `test-store` / `test-products` / `test-webhook` / `test-secrets` 子命令在实跑时逐次追加
> （每次一个 ISO 时间戳小节：商品前后 ID 对照表 / webhook 登记证据 / PAYMENT_TEST_* 指纹+前缀绑定证据；
> 全部走 Waffo 当前 API + wrangler secret put，零旧版 payments/live-setup 调用）。
> 截至本报告版本**尚未实跑**，故尚无回执小节——实跑需工作区 Waffo test 密钥与 wrangler 鉴权
> （CLOUDFLARE_API_TOKEN [+ CLOUDFLARE_ACCOUNT_ID]），按站长置顶顺序执行：
>
> ```
> node scripts/waffo-setup.mjs test-store
> node scripts/waffo-setup.mjs test-products
> node scripts/waffo-setup.mjs test-webhook
> node scripts/waffo-setup.mjs test-secrets        # 无 wrangler 鉴权时加 --print-only 只输出命令
> ```
>
> 每次实跑同时把 test 侧补丁与两环境商品对照（comparison；live 列=现状，未接线为 null）增量写入仓库根 `waffo-products.json`。
> live/生产侧现状如实：本节追加前后 live 段零改动（test-* 子命令只读 TEST_CREDS，绝不触 live 密钥/资源）。
> 沙箱入口说明见 §5（staging workers.dev 现成入口；production test 模式入口待 PAYMENT_TEST_* 绑定 + 后端 test 模式 Task 部署后生效）。

## 8. 后端 test 模式（Worker 后端 Task 追加）：status/checkout 实测口径与沙箱测试入口

> 本节由 Task「Worker 后端 test 模式：status/checkout 走 PAYMENT_TEST_* 沙箱」追加，固化 `/api/pay/status`、
> `/api/pay/checkout` 在 test 模式下的**输出格式**与**沙箱测试入口**，供 ZCode 直接开跑 T0-T5 全量沙箱测试矩阵。
> 仓内单测 `tests/waffo.test.ts` §9 固化下述全部断言（`npx tsx --test tests/waffo.test.ts`，repository CI 执行）；
> 线上实测留证以 PAYMENT_TEST_* 绑定 + 本改动部署后的运行时核验为准，本节不代填线上结果。

### 8.1 test 模式判定（与现有 pay/status 协议一致，无需额外参数）

- 判定唯一真源：`src/billing/waffo-pancake.ts` 的 `hasWaffoTestCreds(env)` —— 生产 Worker `hamfirst` 绑定
  `PAYMENT_TEST_MERCHANT_ID` + `PAYMENT_TEST_PRIVATE_KEY`（§3 清单，值不入仓）即 test 模式生效。
  **不需要 query 参数、不依赖预览域 origin**：`/api/pay/status` 响应的 `test_mode` 字段即协议内测试模式标识
  （前端测试横幅以此为准），checkout 302 响应头 `X-Payment-Mode: test` 为复核证据。
- 未绑定时如实降级：`keysBound:false`、`test_mode:false`、四 `product_id:null`（不 mock 不猜）；此时全部 pay
  路由与已上线版本逐字一致（live 判定域 = `WAFFO_MERCHANT_ID/WAFFO_PRIVATE_KEY` + 四 `WAFFO_PROD_*` vars）。

### 8.2 GET /api/pay/status 测试模式输出格式（公开只读，Cache-Control: no-store）

```json
{
  "ok": true,
  "keysBound": true,
  "environment": "test",
  "test_mode": true,
  "success_url": "https://hamfirst.com/api/pay/return",
  "webhook_url": "https://hamfirst.com/api/webhooks/waffo",
  "plans": {
    "basic":        { "tier": "basic", "billing_cycle": "monthly", "price": 4.9, "currency": "USD", "product_id": "PROD_474jQIO7bnpJZVmRRXUsBM", "checkout_url": "/api/pay/checkout?plan=basic" },
    "basic-annual": { "tier": "basic", "billing_cycle": "yearly",  "price": 49,  "currency": "USD", "product_id": "PROD_1v6V8boz4R7zfyChqpIpSt", "checkout_url": "/api/pay/checkout?plan=basic-annual" },
    "pro":          { "tier": "pro",   "billing_cycle": "monthly", "price": 9.9, "currency": "USD", "product_id": "PROD_2jR7Q9CQoe8qEpsRcVYHxx", "checkout_url": "/api/pay/checkout?plan=pro" },
    "pro-annual":   { "tier": "pro",   "billing_cycle": "yearly",  "price": 99,  "currency": "USD", "product_id": "PROD_7luD977OpJ0WhH6GaXOS3L", "checkout_url": "/api/pay/checkout?plan=pro-annual" }
  }
}
```

- `product_id`：`src/billing/waffo-pancake.ts` `WAFFO_TEST_PRODUCTS` 常量镜像（真源=`waffo-products.json`
  environments.test，即 §2 对照表 4 个 id），test 模式恒非 null；价格与 /pricing 页同源 `pricing.ts`
  （4.9/49/9.9/99 USD，分文不差）。
- 密钥未绑时同端点返回 `keysBound:false, test_mode:false, environment:"prod", 四 product_id:null`。

### 8.3 GET /api/pay/checkout 测试模式实测口径（四档 302 沙箱）

- 未登录访客（ZCode 主用）：`GET /api/pay/checkout?plan=<basic|basic-annual|pro|pro-annual>&email=<qa 邮箱>`
  → **HTTP 302**，`Location` = Waffo 沙箱收银台 URL（test 环境/cashier-sandbox），响应头
  `X-Payment-Mode: test` + `Cache-Control: no-store`；email 中 `+` 必须写 `%2B`。
- 上游 create-session 请求体断言（单测固定）：`storeId=STO_3FqprCiCm5qMGZGdSGYqEe`（test 店）、
  `productId=§2 对照表对应 test SKU`、`currency=USD`、**`successUrl=https://hamfirst.com/api/pay/return`
  （恒正式域，禁 preview/workers.dev）**、`buyerIdentity=<站内用户 id>`、`buyerEmail=<购买邮箱>`、
  `metadata={user_id, tier, billing_cycle}`（webhook 验签落库同链路）。
- 已登录用户（会话 cookie）：同 302 沙箱；`POST /api/billing/checkout {"provider":"waffo"}` 分支同理，
  响应体带 `test_mode:true, environment:"test"`。
- 无效/未知 plan（如 `plan=premium`、缺 plan）：**400** `{"error":{"code":"VALIDATION_FAILED"}}`，非 302、
  零 Waffo 上游调用、绝不落生产收银台；密钥未绑时先 501 `NOT_READY`（同样非 302）。
- 回跳 `GET /api/pay/return` 仅 UX 302（已登录→/account/、游客→/pricing），权益唯一事实源=验签 webhook；
  test 模式下 webhook 先按 PAYMENT_TEST_* 密钥验签，失败回退 live 密钥（`/api/webhooks/waffo` 同一正式 URL 服务两侧）。

### 8.4 沙箱测试入口（供 ZCode T0-T5 全量矩阵）

1. **production test 入口（绑定+部署后生效，无额外开关参数）**：
   `https://hamfirst.com/api/pay/checkout?plan=basic&email=qa%2Bprobe%40hamfirst.dev` → 302 沙箱；
   复核 `curl -s https://hamfirst.com/api/pay/status` 应 `keysBound:true`、`test_mode:true`、四 `product_id` 非 null。
2. **staging/预览域入口（现成可用）**：`https://hamfirst-staging.<账户子域>.workers.dev` 同路径同协议
   （staging Worker 已注入 Waffo test 密钥对，见 `../waffo-pay-wiring/evidence.json`；workers.dev 子域不入仓，
   CF 控制台 → Workers → hamfirst-staging → Domains 查看确切域）。
3. 入口判别口径：status `test_mode:true` / checkout 302 `X-Payment-Mode: test` 即沙箱；测试卡
   `4576 7500 0000 0110`（T0 仅断言 302+横幅，不输卡不扣款；T1-T5 输卡走全链路，webhook 落库后查权益）。

### 8.5 live/生产侧现状记录（本单未动）

- production 现网收款仍为 PayPal：`[env.production.vars]` 只有四个 `PAYPAL_PLAN_*`（+PAYPAL_MODE=live），
  **无任何 `WAFFO_*` live var**，live Waffo 密钥 secrets 亦未绑定 → `/api/pay/status` 的 live 判定恒
  `keysBound:false`、四个 live product_id 为 null（与站长 12-26 实测一致）。
- 本 Task 对 live 代码路径零改动：PAYMENT_TEST_* 未绑定时 pay 路由行为与已上线版本逐字一致
  （tests/waffo.test.ts §9 已固定该回归）；live Waffo 接线随后同线继续，本文件 live 相关段继续留空防误导。