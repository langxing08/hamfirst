# pay-kyb-notes — Waffo KYB 就绪材料与站长待办

Change「结账链路开发：/api/pay/* 路由 + /pricing 接线 + 权益发放 + 条款页（KYB 就绪）」的本 Task 产物。
用途：Waffo 生产（live）环境收款前必须通过店铺 KYB 审核；本文件给出可直接粘贴的「业务介绍」文案与只有站长本人能做的待办。文案口径与 /legal/terms/、/legal/privacy/、/pricing 标价一致，分文不差（honest-selling）。

## 1. KYB 业务介绍文案（英文，整段粘进 Waffo 后台 Business description）

HamFirst (https://hamfirst.com) is an online study platform for the U.S. amateur radio license exams
(Technician, General, Extra), operated independently of the FCC and the volunteer examiner community.
Customers use it to prepare for and pass their FCC exams; licensed radio amateurs also use it to log
on-air contacts and plan their stations.

Products sold — four digital subscriptions, no physical goods shipped, taxCategory = SaaS, prices in USD,
Waffo Pancake as merchant of record in store STO_3FqprCiCm5qMGZGdSGYqEe:

- HamFirst Basic Monthly — $4.9 USD / month
- HamFirst Basic Yearly — $49 USD / year
- HamFirst Pro Monthly — $9.9 USD / month
- HamFirst Pro Yearly — $99 USD / year

Paid plans unlock full practice exams with deep explanations, Morse code training tools, a cloud logbook
and station calculators; a free tier with a limited number of questions stays free. Compliance stance:
HamFirst is lawful, constructive educational SaaS. We host and sell only our own original study content.
There is no restricted content: no adult content, gambling, drugs, weapons, financial or trading services,
cryptocurrency, IP-infringing media, or any other Waffo prohibited/restricted category. Payments are
processed by PayPal and Waffo Pancake; cancellation and a 7-day refund policy are published at
https://hamfirst.com/legal/terms/. Contact: support@hamfirst.com.

## 2. 四 SKU 映射（/api/pay/status 与 scripts/waffo-setup.mjs 同源，分文不差）

| 结账参数（plan=） | Waffo 产品 | 产品 id（记录于 wrangler.toml env.staging.vars） | 价格 |
| --- | --- | --- | --- |
| basic | HamFirst Basic Monthly | PROD_474jQIO7bnpJZVmRRXUsBM | $4.9/月 |
| basic-annual | HamFirst Basic Yearly | PROD_1v6V8boz4R7zfyChqpIpSt | $49/年 |
| pro | HamFirst Pro Monthly | PROD_2jR7Q9CQoe8qEpsRcVYHxx | $9.9/月 |
| pro-annual | HamFirst Pro Yearly | PROD_7luD977OpJ0WhH6GaXOS3L | $99/年 |

## 3. KYB 分项速查（表单若分格填写，照抄即可）

- 合规立场：独立教育 SaaS，非 FCC/VE 团队/考试机构；只卖自制学习内容；数字订阅、无实物发货；merchant of record = Waffo Pancake，交易与税务由其处理。
- 正面用例：备考者刷题备考 FCC 业余无线电执照；持照爱好者记电台日志（ADIF 导出）、算天线/频段。
- 联系邮箱：support@hamfirst.com。
- 无受限内容：第 1 节文案中 "There is no restricted content" 一句，逐字使用。

## 4. 站长待办（只有老板本人能做）

1. **域名邮箱（最紧要）**：`support@hamfirst.com` 目前只是法务页上的文字，KYB 表单的联系邮箱必须能收信。请在 hamfirst.com 域上真实开通收信（推荐 Cloudflare Email Routing 转发到常用邮箱），开通后自发自收一封测试信确认。
2. 登录 Waffo 商户后台提交 KYB：Business description 粘贴第 1 节文案；法定主体名称、地址、证件照按 Waffo 要求由站长本人提供。
3. KYB 通过前，生产（live）购买尝试预期被 403/不可用——QA 照实记录，不算故障；通过后通知墨帅注册生产 webhook（`scripts/waffo-setup.mjs --register-webhook`，换正式 keys 且 testMode=false）。
4. QA 沙箱复测口径（供核对）：测试卡 4576 7500 0000 0110 对 Basic、Pro 各真实购买一单，核验权益到账（非登录购买走购买邮箱绑定），再复测 `GET /api/pay/status` 四 tier 映射与页面标价一致。

## 5. 本 Task 代码改动记录

- `web/src/pages/legal/TermsPage.tsx`：§11 按 Waffo 生产审核模板改为「TERM AND TERMINATION」（合同期限 + 用户终止 + 平台终止 + 终止后效果与存续条款），原「SUSPENDING OR CLOSING ACCOUNTS」内容并入；小节数保持 15 节，`tests/legal.test.ts` 全部守卫（版本行、§7 D-2 口径、站内锚点、外链集合、#terms-8 计数）不受影响。
- `web/src/pages/legal/PrivacyPage.tsx`：§3 Payments 补一句「非登录购买时收集结账邮箱」，对应 /api/pay/checkout 的购买邮箱兜底。
- `/terms`（非 `/legal/terms/`）的路由接通归本 Change 的路由/后端 Task，不在本 Task 可写范围内。
- `web/src/data/legal.ts` 未改：条款实质措辞未动（仅章节重组），`lastUpdated` 仍按既定流程由墨帅在部署日回填。
