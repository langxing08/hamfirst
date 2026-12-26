# Report — Waffo 店铺/商品/密钥/webhook 接线 + 未登录购买邮箱兜底：/terms 违约终止章节确认与变更回执

Task：`/terms 违约终止章节确认与变更回执报告`（low risk）。本 Task 只做两件事：① 确认 /terms 违约终止章节存在于源数据且会被 /legal/terms/ 渲染；② 产出本 Change 的回执报告（本文件）。结论先行：**违约终止章节已存在，无需改任何条款代码**；本文件为唯一改动。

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
- **prod 购买尝试**：店铺 KYB 未过前预期被 403 拦截，照实记录、不算故障；KYB 通过后 live 收款才可用（站长待办见 `../pay-kyb-notes.md` §4）。
- **复测口径**：`GET /api/pay/status` 应为 `keysBound:true` 且四个 `product_id` 全非 null。
- **webhook 证据**：test+live 密钥绑定与 webhook 注册的实跑证据（回跳域 `https://hamfirst.com`）由运行时留存。

## 5. 遗留风险

- 店铺 KYB 未过 → prod 购买持续 403，live 收款上线时间取决于站长提交与 Waffo 审核。
- `products.md` live 列 product_id 与多余商品清理记录待脚本以 test+live 凭据实跑回填；回填前 `/api/pay/status` 的 live 侧映射以 wrangler.toml production vars 回填为准。
- 未登录邮箱兜底的权益归属依赖购买邮箱准确填写；邮箱 typo 导致的权益错绑需客服通道（support@hamfirst.com）人工纠正。
- `/terms` 短路径解析与 §11 章节在正式站的最终呈现属发布后线上核验，本 Task 仅确认源码层已就绪。
