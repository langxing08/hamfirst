# 验证证据 · 2025-12-01 每日增长（工具漏斗埋点 + 摩尔斯电码字母表页）

- 任务：task_cf7aa000683b4d2fbf04「质量复核埋点与页面改动证据」
- 复核基线：b87967a5503c（base d8fc6b0 之上、两任务分支已集成的快照）
  - `shipsite/task-449bbeb9-48fe80f0-a1`（11 文件 / 45 编辑）：web/src/lib/analytics.ts + 10 个工具页 —— 工具漏斗埋点
  - `shipsite/task-449bbeb9-4a96b273-a1`（1 文件）：web/src/pages/morse/AlphabetIndexPage.tsx —— 字母表页 SEO 加强
- 复核方式：对快照中 12 个改动文件逐行静态走查。Required check「repository CI check」由 runtime/CI 执行并另行记录，本文件不代为宣称构建、测试或部署结果。

## 一、工具漏斗埋点复核（11 文件分支）

### 1.1 事件出口与口径（web/src/lib/analytics.ts）

- 通过：事件类型 `ToolFunnelEvent = 'task_start' | 'task_complete' | 'export'`，与 Change 要求的三事件一一对应；TS 联合类型约束全部调用点，不存在口径外事件名。
- 通过：双通道同名同值——Plausible：`plausible(event, { props: { tool_name } })`；GA4：`gtag('event', event, { tool_name })`，gtag 缺位回退 `dataLayer.push({ event, tool_name })`（GTM 容器兜底）。参数统一 snake_case `tool_name`，符合接 Plausible + GA4 的既有统计口径。
- 通过：容错纪律——`typeof window === 'undefined'` 短路；两条通道各自 try/catch；助手最外层再兜一层。任何通道缺失、被扩展拦截或抛错均静默降级，不阻塞 UI、不向页面外泄异常。

### 1.2 逐页接入点核对（tool_name 全部 snake_case）

| 页面 | tool_name | task_start | task_complete | export |
|---|---|---|---|---|
| calculators/DipolePage.tsx | `dipole` | 频率输入 onChange 首次 | result 首次（useEffect + ref 守卫） | 切割清单打印区外层 onClick |
| calculators/InvertedVPage.tsx | `inverted_v` | 同上 | 同上 | — |
| calculators/EfhwPage.tsx | `efhw` | 同上 | 同上 | — |
| calculators/JPolePage.tsx | `j_pole` | 同上 | 同上 | — |
| calculators/QuarterWavePage.tsx | `quarter_wave_vertical` | 同上 | 同上 | — |
| calculators/GroundPlanePage.tsx | `ground_plane` | 同上 | 同上 | — |
| calculators/RfExposurePage.tsx | `rf_exposure` | 输入卡 onChangeCapture 首次 | result 首次 | 合规报告导出区外层 onClick |
| calculators/CoaxLossPage.tsx | `coax_loss` | 输入卡 onChangeCapture 首次 | result 首次 | 「保存运行」区外层 onClick |
| morse/TranslatorPage.tsx | `morse_translator` | 输入偏离默认示例首次 | started 后首次非空结果 | Copy、Share link 按钮内 |
| morse/TrainerPage.tsx | `morse_trainer` | Start listening 按钮 | 每题判定（choose） | — |

覆盖对照 Change：8 个天线/射频计算器 + 翻译器 + 训练器共 10 个工具全部接入；与分支记录（11 文件 = analytics.ts + 10 页）一致。morse 其余页（hub/chart/learn/alphabet/abbreviations）不属于工具漏斗目标，未接入为正确口径。

### 1.3 不破坏现有页面逻辑

- 通过：全部埋点为 fire-and-forget 的 void 调用，不 await、不依赖返回值、不参与 setState 判断；`setRaw`/`setValue` 等原逻辑先于或独立于埋点执行。
- 通过：RfExposure / CoaxLoss 的 task_start 用 `onChangeCapture` 捕获阶段旁听，不影响输入控件自身 onChange；Dipole / RfExposure / CoaxLoss 的 export 埋点挂在 GateFlow 外层容器 onClick 上，无 preventDefault，Basic/Pro 升级弹流照常工作。
- 通过：Translator 的 task_complete 以 `startedRef` 为前置条件，默认示例输入进页不误报；task_start 以偏离默认值判定，与默认输入共存无冲突。
- 通过：task_start / task_complete 各页用 `useRef(false)` 守卫，每次挂载至多一次；Translator（copy/share）与 Trainer（每题判定）的多次触发点在页面层显式声明语义（见风险 2、3）。

## 二、字母表页 SEO 结构复核（AlphabetIndexPage.tsx，1 文件分支）

### 2.1 JSON-LD 可解析性

- 通过：`FAQ_JSON_LD` 为纯对象字面量：`@context=https://schema.org`、`@type=FAQPage`、`mainEntity` 由同一 `FAQS` 数组 map 出 4 个 Question（name + acceptedAnswer.text）——可见问答与结构化数据单源同出，无双份手抄漂移（R9.3 单源纪律）。
- 通过：全部字段值为字符串字面量，或由 `MORSE`（lib/cw）与 `CW_ABBREVIATIONS`（data/morse-ref）派生的模板串；CQ 词条用可选链带回退值（Calling any station），不存在 undefined 字段 → 序列化必为合法 JSON。
- 通过：事实抽查——SOS 段文案 three dots, three dashes, three dots 与 `MORSE.S='...'`、`MORSE.O='---'` 一致；CQ 段 `-.-. --.-` 与 `MORSE.C` / `MORSE.Q` 一致（页面同页标注 ITU-R M.1677 口径）。
- 范围限制：渲染组件 `web/src/components/JsonLd` 不在本次可读 glob 内，未逐行核验 `script[type=application/ld+json]` 的最终输出；数据载荷已验证可序列化，组件属既有基建、import 解析由 CI typecheck 覆盖（见风险 1）。

### 2.2 内链可达性

| 链接 | 出现位置 | 目标组件 |
|---|---|---|
| /morse-code/learn/ | FAQ 答案内 + KEEP GOING 页脚 | web/src/pages/morse/LearnPage.tsx ✓ |
| /morse-code/chart/ | FAQ SOS 答案内 + 页脚 | web/src/pages/morse/ChartPage.tsx ✓ |
| /morse-code/translator/ | FAQ 答案内 + 页脚 | web/src/pages/morse/TranslatorPage.tsx ✓ |
| /morse-code/trainer/ | 页脚 | web/src/pages/morse/TrainerPage.tsx ✓ |

- 通过：四个目标页组件均在仓库中且走同一 `useSEO` 路由口径；全部为 react-router `Link` + 尾斜杠路径，与 MorseHub / ChartPage 既有互链完全同路径（Change 亦注明线上已有该页）。
- 通过：chart / learn / translator 三方互链齐全（Change 要求）；页面未链接尚不存在的 `/morse-code/alphabet/{ch}/` 详情页，无死链。

### 2.3 直接回答与单源

- 通过：首屏 QUICK ANSWER 卡内联 26 字母完整对照（`DIRECT_ANSWER`），单源派生自 `CHAR_LIST.slice(0, 26)` + `MORSE`；LETTERS / DIGITS 两网格与直接回答同一数据源，摩尔斯表无第二份手抄。

## 三、红线检查（验收项 2）

- 通过：本次复核唯一写入 `docs/shipsite/changes/2025-12-01-funnel-alphabet/evidence.md`（在可写声明内）；未触碰 package.json（deploy=exit 1 红线在快照中原样）、wrangler.toml（PLACEHOLDER_R11 占位原样）、web/src/styles/tokens.css、migrations、public/_headers。
- 通过：逐文件核对两分支 12 个改动文件，无任何 hex / rgb() / hsl() 色值字面量；样式全部复用既有 class，配色只出 tokens.css 的纪律未被破坏。

## 四、遗留风险与跟进建议

1. **JsonLd 组件本体未复核**（不在本次可读范围）：JSON-LD 数据载荷已验证可序列化；建议集成预览后对 /morse-code/alphabet/ 查看页面源码确认 `application/ld+json` script 正常输出（由后续运行时/部署后验证，本文件不代宣称）。
2. **Trainer 的 task_complete 为每题计分语义**：每次判定触发一次而非每会话一次；与 Change「出成绩」口径一致，但看板侧应按题次而非会话解读漏斗。
3. **受门控 export 是点击意图口径**：dipole 打印 / rf 报告 / coax 保存在外层容器点击即上报，用户未完成 Basic/Pro 升级也计数；与 Change 对 export「导出动作」的定义一致，分析时需知晓。
4. **Plausible 需后台预注册**：task_start / task_complete / export 三个自定义事件未在 Plausible 事件配置登记时会被静默丢弃；GA4 侧 `tool_name` 需注册为自定义事件参数（自定义维度）才能进报表。运营跟进项，非代码缺陷。
5. **线上效果只能部署后实测**：「7 天 54 访客、关键事件 0」是否改善取决于部署与真实流量，静态复核不构成效果结论。
6. **ChartPage 的 Print the full chart 按钮未纳入 export 口径**：不在本次两分支声明范围内；若后续要把图表打印计入漏斗，可作为跟进项。
7. **alphabet 字符详情页未建**：Change 按防内耗口径只加强既有索引页；`/morse-code/alphabet/{ch}/` 留待后续 SEO 批次，当前页面内无指向它的死链。

## 五、验收对照

| 任务验收 | 结果 |
|---|---|
| evidence.md 记录两任务的验证结果与任何遗留风险 | 通过（见第一、二、四节） |
| 未发现硬编码色值或红线文件被改动 | 通过（见第三节） |

Required check「repository CI check」由 runtime/CI 执行并记录，本文件不代为宣称其结果。
