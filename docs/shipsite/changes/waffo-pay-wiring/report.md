# Report — Waffo 店铺/商品/密钥/webhook 接线 + 未登录购买邮箱兜底：/terms 违约终止章节确认与变更回执

Task：`/terms 违约终止章节确认与变更回执报告`（low risk）。该 Task 只做两件事：① 确认 /terms 违约终止章节存在于源数据且会被 /legal/terms/ 渲染；② 产出本 Change 的回执报告（本文件）。结论先行：**违约终止章节已存在，无需改任何条款代码**（后续 task_6d712ceeb5e248b29156 在本文件增补生产接线落地章节 §6/§7，见文末）。

## 1. /terms 违约终止章节确认（源码级）

- `web/src/pages/legal/TermsPage.tsx` §11 `TERM AND TERMINATION`（id=`terms-11`）即违约与终止章节，内容覆盖：合同期限与生效、用户主动终止（取消订阅 / 删除账号）、平台因违约/拒付/法律要求终止（"We may suspend or close your account if you break these terms"）、无因终止的退款与 90 天导出窗口、终止后数据处置与存续条款。措辞出自墨笔定稿 v2（pay-KYB 批次按 Waffo 生产审核模板重组，小节数保持 15）。本文件不改条款措辞，仅按既有 DocPage/DocSection 结构渲染。
- 渲染路径：`TermsPage` 挂在 `/legal/terms/` 路由，§11 经 `DocSection` 正常输出；站内锚点 `#terms-11`（§4 引用）与 `#terms-7`/`#terms-8`/`#terms-10` 互链齐全。
- `/terms` 短路径的路由接通（指向或 301 到 `/legal/terms/`）归本 Change 的路由/后端 Task，不在本 Task 可写范围；**正式站（hamfirst.com）上该章节的在线确认由运行时在发布后核验**，本报告不代替线上验证。
- `web/src/data/legal.ts` 未改：仅承载 `LEGAL_VERSION`（lastUpdated/version），与章节有无无关；部署日回填仍按既定流程由墨帅执行。

## 2. 12-25「已可买」说法纠正（如实）

12-25 曾报告购买链路「已可买」。站长 12-26 实测证伪，该说法**不成立**，纠正如下：

- `GET /api/pay/status` 返回 `keysBound:false`，且四个 `product_id` 全为 `null`——Waffo 店铺/商品/密钥绑定从未在生产落地（平台 siteSetup 一直为空）；
- `POST /api/pay/checkout` 对全部四个 plan 返回 501 `NOT_READY`，无任何一单可成；
- `GET /api/auth/config` 404，未登录购买也无登录或邮箱兜底。

即 12-25 时点付款链路整体不通，仅页面与后端骨架就绪。本 Change 即为补齐上述缺口。

## 3. 本变更接线内容（按 Change 口径记录）

1. **店铺/商品**：查/建 HamFirst Waffo 店铺；test 环境建齐 4 个激活 SKU（basic $4.9 月 / basic-annual $49 年 / pro $9.9 月 / pro-annual $99 年，USD 订阅，metadata 带 `shipsite_project_id=prj_474dde669daa8ef93d947961` + `shipsite_tier_id`）；`publish-product` 推 prod（不带 `X-Environment` 头）；删除店内多余商品。两环境对照表见本目录 `products.md`（test 列已留档，live 列与清理前后 ID 由脚本实跑回填，本报告不代填）。
2. **密钥/webhook**：工作区已存 Waffo test+live 密钥（商户号+私钥）绑到生产 Worker `hamfirst`；注册 webhook，回跳 `success`/`return` 一律 `https://hamfirst.com`，禁止任何 preview.dev。
3. **未登录购买**：付费按钮→优先 Google 登录，接不通落购买邮箱收集兜底，权益绑购买邮箱；实现细节归同 Change 的对应 Task。

## 4. 待线上验证项（运行时执行，本报告不声称已完成）

- **沙箱真实购买**：测试卡 `4576 7500 0000 0110` 对 basic 与 pro-annual 各真实购买一单，并在站内 `/orders` 核验权益发放到账（成功页 ≠ 到账）。截至本报告，沙箱购买**尚未执行**，结果以运行时记录为准。
- **prod 购买尝试**：店铺 KYB 未过前预期被 403 拦截，照实记录、不算故障；KYB 通过后 live 收款才可用（站长待办见 `../pay-kyb-notes.md` §4）。店铺 KYB 已过审，本条解除——生产接线落地与线上验收清单见 §6。
- **复测口径**：`GET /api/pay/status` 应为 `keysBound:true` 且四个 `product_id` 全非 null。
- **webhook 证据**：test+live 密钥绑定与 webhook 注册的实跑证据（回跳域 `https://hamfirst.com`）由运行时留存。

## 5. 遗留风险

- 店铺 KYB 未过 → prod 购买持续 403：**已解除**（KYB 过审，生产接线落地见 §6），live 收款可用性以 §6.2 绑定核验为准。
- `products.md` live 列 product_id 与多余商品清理记录待脚本以 test+live 凭据实跑回填；回填前 `/api/pay/status` 的 live 侧映射以 wrangler.toml production vars 回填为准。
- 未登录邮箱兜底的权益归属依赖购买邮箱准确填写；邮箱 typo 导致的权益错绑需客服通道（support@hamfirst.com）人工纠正。
- `/terms` 短路径解析与 §11 章节在正式站的最终呈现属发布后线上核验，本 Task 仅确认源码层已就绪。

## 6. 生产接线落地（Waffo KYB 过审后，task_6d712ceeb5e248b29156）

> 本节取代 §4「prod 购买预期 403」旧口径与 §5 对应遗留风险：店铺 KYB 已过审，生产接线由
> `scripts/waffo-setup.mjs` 幂等完成（重跑不产生重复 SKU）：双环境各恰好 4 个激活 SKU →
> publish-product 推 prod（不带 `X-Environment` 头）→ wrangler secret 注入 → 生产 webhook 注册。
> 实跑证据整文件重写落盘：本目录 `evidence.json`（商品对照表 + 密钥绑定证据 + webhook 注册证据）与
> `products.json`（对照表 JSON 版）。**线上收银台 302 实测与沙箱购买实测需 Shipsite 部署本变更后执行**，
> 本报告与证据 JSON 不代替线上实测，亦不声称下列验收已达成。

### 6.1 密钥注入（wrangler secret put；wrangler.toml / package.json 红线未动）

| Worker（wrangler --env） | 注入 secrets | 来源 |
| --- | --- | --- |
| `hamfirst-staging`（staging） | `WAFFO_MERCHANT_ID` / `WAFFO_PRIVATE_KEY` | Waffo test 密钥对 |
| `hamfirst`（production） | `WAFFO_MERCHANT_ID` / `WAFFO_PRIVATE_KEY` | Waffo live 密钥对 |
| `hamfirst`（production） | `WAFFO_STORE_ID` + `WAFFO_PROD_BASIC_MONTHLY` / `WAFFO_PROD_BASIC_YEARLY` / `WAFFO_PROD_PRO_MONTHLY` / `WAFFO_PROD_PRO_YEARLY` | live 侧店铺与四产品 id（secrets=Worker env vars，与 wrangler.toml vars 等价生效） |

- 注入值零明文：脚本走 stdin 传值、不回显；`evidence.json` 的 `secrets.records` 只留 sha256 前 16 位指纹 + 长度。
- 密钥绑定证据 = 注入记录 + 脚本回读 `https://hamfirst.com/api/pay/status`（`pay_status_readback`，best-effort）。
- wrangler 鉴权缺失时以 `--skip-secrets`（或 `WAFFO_SKIP_SECRETS=1`）跳过注入，`skipped_reason` 留档，线上绑定改由平台通道完成。

### 6.2 密钥绑定核验（Shipsite 部署后执行）

1. `curl -s https://hamfirst.com/api/pay/status | jq '{keysBound, environment, product_ids: (.plans | map_values(.product_id))}'`
   验收线：`keysBound:true` 且 basic / basic-annual / pro / pro-annual 四个 `product_id` 全非 null。
2. 四个 id 与 `evidence.json` `products.comparison` live 列逐一对照一致；`environment` 应为 `prod`。

### 6.3 未登录访客视角 prod 四档 checkout 302/303 实测（部署后执行；不发生真实扣款）

对 `plan=basic / basic-annual / pro / pro-annual` 各执行（带合法测试邮箱 → 购买邮箱兜底直达收银台；
每档用独立 qa 邮箱，会在生产 D1 建 guest 用户行；email 中 `+` 必须写 `%2B`，否则被解码成空格而回退登录重定向）：

```
curl -s -o /dev/null -D - \
  "https://hamfirst.com/api/pay/checkout?plan=basic&email=qa-wiring%2Bbasic%40hamfirst.com" \
  | grep -iE '^HTTP|^location'
```

- 预期 `302`（或 303），`Location` 指向 Waffo 托管收银台域（非 hamfirst.com 本站、非 preview/workers.dev）。
- 只到收银台页、不进入支付不输卡号 = 零扣款；若该邮箱已有 active/past_due 订阅会 409 ALREADY_SUBSCRIBED（换邮箱或先清理）。
- `success_url` 恒 `https://hamfirst.com/api/pay/return`（代码常量 `src/api/pay.ts` `PAY_RETURN_URL`；
  production 收银台回跳域由 `src/billing/waffo-pancake.ts` `WAFFO_SUCCESS_ORIGIN_PROD` 钉死，禁 preview 域）。

### 6.4 沙箱测试卡购买 basic 与 pro-annual + 权益核验 + 取消续订（staging；test 卡 4576 7500 0000 0110）

1. **basic 一单**：staging 环境按 §6.3 同口径发起 checkout → 测试卡支付 → `/orders`（或 `/account/`）核验
   权益 ACTIVATED 到账（tier=basic；成功页 ≠ 到账，以订阅/权益记录为准）。
2. **pro-annual 一单**：同上核验 tier=pro、cycle=yearly。
3. **取消自动续订**：站内管理入口（`/account/` → 订阅管理，`POST /api/billing/cancel`）各走一遍 →
   预期返回 `status=canceled` 且 `period_end` 保留（R19.2：已付当期结束前权益保留）、Waffo 侧订阅转 `canceling`。
4. 每单的订单号、时间、到账核验与取消结果由运行时记录进回执（§7 模板回填）。

### 6.5 本次 Task 改动文件清单与版本号占位

- `scripts/waffo-setup.mjs`：扩展为幂等生产接线脚本（wrangler secret 注入 + 生产 webhook testMode=false + evidence/products.json 落盘）。
- `docs/shipsite/changes/waffo-pay-wiring/evidence.json`：新增（提交时为模板，实跑整文件重写）。
- `docs/shipsite/changes/waffo-pay-wiring/products.json`：新增（同上）。
- `docs/shipsite/changes/waffo-pay-wiring/report.md`：本节 + §7 回执模板。
- **未改**：`wrangler.toml`（production vars 占位与 secrets 注释保持原样）、`package.json`（`deploy=exit 1` 红线未动）、`src/**`（keysBound 随 secrets 注入自动转 true，零代码改动）。
- 上线版本号：`<部署后由运行时回填（wrangler.toml [env.production.vars] VERSION / 部署 id）>`。

## 7. 生产接线回执模板（运行时实跑后照此回填归档）

```
回执时间：<ISO8601>
上线版本号：<VERSION 或部署 id>
商品对照表（metadata 带 shipsite_project_id + shipsite_tier_id；多余商品清理前后 ID 见 evidence.json）：
  basic         $4.9/月   test=<test_product_id>   live=<live_product_id>
  basic-annual  $49/年    test=<test_product_id>   live=<live_product_id>
  pro           $9.9/月   test=<test_product_id>   live=<live_product_id>
  pro-annual    $99/年    test=<test_product_id>   live=<live_product_id>
密钥绑定证据：/api/pay/status keysBound=<true|false>；四 product_id=<id, id, id, id>（核验时间 <t>）
密钥注入证据：staging←test 对、production←live 对 + live 店铺/四产品 id（指纹见 evidence.json secrets.records）
webhook 注册证据：url=https://hamfirst.com/api/webhooks/waffo testMode=false id=<webhook_id>（复用/新建=<reused|created>）
success_url：https://hamfirst.com/api/pay/return（恒正式域）
线上实测：四档 checkout 302/303=<各档结果>；沙箱 basic=<订单号+到账核验> pro-annual=<订单号+到账核验>；取消续订=<结果>
文件清单：scripts/waffo-setup.mjs、evidence.json、products.json、report.md（wrangler.toml / package.json 未动）
```
