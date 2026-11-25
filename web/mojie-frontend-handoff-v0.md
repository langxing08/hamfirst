# mojie-frontend-handoff-v0.md — HamFirst 前端 R8.2 交付

日期：2026-10-29 · 角色：墨界 · 看板：mo-ham / t_6235d657（R8.2）

## 1. 源码路径

工程根：`/root/projects/hamfirst/web`（纯前端，与 R8.1 API 工程同仓不同目录）

```
web/
├── package.json            # react 18.3 / vite 5.4 / typescript 5.6（strict）
├── vite.config.ts          # dev 5180 / preview 5181（strictPort）
├── tsconfig.json           # strict + noUnusedLocals/Parameters
├── index.html              # 唯一入口（title/description/canonical/favicon）
├── scripts/check-tokens.sh # 静态断言（verify 脚本，见 §6）
├── public/
│   ├── favicon.svg / favicon-dark.svg / favicon-16|32.png / favicon-dark-16|32.png / apple-touch-icon.png  # R8.9b 终版天线图标全套（R8.13）
│   └── brand/wordmark-inline-light.svg  # 页头字标（天线+HamFirst 双色，转曲线）
│   └── fonts/*.woff2       # IBM Plex Sans/Mono latin 子集，自托管 8 个文件
└── src/
    ├── main.tsx            # 入口（样式按 tokens→base→layout→ui→home 顺序引入）
    ├── pages/HomePage.tsx  # 首页 = Layout + Hero + Journey + Toolkit
    ├── styles/
    │   ├── tokens.css      # ★全站唯一色值文件（亮色全套 + [data-theme=dark] 预留）
    │   ├── base.css        # reset / 版式骨架 / skip-link / .wrap(1280)
    │   ├── layout.css      # 页头(含抽屉) + 页脚（Layout 专属样式单源）
    │   ├── ui.css          # .btn--primary/--outline/--signin / .card / .badge / .input
    │   ├── home.css        # hero / quiz / journey / toolkit 首页区块
    │   └── fonts.css       # @font-face（指向 /fonts/*.woff2，无外链）
    ├── components/
    │   ├── layout/
    │   │   ├── nav.ts          # PRIMARY_NAV（一级 5 项+两级下拉）+ FOOTER_GROUPS 唯一真源（R8.13 重构）
    │   │   ├── Layout.tsx      # skip-link + header + main#main + footer
    │   │   ├── SiteHeader.tsx  # 桌面一级+Tools/Learn 下拉(hover/click/a11y) + Sign in + CTA + 手机手风琴抽屉（R8.13）
    │   │   └── SiteFooter.tsx  # 三组页脚（Resources 组含 FAQ+法律链接）
    │   ├── ui/             # Button / Badge / Card / Input（零色值，全 token）
    │   └── home/           # Hero / QuizCard / Journey / Toolkit
    └── data/quiz-sample.ts # 快测卡 mock 题池（T 10 题 / G 3 / E 3；R8.1 API 就绪后替换）
```

## 2. 构建与本地预览

```bash
cd /root/projects/hamfirst/web
npm install        # 已装（node_modules 在位）
npm run build      # tsc --noEmit && vite build → dist/（本次实测 4.3s，exit 0）
npm run preview    # http://localhost:5181（vite preview，strictPort）
npm run dev        # http://localhost:5180（HMR）
npm run verify     # 静态断言三连（见 §6，实测全 PASS）
```

## 3. 路由

- 本阶段为单页（首页）；全站链接（导航/页脚/CTA）按路由表发原生 `<a>`：
  - Get licensed：`/practice-exam/`（三级别：`/practice-exam/{technician|general|extra}/`）
  - Operate：`/calculators/`、`/ham-radio/frequencies/`、`/ham-radio/band-plan/`、`/propagation/`、`/log/`
  - Explore：`/morse-code/`、`/phonetic-alphabet/`
  - 法律页：`/terms/`、`/privacy/`（页脚 Resources 组列尾，external 标记者除外链）
- 路由真源：`src/components/layout/nav.ts`（PRIMARY_NAV 两级 / FOOTER_GROUPS），页面禁止自写页头页脚（断言 §6-3 已固化）。R8.13：一级 5 项=Practice Exams/Tools▾/Learn▾/Logbook/Pricing，9 链接 URL 零变化；页脚三组不动。
- R8.3 部署提示（实测坑）：`/root/projects/hamfirst/wrangler.toml` 是 R8.1 Worker 配置；在 `web/` 内跑 `wrangler pages dev` 会向上继承该 toml 导致端口被 Worker 占用语义错乱。实测有效做法：把 `dist/` 放到无 toml 上级目录（本次 scratch 目录实测：`/`=200，`/practice-exam/technician/` 直接返回 SPA HTML，Pages 自动 SPA fallback）。CI/部署时同理隔离，或用 `--project-name` 且显式避开 config 继承。

## 4. 静态资源

- 字体：`public/fonts/*.woff2`（IBM Plex Sans 400/500/600/700 + IBM Plex Mono 400/500/600/700，latin 子集）。`fonts.css` 无任何外链（大陆可访问红线）；浏览器实测 8 文件全部 200。
- favicon：`public/` R8.9b 全套（svg + 16/32 png + dark 三态 + apple-touch 180），index.html 7 条 link，dark 变体按 prefers-color-scheme 生效（R8.13）。

## 5. 配色 token 架构（老板硬性要求的落实）

- **唯一色值文件 = `src/styles/tokens.css`**（112 行）：`:root` 亮色全套 + `[data-theme="dark"]` 预留值（暗色不实现、值不删）。组件/页面/其余 CSS 一律 `var(--color-*)`；派生色用 `color-mix()` 基于 token 调和；SIGN IN 按钮走专款 token（`--color-signin-border/text`）。换肤 = 整文件替换 tokens.css。
- 核心 token：`--color-bg #F6F8FB · --color-surface #FFF · --color-text #101828 · --color-muted #475467 · --color-border #D0D5DD · --color-hairline #E7EBF1 · --color-primary #1D4ED8 · --color-primary-hover #1E40AF`（完整表见 tokens.css，真源 moying-color-system-v1.md）。
- 断言固化：`npm run verify` = `bash scripts/check-tokens.sh`，其中第 1 条即「src 内 tokens.css 之外 hex/rgb/rgba/hsl 命中 = 0」。**本次实测 PASS（0 处）**。

## 6. 验证日志（全部真实输出，详见 build-log.txt）

| 验证项 | 结果 |
|---|---|
| `tsc --noEmit`（strict） | PASS（build 内含） |
| `vite build` | PASS，47 modules，dist 156.88 kB JS / 18.69 kB CSS |
| `npm run verify` ① 硬编码色值=0 | PASS |
| `npm run verify` ② 禁词扫描=0 | PASS（表：always free/forever/unlimited/Sign up/Export anytime/$4.99/$9.99/money-back/dues…） |
| `npm run verify` ③ Layout 单源 | PASS |
| impeccable detect（regex 模式） | 初扫 1 处侧边色条反模式（手机版 Step3 左边框）→ 已改统一 3px 顶边 → 复扫 0 |
| 元素级检查（真浏览器，URL 模式因 root 沙箱不可用的替代） | 对比度不足 = 0；<11px 文字初扫 9 处 → 全部提至 11px → 复扫 0 |
| 交互实测（真浏览器） | 答错→`qopt no/ok/dim`+红 verdict；答对→绿 Correct.；级别切换重开；Extra 3 题答完→壁态（Free sample complete / 3 / 3 / Continue→/practice-exam/extra/）；抽屉 304px=78%×390、9 链接、Escape 关闭 |
| 双视口布局实测 | 1280：hero 2 列、journey 5 列、toolkit 4 列、页脚 3 列、H1 52px；390：全单列、H1 32px、无横向溢出；触控目标 min-height 44px |
| 控制台错误 | 0（error+unhandledrejection 双钩子实测） |
| wrangler Pages 兼容 | 隔离目录实测 `/`=200、深链命中 SPA HTML |

截图证据：workspace `shots/`（desktop-1280-fullpage.png / mobile-390-fullpage.png / mobile-390-drawer.png）。

## 7. 遗留与移交

- 快测题池为 mock（`src/data/quiz-sample.ts`）；R8.1 模拟器 API 就绪后换真题，UI 状态机不变。
- Sign in 按钮为占位（无操作），OAuth 属阶段三。
- 暗色模式未实现（2026-10-29 裁定），dark token 预留在 tokens.css。
- 设计闸口：页面产物为素材，hero-final-v8 冻结稿已逐项落地（H1 文案、双 CTA、五步旅程、toolkit 四格、三组页脚）；上线前仍需老板过设计闸口 + R10.5 上线闸口。
- 本阶段未做 SEO 产物（robots/sitemap/法律页独立路由）：属 R8.3 部署阶段交付，法律页必须是真实独立路由（非 SPA fallback 的 200），已在路由表中预留 `/terms/`、`/privacy/`。

---

# R8.3 增补 — 工具簇前端（2026-10-29，t_831140c9）

## A1. 新增源码结构（R8.3）

```
src/
├── styles/tools.css        # ★R8.3 工具页样式（唯一新增样式文件，全 token 无色值）
├── lib/
│   ├── cw.ts               # CW 音频引擎（WebAudio 正弦 + envelope，play/stop）
│   └── ime.ts              # useImeInput：组合期不碰 value，compositionend 才清洗
├── components/calc/CalcShell.tsx  # 计算器页壳（输入卡 + 仪表读出卡 + 波段速查表）
├── data/                   # band-plan / ham-bands(判定+定位) / morse-ref / nato / propagation
└── pages/
    ├── calculators/  9 页（hub + dipole/inverted-v/efhw/j-pole/quarter-wave/
    │                 ground-plane/rf-exposure/coax-loss）
    ├── freq/         4 页（hub=判定器+定位器+wallet 门控、band-plan、2m、70cm）
    ├── morse/        6 页（hub、trainer、chart、translator、
    │                 abbreviations=First CQ 生成器+Ear Check、alphabet 索引）
    ├── PhoneticAlphabetPage.tsx   # NATO 生成器 + 速查表
    └── PropagationPage.tsx        # 波段看板（R8.4 API 口径 + 30min 延迟标注）
```

## A2. 路由（22 条，见 main.tsx；全部零墙免费，工具页无 Pro 字样）

## A3. 计算口径

计算逻辑一律 `import { x } from '@calc/x'`（vite alias → /root/projects/hamfirst/src/calc，
R8.4 共享模块），页面不自写公式。RF 暴露用 OET-65 五段表，30–300 MHz 固定 0.2/1.0 mW/cm²。

## A4. R8.3 验证日志

见 build-log.txt「R8.3 工具簇」段：build PASS / typecheck PASS / verify 三项 PASS /
22 路由 × 390/1280 溢出=0（修复 5 页 spec-table 撑宽，tools.css 两行修复）/
抽算复验 EFHW·J-pole·RF 页面值=R8.4 模块值 / JS 错误=0 /
截图 web/screenshots/ 44 张（22 页 × 双视口 full-page @2x）。

## A5. R8.3 遗留

- 设计稿逐项像素对照与验收：墨帅/墨霸（验收方）
- Propagation 真实 API 联调：待后端 R8.4 环境就绪（现按契约口径渲染）
- robots/sitemap/法律页独立路由：R8.3 部署阶段（DEPLOYMENT.md 口径）另交付

## A6. R8.6 增量（定价+付款+账号组，2026-10-29）

### 新增路由（4 条，main.tsx「定价/付款/账号组」段）
| 路由 | 页面 | 说明 |
|---|---|---|
| /pricing/ | PricingPage | 冻结稿 pricing 01/02/04/05 终态：页首+月年切换+三卡（无对比表/FAQ）；A18 起付费卡带计费披露：大价下常驻另一周期价 + CTA 下「Billed monthly or yearly. Renews automatically until you turn it off. Cancel anytime.」，预渲染 HTML 无 JS 可读 |
| /checkout/ | CheckoutPage | ?tier=basic\|pro&cycle=monthly\|yearly；默认年付；自动续订醒目勾选框默认勾选可改不续订；7-day refund+手续费口径 |
| /account/ | AccountPage | 账户设置（callsign/grid/license_class，PATCH /api/me 契约口径校验） |
| /account/subscription/ | SubscriptionPage | 订阅管理+取消流（确认弹窗 Keep 默认焦点；取消=立即只读+90 天导出） |

### 新增源码
- src/data/pricing.ts —— 定价/付款/账号交付串唯一真源（v3+H1-A 终裁逐字；数字 $4.9/$49/$9.9/$99）；A18 起含 PRICING_BILLING_COPY（定价卡计费说明）
- src/lib/session.ts —— 会话/账号 API 客户端（契约 §3/§7 端点；401=游客态；静态预览无后端时诚实降级不造数据）
- src/components/ui/SignInGate.tsx —— 未登录门控引导卡（SIGN IN 图标徽标+BASIC/PRO 徽标前置，禁暗门）
- src/styles/pricing.css —— 三页组样式（零色值，全 token；Pro 卡 --color-accent 边框+MOST POPULAR）
- nav.ts Explore 组 += Pricing（冻结稿页头同位）；SiteHeader Sign in → /api/auth/google/start（契约端点）

### 交互口径（老板令落实）
- 门控前置：pricing Choose Basic/Pro、checkout Continue to payment 未登录点击 → 引导卡（非跳转非暗门）
- checkout 勾选框两态文案实测切换；取消订阅弹窗后果=立即只读+90 天（PRD §10.2）
- 表单校验与契约同口径：callsign ^[A-Z0-9]{3,10}$、grid Maidenhead 4/6 位

### 契约缺口（移交墨枢）
- CheckoutRequest 契约 v1 只有 {plan: monthly|yearly}，无 tier 字段；前端现发 {plan, tier}，
  请墨枢在 R8 阶段三定契约时收口（tier 必须进请求或路径）。
- SubscriptionInfo 无 billing_cycle/auto_renew 字段，订阅管理页暂按 status/period_end 展示；
  auto_renew（付款页勾选框留痕）回显需契约补字段。

### 验证
见 build-log.txt「R8.6」段：unit 35/35（新增 pricing.test.ts 9 组断言：数字终值/锁定串/禁词/断行≤94/零全角）、
typecheck/build PASS、verify 三项 PASS、impeccable regex 0 findings、渲染实测（锁定串逐字、门控徽标、
双视口溢出=0、token 色值 rgb(105,65,198)=accent）。截图 web/screenshots/ 新增 13 张（pricing 5 + checkout 4 + account 2 + subscription 2）。

### 遗留
- 登录态页面（账户表单/订阅管理已登录态）需 R9 联调后端 OAuth 后复验；当前静态预览渲染游客态
- Waffo checkout_url 跳转、取消 API 落库：待墨枢阶段三实现后联调

# R8.10 增补 — 考试模拟器三级页前端（2026-10-30，t_c644cdda）

## A7. 新增路由（main.tsx「考试模拟器」段）
| 路由 | 页面 | 说明 |
|---|---|---|
| /practice-exam/:level/ | ExamPage | level=technician\|general\|extra（非法值回退 technician）；单页三态：未开始→做题中→结果 |
| /practice-exam/:level/review/ | ExamReviewPage | ?exam_id=… 登录专属复盘；401 LOGIN_REQUIRED=页内登录墙（真实独立路由，非 SPA fallback 墙） |
| /practice-exam/ | Navigate | 301 承接到 /practice-exam/technician/（hero/导航既有入口直达） |

做题态不新开 URL、?mode= 不做（防 SEO 碎片，跳转注释 v1 口径）。

## A8. 新增源码
- src/data/exams.ts —— 三级数据唯一真源：章码/池数/考题数/及格线全部冻结（practice-exam-v2 +
  ge-design-package-v1 §2.2；47 CFR §97.503：Tech/Gen 35-26 / Extra 50-37，均 74%）。
  桌面章卡=池有效题数（pool），手机行=每章考题数（examQs，求和=整卷题数）——两数字含义不同，字段显式区分。
- src/lib/examApi.ts —— 考试引擎客户端（ham-api-v1.md 全端点）：错误信封 {error:{code,message,action}}
  统一抛 ExamApiError；额度静默硬性（无 remaining/count_used 展示）。
- src/pages/exam/ExamPage.tsx —— 三态主页面：模式双卡（35/50 题整卷 vs 按章训练）、十章索引
  （桌面 5×2 卡 / 手机行式双布局）、答题（trial/practice 即时判定+条文出处；exam 盲作答+计时读数）、
  结果屏（就绪度仪表+成绩卡+对照块+弱章槽+复盘/分享）。游客=10 题体验卷；TRIAL_USED 401=
  交互后落墙（冻结文案），非 URL 墙。
- src/pages/exam/ReadinessPanel.tsx —— 就绪度仪表三态：ok=YOU 游标+26 TO PASS 刻度+白话结论+
  弱章锚点；locked（<3 场）=虚线槽+"Practice N more exams to unlock"（不虚标）；
  Score history/Chapter detail 前置 BASIC 徽标：free 点击=升级引导卡（禁暗门），basic/pro=就地展开。
- src/pages/exam/ExamReviewPage.tsx —— 逐题回放（对错标记+Answer+47 CFR 条文出处）。
- src/styles/exam.css —— 考试簇样式（零色值全 token，零圆角，<768px 显式双视口声明）。

## A9. 交互/契约口径
- 解析面板：游客=模糊占位+登录锁；登录=按题取 GET /api/questions/:id/explanation，
  501 NOT_READY=未写不计数→面板整体隐藏（不留占位残渣）；403 QUOTA_EXCEEDED=后端 message+升级按钮。
- 结果屏对照块逐字：{N} QUESTIONS/FCC POOL T1–T0、{passMark} TO PASS/MINIMUM THRESHOLD、
  74% NEEDED/STANDARD BENCHMARK；脚注 Passing line per FCC rules (47 CFR §97.503)。
- 弱章槽：游客=登录引导（冻结文案"Sign in to see which of the 10 chapters…"）；登录=本场逐章热力
  （finish.per_sub，<75% 红 / 75–89% 主色 / ≥90% 绿）。
- Share= navigator.share 回退剪贴板 + Copied ✓ 2s（轻反馈，无确认弹窗）。
- 禁词扫描注意：guide 卡微文案不得写 "stay free"（check-tokens BANNED，已改 "remain visible on every plan"）。

## A10. R8.10 验证
见 build-log.txt「R8.10」段：typecheck 0 错（含修净 master 带入的 ExamPage WIP L506/L559 两处 TS 红）、
build PASS、verify 三 PASS、check-links DEAD=0（:param 路由匹配升级，PENDING 豁免已删）、
浏览器实测 4 屏（Tech/General/Extra start 双视口 + review 墙 + /practice-exam/ 重定向）。

## A11. 遗留/移交
- 全流程联调：需后端 /api/exams* /api/readiness /api/questions/:id/explanation 上线后复验
  （当前静态预览为游客态诚实降级）。
- ReadinessPanel 的 plan 取自 session.user.plan；订阅档位回显依赖 /api/me 契约字段（R9 联调）。
- sitemap/robots 的 /practice-exam/* 三 URL：归 SEO 卡（本卡仅路由落地 + 站内链接全通）。

## A12. R12.4 增量（/study/* 内容页 15 篇，2026-11-05）

### 源码
- src/content/study/ —— 15 篇定稿 md（自 /root/.hermes/mo/ham/content/ 原样拷入，含 [FACT-CHECK] 标注）
  + index.ts —— 单源装载模块：import.meta.glob(?raw, eager) 构建期打包、运行期渲染。
    · 占位符替换：{CHAPTER_PRACTICE_URL}→/practice-exam/technician/?chapter=T{n}（按文件前缀）；
      {URL_*}/{TOOL_URL:*}→现有路由链接（锚文本按语句上下文选定，短语级规则保主谓一致）；
      {TOOL_URL:Ohm's Law calculator} 工具不存在→降级纯文本 "A basic Ohm's Law calculator
      (any radio reference or free web tool) runs"，零死链。
    · [FACT-CHECK: ...] 渲染期剥离（标注保留在 md 源与原始 bundle 字符串里，不上 DOM）。
    · 受控 md 渲染器：h2/h3/段落/有序无序列表/表格/加粗/斜体/内部链接；FAQ 形态
      （整行加粗提问+后续行回答）拆成 .study-q + 段落；输出前全文 HTML 转义（无注入面）。
    · 导出 STUDY_DOCS / findStudyDoc / STUDY_GUIDE_BY_CHAPTER（章节码→指南路由）/
      STUDY_PILLAR（支柱页）。
- src/pages/study/StudyArticlePage.tsx —— 文章页：复用 docs.css 文档版式（kicker/H1/副行），
  簇A 页头带 "Drill this chapter" 直跳行；Article + FAQPage schema 由 JsonLd 注入，
  BreadcrumbList 走 useSEO（crumbs 定义在 seo.ts）。
- src/styles/study.css —— 正文/表格/FAQ 样式（全 tokens 零色值；表格 study-table-wrap
  横向滚动兜底防 390px 溢出）。
- seo.ts —— +15 路由（title/desc 为 frontmatter 的 ≤60/≤160 收口版，簇B 4 篇超长已压缩，
  对照见注释）+ CR_STUDY 面包屑。
- main.tsx —— 15 条字面路由（gen-public-routes 直接入 sitemap，无需展开规则）。
- nav.ts —— Learn 下拉首项 "Study Guides"→支柱页（页脚三组冻结未动）。
- ExamPage.tsx/exam.css —— ?chapter=Tn 直达（高亮 .chap-card--focus + 平滑滚动到 #chapters，
  不自动开卷防误耗试用）；十章卡/行加 "Study guide →" 回链（仅 Technician 有指南，
  General/Extra 零渲染）。
- scripts/selftest-seo.py（根仓）—— sitemap 条数断言由硬编码 43 改为读生成清单。

### 路由（15，全部 StudyArticlePage 承载）
/study/how-to-get-a-ham-radio-license/（支柱）· /study/ham-radio-license-cost/ ·
/study/ham-radio-exam-day/ · /study/technician-vs-general-license/ · /study/iss-sstv/ ·
/study/technician/t0..t9-{slug}/（10 篇章节指南）

### R12.4 验证
见 build-log.txt「R12.4」段：typecheck 0 错、build PASS、check-tokens/seo 三 PASS、
check-links DEAD=0、selftest-seo 12/13（余 1=manifest freshness 待 commit 后过，
sitemap 58 URL 全 200）、真实浏览器 15 页全测（title/H1/canonical/og 各自唯一、
占位符与 FACT-CHECK 渲染文本 0、三 schema 在 DOM、390px 15/15 无溢出）、
impeccable 0 FAIL（line-length 提示=与 /legal/* 文档列同版式，按站点规范豁免）。

### 遗留/移交
- md 原文（含 FACT-CHECK 标注与占位符原文）作为字符串进了 JS bundle——渲染已剥离，
  但读 bundle 源码可见编辑标注；如需净化需构建期预处理（vite 插件），未做。
- 簇A 章节指南间的 prev/next 串联导航未做（任务卡未要求）。
- 根仓 tests/paypal.test.ts 在 TS 5.9.3 下编译失败（R11.1 遗留，与本次改动无关，
  tsconfig.test 不含 web/）；unit-test-last.log 停在 10-30，需后端侧修复。
- 部署由墨帅统一（本卡只 commit+push）。

## A13. R17.2 增量（SEO 地理修复：404 canonical / 孤儿页入链 / HTML 目录页，2026-11-24，t_a419a428）

### 源码
- src/pages/SitemapPage.tsx（新）+ src/data/sitemap.ts（新，单源 59 URL 分组表）
  —— /sitemap/ HTML 目录页：Practice 5 / Tools 32 / Learn 15 / Legal 6；可索引、
  canonical=自身；入口仅页脚「Site map」+ 404 页，不进主导航。
- seo.ts —— 404 路由（'*'）不再写 canonical/og:url（原畸形 https://hamfirst.com%2A/），
  改写 <meta robots noindex data-seo>；SPA 切回正常页时 noindex 摘除、canonical/og:url 复写。
  新增 '/sitemap/' SEO 条目。
- nav.ts / SiteHeader.tsx / layout.css —— NavItem.group 分组标签：Learn 下拉与手机抽屉
  「LICENSE GUIDES」（mono 11px），Learn 子项 3→7（+License cost / Exam day /
  Technician vs. General / ISS SSTV）；页脚第三组 +「Site map」。
- 正文内链（不改冻结文案）：FrequenciesHub 底栏→iss-sstv；FAQ 尾行→license-cost +
  exam-day；三级考试页 .exam-guide-line→technician-vs-general（exam.css）；
  how-to md 第 4 步后一句→iss-sstv（KEY_LINKS +{URL_ISS_SSTV}）；404 页→/sitemap/。
- Hero.tsx / Toolkit.tsx —— /log/ 死链→/logbook/。
- tools.css —— .sitemap-list（auto-fill ≥240px 多列；<768 单列；40px 行高 hairline 分隔）。
- scripts/check-links.py —— 新断言：HTML 目录页 ⊇ 根仓 src/seo/public-routes.generated.ts
  的 PUBLIC_ROUTES（缺/多皆 FAIL；只解析该数组，兼容 R17.1 的 LASTMOD/SPA_ROUTES）。

### 路由（+1）
/sitemap/ —— 字面路由，gen-public-routes 直接入 sitemap.xml。

### R17.2 验证
见 build-log.txt「R17.2」段：typecheck 0 错、build PASS、check-links DEAD=0 + HTML 目录页
覆盖 OK（59 ⊇ 60，差 1=/sitemap/ 自身）、verify:seo 62 路由仅 1 存量 FAIL（首页 desc 162>160，
老板批文案未动）、check-tokens 色值 0 / 禁词仅 dist 文章正文存量；真实浏览器（Playwright）
/sitemap/ 桌面 4 列 390px 1 列左缘全对齐无溢出、404 三态 meta 实测、Learn 下拉/抽屉分组、
全部新内链落地 H1 核对；截图 10 张 r17_2-shots/。

### 遗留/移交
- 首页 description 162 字符（老板 11-15 批）超 check-seo 160 上限 → 墨帅裁剪 2 字或豁免。
- check-tokens 禁词在 study 文章正文命中 "dues"/"sign-up"（12 处，R12.4 起存量，
  语义为否定句非营销承诺）→ 墨帅决定豁免 content md 或改词；本卡未动定稿文章。
- 【已过时，见 A16】墨枢 R17.1 生成器曾把 /practice-exam/ hub 入清单；R17.10（d2080b1）起该地址为服务端
  301 → /practice-exam/technician/ 且已移出清单，HTML 目录页同步移除（t_cbb2c2a3）。
  新增公开路由须同时登记 src/data/sitemap.ts，否则 check-links FAIL。
- 真 404 状态码（R17.1）落地前，/sitemap/ 在 vite preview 与线上均为 200 软 404 场景下
  可访问；Worker 侧 SPA_ROUTES 需含 /sitemap/（墨枢生成器已自动收入）。
- 部署由墨帅统一（本卡只 commit+push，未碰墨枢同树未提交改动）。

## R17.4 P0 修复：游客章节卡崩溃 + PayPal 月付按年付下单（t_3e6a18f9，2026-11-24）

### 改动
- ExamPage.tsx —— 游客点章节卡=后端 10 题整卷试用，**不再按章过滤**（原过滤→随机卷无该章题
  →0 题→整页崩溃且试用额度白耗）；卷顶一句 `.exam-trial-note`「Chapter practice is included
  with a free account — sign in any time.」（仅 trial 且自章节卡进入显示；不弹登录墙）；
  登录用户按章 practice 行为不变。兜底：空卷回开始态+可读错误；quiz 态当前位无题渲染
  可读错误+Back to start，任何路径不白屏。
- session.ts —— startCheckout（PayPal）请求体 `{tier, billing_cycle}`（原 `{plan, tier}` 被后端
  缺省成 yearly，月付按年付下单）；Waffo 路径未动。
- tests/checkout-body.test.ts（根仓）—— 10 用例：抓前端真实请求体喂真后端，落库周期/金额与所选一致。
- public/ —— 部署产物同步 index-CSObF_M1.js / index-DooofJ_c.css（旧 hash 产物已清）。

### R17.4 验证
见 build-log.txt「R17.4」段：根仓 typecheck 0 错 + 单测 150/150；web build/typecheck PASS；
check-tokens 色值 0；check-links DEAD=0；verify:seo 仅存量 1 FAIL；impeccable regex 0 /
URL 模式 3 项全为考试页开始屏 kicker 存量（冻结设计，豁免）。真实浏览器（本地 wrangler dev
真后端真 D1）：游客点章节卡桌面+390 不崩、10 题整卷、提示条在、无墙；trial_used 后再点=墙；
首屏大按钮路径不受影响；登录态章节练习仍按章过滤；空卷兜底可读；结账页四组合抓包
billing_cycle 与所选周期一致（basic $4.9/$49、pro $9.9/$99），卡支付路径未动。
证据：~/.hermes/profiles/mojie/cache/scratch/r17_4/（verify.cjs / verify.log / shots/）。

### 遗留/移交
- 部署由墨帅统一；上线后 staging/生产按 build-log「R17.4」路径复验（游客点 T5 → 10 题+提示条）。
- 遗留试用量：崩溃那次的 anon_devices.trial_used 已置 1（生产库），受影响游客需登录——
  不做数据修复（无 device→人映射），如需可用 `UPDATE anon_devices SET trial_used=0` 整体重置（墨帅裁）。
- 考试页开始屏 kicker（PRACTICE EXAM / 模式卡 tag）为 R8.10 冻结设计，impeccable 3 项存量未动。
## A14. R17.3 增量（全站预渲染：59 页构建期落 HTML，爬虫不执行 JS 读到真内容，2026-11-24，t_94385c20）

### 源码
- web/src/routes.tsx（新）—— 路由表唯一真源，从 main.tsx 提出；main.tsx（createBrowserRouter）与
  预渲染脚本（StaticRouter + useRoutes）共用同一张表。工具链 gen-public-routes / check-links 改读本文件。
- web/src/seo.ts —— 拆出纯函数 resolveSeo(routeKey, overrides) + renderHeadTags(seo)：useSEO 运行时与
  预渲染期 head 同一份数据、同一套拼装规则（curl 取回的 head ≡ 渲染态 head）。
- web/src/lib/examSeo.ts（新）—— /practice-exam/:level/ 的 title/description/canonical 覆盖项单源。
- web/scripts/prerender.mjs（新）+ web/scripts/prerender/entry.tsx（新）—— 构建第 3 步：Vite SSR build
  → 逐路由 renderToString → dist/<route>/index.html；另落 dist/spa-shell.html（空 #root 模板）。
  每页注入后断言 description/canonical 与 seo 数据逐字相等、title 恰 1 个、H1 恰 1、正文阈值（study≥800/其余≥200），
  任一失败 build 非 0 退出。
- web/src/components/logbook/QuickEntry.tsx、web/src/pages/logbook/NewEntryPage.tsx —— 时间/日期初始值改为
  挂载后 useEffect 填当前 UTC（不在 HTML 里烘焙构建时刻）。
- scripts/sync-public.sh（新）—— web/dist → public/（rsync --delete，排除 404.html/_headers/robots.txt/indexnow-*）
  + 自检；scripts/selftest-prerender.py（新，curl 级逐路由断言）；scripts/selftest-visual-prerender.py
  （新，预渲染 vs 纯壳 渲染态像素回归）；scripts/selftest-seo.py 增 R17.3 断言；scripts/selftest.sh 链入 prerender。
- 根仓 src/seo/pages.ts（墨枢 R17.1 模块，本卡改裁决链）—— 页面路径先进 Worker：www→apex 301 / /log→/logbook 301 /
  /llms.txt 404 优先，之后先问资产层（预渲染页 / html_handling 规范化 307 透传 + 补安全头），资产层 404 才
  SPA_ROUTES → 空壳 200 / 404+noindex；壳改取 /spa-shell.html。wrangler.toml 三处 assets 段 run_worker_first
  改 "/*" 减静态资源（!assets/fonts/brand/favicon/apple-touch/og-image/indexnow/spa-shell）。
  public/_headers 加 /spa-shell.html noindex。
- .gitignore：web/dist/ 不再入库（原 79 个误跟踪文件移除）；public/ 仍为入库的部署目录（已含 59 页产物）。

### 构建与部署流（变更）
```bash
cd /root/projects/hamfirst/web
npm run build          # tsc --noEmit && vite build && node scripts/prerender.mjs（实测 ~52s，预渲染 ~6.6s）
npm run sync:public    # dist → ../public（部署目录；自检 59 页 + 资产可解析）
cd .. && bash scripts/selftest.sh   # 全链（含 selftest-prerender 16 断言 + selftest-seo 48 断言）
# 部署仍由墨帅统一从仓库根 wrangler deploy（public/ 已是预渲染产物，无新步骤）
```
本地预览：`wrangler dev --port 8787`（根仓）= 线上形态（Worker 裁决 + 预渲染页 + 307 规范化）；
`npm run preview`（vite 5181）只是纯静态，无 Worker 裁决、无 /api，不作验收依据。

### 路由（数量不变；形态变更）
- 59 条公开路由现为真实 HTML 文件 public/<route>/index.html（首页 public/index.html）：<title>/description/
  canonical/og 六件套/twitter:card/ld+json + H1 + 正文全部在 curl 原始 HTML 中。
- /practice-exam/（Navigate → technician）、/account/*、/checkout/*、/practice-exam/:level/review/ 不预渲染，
  仍回空壳（public/spa-shell.html，字节级断言不是首页产物）。
- 未匹配路径：无产物 → Worker 真 404 + noindex + 空壳（R17.1 语义不变）。
- 法律页 /legal/{about,contact,disclaimers,faq,privacy,terms}/ 各自独立 index.html（不再是 SPA fallback 200），
  条款文字零改动。
- URL 形态（Workers html_handling 默认 auto-trailing-slash，117 探针实测）：/pricing → 307 /pricing/；
  /pricing/index.html → 307 /pricing/；/index.html → 307 /。canonical 统一带尾斜杠，无重复内容形态。

### 静态资源 / robots / sitemap
- JS/CSS 引用不变（/assets/index-<hash>.js|css，每页恰 1+1，selftest 断言存在于 public/assets）；
  字体/图标/og 图自托管不变；spa-shell.html 与 assets 一样走资产层直出（不进 Worker）。
- robots.txt / sitemap.xml 仍由 Worker 生成（run_worker_first "/*" 覆盖），selftest-seo 全过。

### R17.3 验证
见 build-log.txt「R17.3」段：typecheck 0 错、build PASS（59/60，1 重定向跳过）、sync-public OK、
selftest-prerender 16/16、selftest-seo 48/48、单测 140/140、check-links DEAD=0、渲染态回归 12/12 截图逐字节相同
（6 页 × 1280/390，基线=抽掉预渲染页的纯 SPA）。截图：web/screenshots/prerender-regression/prerender/*.jpg。

### 遗留/移交
- 部署：墨帅统一执行（本卡只 commit+push 到 master，未部署）。上线后 curl 复验清单：任一深链（如
  curl -s https://hamfirst.com/study/iss-sstv/ | grep -c '<h1'）≥1 且含 ld+json；curl -I /pricing 无尾斜杠 307；
  /account/ 与 404 不含 <h1；www → apex 301 对 /pricing/ 仍生效。
- 计费提示：页面路径现在都进 Worker（每个 HTML 请求计 1 次 Worker 请求；静态资产经 ASSETS 绑定取回不计
  静态请求费）。Workers Static Assets 本身免费，增量只是 Worker 请求数——按当前流量可忽略，列此备查。
- 存量 FAIL 两项未动（master 同样 FAIL，R17.2 段已记）：verify:seo 首页 desc 162>160；check-tokens 禁词在
  study 文章正文（"dues"/"sign-up"）→ 墨帅裁。
- selftest.sh 全链在 master 上本就跑不到底：selftest-logbook §12「取消→只读」5 FAIL（a399421 干净 worktree 复现，
  R17.5 batch 改造后存量）→ 已开卡 t_44bd9d5c 给墨枢；selftest-billing mock 端口 8788 硬编码易撞车（同卡）。
  本卡 own 范围：core 56/56、tools 46/46、billing 87/87、prerender 16/16、seo 48/48（提交后）。
- 预渲染是 createRoot 重渲染而非 hydrateRoot：JS 执行前首屏是构建期静态 HTML（未登录空态），执行后由
  React 接管——与 R17.3 前行为一致（12 张截图逐字节相同）；登录态页面（logbook 有数据、account）本就不预渲染。
- 新增公开路由只需进 routes.tsx + seo.ts，gen-public-routes 重跑后预渲染/sitemap/HTML 目录页自动跟随；
  客户端重定向路由（Navigate）自动跳过；页面组件若在首次 render 读 window/构建时刻，预渲染会报错 fail-fast。

## A15. R17.6 增量（未上线功能口径统一 + Notify me 邮箱收集 + 假语音演示下线 + ?demo= 门控，2026-11-25，t_4b218168）

### 源码
- `web/src/data/pricing.ts`：`export const COMING_SOON = 'coming soon'` —— 全站唯一真源（小写锁定，墨账定价文案 v3 R2）；
  Basic 两条 / Pro 三条功能行统一后缀 `— ${COMING_SOON}`。
- `web/src/components/ui/NotifyMe.tsx`（新）：邮箱收集组件。props `source | lead | label`；前端 EMAIL_RE 校验（非法不发请求）、
  busy / done / error 三态原位反馈，不弹窗、不假装成功；调用 `joinWaitlist()`。
- `web/src/lib/session.ts`：`WaitlistSource`（'exam_result' | 'log_placeholder' | 'journey'）、`EMAIL_RE`、
  `joinWaitlist(email, source)` → `POST /api/waitlist {email, source}`；返回 `{ok, status}`，201 首次 / 200 重复 / 400 邮箱非法 /
  401 CSRF / 429 频控（5 次/时/IP）/ 无后端或离线 → status 'NETWORK'。调用方必须分支 `ok`。
- `web/src/components/logbook/WorkbenchShell.tsx`：新增 `preview?: boolean` —— true 时页顶常驻「SAMPLE PREVIEW · Sample data, not
  your log. Cloud stats, awards and sync — coming soon.」
- `web/src/pages/logbook/SyncPage.tsx` / `StatsPage.tsx`（重写，仅状态卡 + 单一 Notify me，source=log_placeholder）、
  `AwardsPage.tsx`（preview + 复用 StatsPage 的 CloudEntryCard）：三页均 preview 标注，工作台内 /pricing/ 链接清零，
  CONNECT / SYNC ALL NOW / SEE THE CLOUD LOGBOOK 全部下线。
- `web/src/pages/logbook/NewEntryPage.tsx`：删除 VoiceDemo（1.2s 定时器假演示，「CONFIRM ✓ SEE IT IN THE LOG」会把假 K5DBC
  通联写进用户真实本地日志）；语音页签 + 侧栏卡改为「COMING SOON · 60 MINUTES A MONTH」+ Notify me，任一模式同屏唯一入口。
- `web/src/components/logbook/useLogbook.ts`：`?demo=empty|full` 仅 `import.meta.env.DEV` 生效（生产构建忽略，防 ?demo=empty
  清空/覆盖真实本地日志）。
- `web/src/data/logbook-demo.ts`：CLOUD_ENTRY_COPY 去 cta（原指向 /pricing/），正文加 coming soon。
- `web/src/components/home/Journey.tsx` 步骤 4/5、`Toolkit.tsx` 日志格：改用 COMING_SOON（旧说法 "synced to LoTW" 清零）。
- `web/src/pages/exam/ExamPage.tsx`：游客结果页底部 `.exam-notify` 邮箱条（NotifyMe source=exam_result，按钮 "Notify me"，
  与考试页句首大写族一致）；登录态不出。
- 样式：`ui.css` 新增 `.notify*`（色值只走 tokens）；`logbook.css` `.lb-voice-demo*` → `.lb-preview`/`.lb-preview__tag`，
  删三处指向定价页的 `.btn` 规则；`exam.css` `.exam-notify`。
- 预渲染：上述页面均 SSR 安全（无首次 render 读 window），59/59 路由 prerender ok；pricing/首页/logbook 三页的静态 HTML
  已含「— coming soon」与「SAMPLE PREVIEW」正文（爬虫不执行 JS 也读到真实口径）。

### 路由 / 契约
- 路由数量不变。新增后端契约消费点：`POST /api/waitlist`（墨枢 R17.5 已交付，本卡只接前端）。
- 法律页未动。

### 测试
- `tests/waitlist-client.test.ts`（新，前端 joinWaitlist ↔ 真 handleWaitlist 契约 4 组）；`tests/coming-soon.test.ts`（新，
  5 条源码守卫：coming soon 单源 / 定价行后缀 / Journey+Toolkit 单源 / 三页 preview+零 /pricing/+无 VoiceDemo / ?demo= DEV 门控）；
  `tests/pricing.test.ts` 期望串同步。守卫⑤做过突变验证（去掉 DEV 门控→测试转红→还原转绿）。

### R17.6 验证（最终交付态 = rebase 到 2ed1928 R17.3 预渲染之后）
- 根仓 `npm run typecheck` 0 错；`bash scripts/unit-test.sh` 162/162。中途一次 161/162 已定位（11-25 复跑）：tests/seo.test.ts sitemap lastmod 用例用 UTC 日期比对、manifest 取本地提交日 → 本地 00:00–08:00 必挂，R17.1 存量用例时区缺陷，非本卡回归，已另开卡给墨枢；其余 161 条含本卡新增全过。
- web `npm run build` PASS（tsc 0 错；vite 5.28s；css index-B8O1MyJb.css 87.49 kB / js index-DVDUnTf1.js 632.38 kB gzip 189.75；
  prerender 59/59）；`npm run sync:public` OK 59 页。
- check-tokens 色值 0；禁词存量 12 处（study 正文，master 同）；check-links DEAD=0；verify:seo 存量 1 FAIL（首页 desc 162>160，老板批文案未动）。
- impeccable：regex 0；URL 模式 7 页——仅存量项（页顶 kicker、首页 11px quiz-pool、pricing em-dash advisory 7→9：新增的
  「— coming soon」为墨账锁定格式）。
- selftest.sh：core 56/56、tools 46/46、billing 87/87、logbook 63/63、prerender 16/16；seo 47/48（唯一 FAIL=生成器 freshness，
  要求 manifest 已提交——本卡重跑 gen-public-routes 把 sync/stats/awards lastmod 更新为 2026-11-25 并随提交）；visual-prerender 12/12。
- 真实浏览器（Playwright chromium，本地 wrangler dev 真后端+真 D1，桌面 1440 / 手机 390）80/80 检查通过：
  ① Sync/Stats/Awards 三页：SAMPLE PREVIEW 在、恰好 1 个 Notify me、无旧 PRO 按钮、工作台内 0 个 /pricing/、无横向溢出、0 pageerror；
  ② Notify me 真提交：首轮 201（D1 回读 4 行：r176.{desktop,mobile}@example.test source=log_placeholder，
     r176.exam.{desktop,mobile}@example.test source=exam_result；重复提交 200 幂等）；第 6 次起 429 → 界面「Too many tries — try again in an hour.」；
     非法邮箱前端拦截「Enter a valid email address.」零请求；无后端（vite preview）→「Could not send just now — please try again.」无成功态；
  ③ New entry：语音页签/侧栏卡 COMING SOON 标注 + 唯一 Notify me，假演示文案与 .lb-voice-demo 清零，点遍语音页签本地日志条数不变；
  ④ ?demo= 门控：生产构建 ?demo=empty / ?demo=full 均不触碰本地日志（种子 1 条原样）；DEV 构建 ?demo=empty 清空、?demo=full 置 50 条样例；
  ⑤ 首页 Journey 步骤 4/5 与 Toolkit 日志格渲染新口径，旧说法清零；定价页五条「— coming soon」逐字渲染；
  ⑥ 考试结果页：游客走完 10 题试用卷到结果页，邮箱条在（按钮 Notify me），请求体 source=exam_result；登录态（session 桩）不出邮箱条。
- Lighthouse（本地 wrangler，lab）：a11y sync/stats/awards/pricing/home 100、exam 96–100、new-entry 95（唯一 FAIL=aria-required-children，
  `.lb-modes[role=tablist]` 为 master 存量结构，非本卡引入）；LCP 桌面 0.4–1.5s / 手机 1.0–5.4s；CLS 除 exam 落地页 0.46–0.54
  （main#main 字体加载回排，R17.3 预渲染存量，本卡不改落地页）外均 ≤0.013。

### 遗留/移交
- KNOWN_LEFTOVER（测试守卫允许且仅允许这两处）：`AdifPage.tsx`、`OverviewPage.tsx` 仍有 /pricing/ 链接——不在 R17.6 卡范围，待墨策裁。
- `.lb-modes` 手机端页签行横向滚动（SYNC 被裁一半）为 master 存量交互，未动。
- 手机端 `.mono-tabs`/tablist 的 aria-required-children、exam 落地页 CLS → 建议另开卡给墨英/墨界。
- 部署未执行（卡约定：commit+push，部署由墨帅统一）。

## A16. R17.10 跟进增量（HTML 目录页 /sitemap/ 移除 /practice-exam/，2026-11-25，t_cbb2c2a3）

### 源码
- web/src/data/sitemap.ts —— Practice 组删「Practice exams — all levels」（href /practice-exam/）。该地址自墨枢
  d2080b1 起为服务端 301 → /practice-exam/technician/，不在 Worker /sitemap.xml（PUBLIC_ROUTES 59）。
  文件头注释第 10 行「不列客户端重定向」既有纪律，未动。Practice 组 6→5 项。
- public/ —— 重建同步：59 个预渲染 index.html + spa-shell.html（js hash index-DVDUnTf1 → index-Iufkcpsd，
  css 不变）。
- 未动（卡约束）：src/seo/*、scripts/gen-public-routes.mjs、tests/seo.test.ts、web/src/routes.tsx 的 Navigate。
- check-links.py 未改：修前实跑即 FAIL「listed but not in manifest: /practice-exam/」，既有「多列即 FAIL」
  断言已覆盖本缺口。

### 路由 / 契约
无变化。/sitemap/ 仍为字面路由；robots / sitemap.xml 仍由 Worker 生成。

### R17.10 跟进验证
见 build-log.txt「R17.10 跟进」段：check-links DEAD=0 + HTML 目录页覆盖 OK（58 ⊇ manifest 59，差 1=自身）；
build PASS 59/59；sync-public OK；根仓单测 182/182；check-tokens 色值 0；verify:seo 存量 1 FAIL（首页 desc 162）；
impeccable 静态 HTML 模式仅存量页顶 kicker；真实浏览器 /sitemap/ 桌面四列、手机 390 单列无溢出。

### 遗留/移交
- grep 口径：public/sitemap/index.html 的 <main> 内 href="/practice-exam/" = 0；整文件仍 2 处，为全站共用的
  页头「Practice Exams」（nav.ts:28）与页脚「Mock exam」（nav.ts:70），非目录页条目。
- nav.ts 两处指向 301 地址：卡面列为可选，本卡决定不改——①页头「Practice Exams」语义是「全部等级」，
  直达 technician 等于把一级导航钉死到最低等级，属产品判断；②页脚「Mock exam」在 ExamPage 里是
  exam.mode==='exam' 的整卷模式名，与 technician 练习落页是否同一物需墨策/老板裁；③站内点击走 React Router
  的客户端 Navigate，无网络跳转开销，功能正常。红线「导航 URL 不悄悄改」。若裁定改，各 1 行 href。
- 同类存量（不在卡范围）：web/src/pages/PricingPage.tsx:129 定价卡 CTA href="/practice-exam/"，同样走 301。

## A17. R17.8 增量（结账/定价入口按真实可用通道显隐，2026-11-25，t_cb72c246）

### 源码
- web/src/lib/session.ts —— `BillingMethods {paypal, waffo}`、`fetchBillingMethods()`（GET /api/billing/methods，
  2s 超时，任何异常 → `{paypal:false, waffo:false}`）、`parseBillingMethods()`、`checkoutPaymentView()`。
- web/src/pages/CheckoutPage.tsx —— 支付区三态：loading（占位盒）/ ready（PayPal 钮、Pay with card 钮各自独立显隐）/
  closed（「Online payment isn't open yet.」+ Notify me，零死控件）。
- web/src/data/pricing.ts —— `METHODS_CLOSED_COPY` 文案单源（本轮复核新增 notifyDone）。
- web/src/components/ui/NotifyMe.tsx —— 新增可选 `doneLine`（缺省=原文案，R17.6 调用点不受影响）。
- web/src/styles/pricing.css —— `.checkout-methods-loading` / `.checkout-closed`（色值走 tokens）。
- tests/billing-methods-client.test.ts —— 9 用例（契约/兜底/超时/三态/真后端闭环/源码守卫）。
- public/ —— 重建同步（仅 js/css hash 变：index-DmszFIj6.js / index-DaSlxDwu.css）。
- 未动：后端 src/（契约由 R17.7 墨枢交付）、支付按钮样式、PricingPage/AccountPage（无支付钮）。

### 路由 / 契约
- 路由无变化；/checkout/ 仍为私有页（spa-shell，不预渲染）。
- 契约：`GET /api/billing/methods` → `{"paypal":boolean,"waffo":boolean}`（公开只读、no-store、HEAD/GET，
  POST 405）。前端字段名逐字对齐；响应缺任一字段或非布尔 → 视为都不可用。
- closed 态邮箱收集：`POST /api/waitlist {email, source:'journey'}`（常量 `CLOSED_WAITLIST_SOURCE` 单点）。

### 测试
- `npx tsx --test tests/billing-methods-client.test.ts`；全量 191/191（基线 182，+9）。
- 浏览器验收脚本：Kanban 卡 t_cb72c246 evidence/verify.cjs（打桩三态）/ evidence/run2/verify-real2.cjs（真后端）。

### R17.8 验证
见 build-log.txt「R17.8」段：build 59/59 + sync-public OK；根仓 typecheck 0 错；单测 191/191；
check-tokens 色值 0（禁词 FAIL=study 正文存量 24 行，src=0）；check-links DEAD=0；verify:seo 存量 1 FAIL（首页 desc）；
impeccable regex 0、URL 仅存量 CHECKOUT kicker；selftest-prerender 15/15；
真实浏览器 打桩 91/91 + 真后端三种真实配置 44/44（dev 双 true / production 双 false / production+Waffo 仅 waffo true）。

### 遗留/移交
- waitlist 归因：结账 closed 态复用 `source:'journey'`。若要单独统计「等线上支付开放」的邮箱，需墨枢在
  /api/waitlist 的 source 枚举加值（如 `checkout_closed`），前端只改 `CLOSED_WAITLIST_SOURCE` 一行 + 单测⑤自动跟进。
- 上线效果：生产当前无凭据 → 用户进 /checkout/ 看到诚实面板 + Notify me；dev 环境仍双钮（mock 收银台）。
- 定价口径（非本卡，提请墨策/老板裁）：web/src/data/pricing.ts 月付字面量为 '$4.9' / '$9.9'（R15 定价终稿为规避
  全站禁词「$4.99/$9.99」所改），结账页订单摘要按字面显示「$4.9 /month」，观感像掉了一位数；是否改 '$4.90'/'$9.90'
  或改禁词表属定价文案决定，本卡未动。
- 环境备注：impeccable URL 模式在 root 下需 `IMPECCABLE_BROWSER=/tmp/chrwrap/chrome`（--no-sandbox 包装），否则 Chromium 拒启。

## A18. 定价页计费披露增量（Waffo 店铺审核前置，2026-11-25，t_a6b69881）

### 源码
- web/src/data/pricing.ts —— 新增 `PRICING_BILLING_COPY`（`altLead` / `note`）；既有锁定串与价格一字未改。
- web/src/pages/PricingPage.tsx —— 付费卡大价下一行另一周期价（`or $4.9/month` ↔ `or $49/year`，取自 `plan.prices`）；
  CTA 下渲染计费说明；Free 卡不变。两段都是普通 DOM 文本（无 noscript/hidden）。
- web/src/styles/pricing.css —— `.pricing-card__alt`（三卡渲染，Free 占位等高）；`.pricing-card__footnote` 12px + `text-wrap: balance`。
- scripts/selftest-prerender.py —— 第 5 步：/pricing/ 原始 HTML 无 JS 可读断言（3 条）。
- tests/pricing.test.ts —— 修订 1 条 + 新增 2 条。
- public/ —— 重建同步（仅 js/css hash 变：index-CaS-h4UM.js / index-XceYDIbm.css）；其余 58 页 hash 归一后逐字节不变。

### 口径变更（提请墨策/墨账同步 decisions）
- 2026-10-27「卡内无计费小字」做减法终态，自本卡起修订为：付费卡 CTA 下一行计费说明（老板本卡下令，Waffo 审核清单要求）。
- 卡底小字号 11px → 12px（Free 卡微文案同步）。

### 验证
见 build-log.txt「Waffo 店铺审核前置」段：build 59/59 + sync-public OK；typecheck 0；单测 197/197（基线 195）；
selftest-prerender 18/18；浏览器 47/47（无 JS × 双视口 + 切换交互 + 版式）；impeccable 仅存量 kicker；
Lighthouse /pricing/ a11y 100 / BP 100 / LCP 0.9s / CLS 0。

### 遗留/移交
- 存量未修：手机 390 切换格「Save 17% annually」折两行（改动前同样）；'$4.9'/'$9.9' 字面（A17 已提）。
- 未部署：部署由墨帅统一执行（`cd web && npm run build && npm run sync:public` 产物已就位）。
- 上线后复核口径：`curl -s https://hamfirst.com/pricing/ | grep -c "Renews automatically"` 应为 2；
  `grep -c "or \$4.9/month"` 应为 1（不带 JS）。

## A19. 法务页换用定稿 v2（R19.1，2026-11-26，t_2f02c8f4）

### 源码
- web/src/pages/legal/TermsPage.tsx —— v2 全量（15 节）；§7 CANCELLING = D-2 六段（已付当期结束前保持付费权益），整节一个替换单元。
- web/src/pages/legal/PrivacyPage.tsx —— v2 全量（13 节）：North America / 取消后留存按 D-2 / 泄露不写 72 小时。
- web/src/data/legal.ts —— 新增 `LEGAL_VERSION { lastUpdated, version }`；两页页首 + Terms §7 末段三处同一天。
- web/src/components/legal/Doc.tsx —— `DocSection` 加 `id`（节内锚点）。
- web/src/styles/docs.css —— 表格、加粗、锚点偏移、链接色、≤600px 表格收窄、text-wrap。
- scripts/selftest-prerender.py —— 第 6 步（legal 4 条）；tests/legal.test.ts —— 新增 5 条源码守卫。
- public/ —— 重建同步（index-DH_qsc2o.js / index-B-4gckGD.css）。

### 路由 / 契约
- 路由不变：/legal/terms/、/legal/privacy/（预渲染静态 HTML，无 JS 可读；锚点 #terms-1…15、#privacy-1…13）。
- 取消口径 = 老板 2026-11-26 终裁 D-2：取消只停下一笔扣款；已付当期结束前保持原档权益；到期转 Free 只读、导出 90 天从到期日起算；
  退款当日降档；到期前后均可重新开通。
- `<DEPLOY_DATE>` → `LEGAL_VERSION.lastUpdated`：部署日由墨帅填实际上线日期后 rebuild + sync-public。

### 部署闸（未部署）
- 必须等 R19.2 后端（src/billing/cancel.ts 改 D-2）落地后同批上线；现后端仍是取消即生效，文本先上 = 言行不一致。
- v2 稿 C 区站内跟改（ACCOUNT_COPY / SubscriptionPage / FaqPage / AdifPage / entitlements）须同批收口，不在本卡。

### 验证
见 build-log.txt「R19.1」段：逐字核对 PASS（字符序列一致）；build 59/59 + sync OK；typecheck 0；单测 202/202（+5）；
selftest-prerender 22/22；浏览器 72/72（无/有 JS × 双视口）；链接 6.30:1、390 表格三列全可见；impeccable 仅存量 kicker。

### 遗留/移交
- 存量未修（非本卡）：scripts/unit-test.sh 在 HEAD 即 exit=2（pricing/seo 测试 import.meta vs tsconfig.test.json）；
  check-tokens 禁词 26 处在 study 页；首页 desc 162>160。
- 上线后复核：`curl -s https://hamfirst.com/legal/terms/ | grep -c "until the end of the period you paid for"` 应为 1；
  `grep -c "DEPLOY_DATE\|takes effect right away"` 应为 0。

## A20. 设计 P0 修复批（R18.2，2026-11-26，t_75462978）

真源：/root/.hermes/mo/ham/moying-design-p0-fix-spec-v1.md + modun-google-signin-button-ruling-v1.md + moce-ham-trial-gate-copy-v1.md
（老板 2026-11-26 放行令三条：门控说明句复用考试页现句 / 解析锁只对游客 / P0-7 复盘钮本批不动）。

### 源码
- web/src/components/ui/Button.tsx —— `variant="google"` 唯一入口（内联 SVG G 徽标，无外部资源）；`small`。
- web/src/components/home/QuizCard.tsx —— P0-1/P0-4：选项左对齐（去 space-between）、解析锁与 Google 钮仅游客、试用墙文案、三条权益行全删。
- web/src/pages/exam/ExamPage.tsx —— P0-2/P0-3：TRIAL · n / 10 + 进度条、试用尽后章节锁定态（opacity .55 + 锁标 + aria-disabled）、
  Start/章节卡 → 门控卡平滑滚到视口中部并聚焦 Google 钮（focus preventScroll；落点靠 exam.css scroll-margin-top 76/80）。
- web/src/pages/exam/ExamReviewPage.tsx —— 复盘墙换 Google 钮（P0-7 复盘钮本体未动）。
- web/src/components/ui/SignInGate.tsx / layout/SignInModal.tsx / account/AccountPage.tsx / account/SubscriptionPage.tsx /
  pages/PricingPage.tsx —— 门控钮统一 Google 钮；PricingPage Free 卡 CTA → /practice-exam/technician/（Start free）。
- web/src/components/layout/nav.ts —— 静态 href="/practice-exam/" 清零（改 /practice-exam/technician/）。
- web/src/styles/tokens.css —— 新增 `--brand-google-stroke #747775 / --brand-google-fill / --brand-google-text / --shadow-google-hover`（无其它新色）。
- web/src/styles/ui.css —— `.btn--google`（14/20/500、1px #747775、G 20、gap 10、max-w 400、hover 只加阴影）+ `--block/--sm`。
- web/src/styles/exam.css / home.css / layout.css —— P0-1~P0-3 样式；页脚 ≤600 单列整行可点（规则放 layout.css，Layout 单源）。
- web/src/styles/touch.css（新增）+ main.tsx + base.css（`--tap-min: 44px`）—— P0-6：≤600 触控目标最小 44×44（正文内联链接除外）。
- public/ —— 重建同步（index-BV340AGG.js / index-Bpl1Qz2I.css）。

### 路由 / 契约
- 路由零变化；登录入口统一 `data-signin` + SIGNIN_URL；无后端/接口改动。

### 部署闸（未部署）
- 本卡只落代码并 push master；部署由墨帅统一执行（卡面口径）。上线前设计复核：1440/390 的 BEFORE→AFTER 判据见 build-log R18.2 段。

### 验证
见 build-log.txt「R18.2」段：typecheck 0 / build 59/59 + sync OK / 单测 202/202 / selftest-prerender 22/22 /
check-tokens 色值 0 + Layout PASS（禁词 = 存量 24 行 study 正文，HEAD 已有，本批未增）；impeccable regex 0 / URL 模式仅存量项（badge 11px、页顶 kicker），本批新增 0；
浏览器 DOM 实测双视口（本地 wrangler :8797 + 本地 D1）：触控 364 → 2（余 2 为正文内联链接，规格明示豁免）。

### 遗留/移交
- 禁词 24 行存量在 web/src/content/study/*.md（"no sign-up needed" ×10、"dues" ×2），属内容/墨策口径，不在本卡。
- scripts/unit-test.sh 在 HEAD 即 exit=2（同 A19 记录）；本卡用 `tsx --test tests/*.test.ts` 跑出 202/202。
- SignInModal 的 Google 钮在 DOM 中存在但 0×0：该钮只在 idle 相位渲染，而弹窗现只以 degraded 相位打开（探测失败才弹），正常路径不可达。
- 余下 2 个 <44 内联链接：首页 `.quiz-full`「Full practice exam →」(144×19)、学习页 `.study-jump__link`「practice T1 questions →」(150×18)。
