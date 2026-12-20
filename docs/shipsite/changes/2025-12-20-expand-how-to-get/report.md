# Report — 扩写 how-to-get-a-ham-radio-license（2025-12-20 Task）

## 改了什么

文件：`web/src/content/study/how-to-get-a-ham-radio-license.md`（唯一内容改动）。

1. **直接回答段（页面开头）**：新增 `## The short answer: how to get a ham radio license`，四点覆盖：
   - ① FRN：FCC CORES 注册、免费、约 20 分钟、替代 SSN，考卷与执照手续都挂它；
   - ② Technician 考试 35 题、答对 26 题（74%）通过，全部出自公开题库；
   - ③ 经志愿考官协调方（VEC，最大为 ARRL VEC）的 VE 团队考试，现场/线上均可；
   - ④ FCC 申请费 $35（通过后在线付）、考试费按 VEC 约 $5–15，付款后 FCC 通常 24–48 小时内签发执照与 callsign。
2. **三个原创示例**（虚构人物、非竞品文案）：Ana 15 天 FRN→callsign 完整时间线；16 岁 Marcus 展示 $5 考试费 + ARRL 青年计划报销 $35 的费用下限；Devon 同场连考 Technician+General、只付一次 $35。
3. **口径一致性**：把正文原「7–10 天出照」改为「付款后 24–48 小时」（速览表第 5/6 行、Step 6 第 2 条、FAQ 两条），费用口径统一为 $5–15 + $35 = $40–50。
4. **frontmatter description** 改为直接答案版（约 140 字符）：对准 "how to get a ham radio license" 并含 35 题/$35/24–48h 等事实。frontmatter title 与 H1 本就含目标查询，未改。

## SEO 核对结论

- 站点 head 的 title/description 唯一真源是 `web/src/seo.ts` 的 `SEO_ROUTES['/study/how-to-get-a-ham-radio-license/']`（`src/seo/pages.ts` 是 Worker 侧 404/301 裁决模块，不承载页面文案）。该条目现有 title = "How to Get a Ham Radio License: 3 Steps + Free Practice (2026)"、description 亦对准目标查询，**已满足验收，本 Task 未改也无需改**（该文件不在本 Task 可写范围）。页面可见副行与 Article JSON-LD 用 frontmatter，本 Task 已更新为直接答案版。
- 路由 `/study/how-to-get-a-ham-radio-license/`、语言（en）、统计标签加载、价格与结账全部未动。

## 遗留说明

- 姊妹篇 `ham-radio-license-test.md` 与 exam-day 页仍写「7–10 天」，不在本 Task 可写范围，建议后续统一为 24–48h 口径。
- exam-day 页的内链补充与收录设置核对属同 Change 的另一 Task，本 Task 不涉及。
- 构建与检查由平台 CI 执行，本报告不自行宣称通过。
