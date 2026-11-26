# NCVEC 题库源数据与题量出处（PROVENANCE）

抓取日：2026-10-24（墨界，R8-v1c 返工）。所有 PDF 由 ncvec.org 官方直接下载，解析脚本 `parse_pools.py` 可复跑（exit 0 = 全部校验通过）。解析器 v2 修订（2026-11-26）见第 5 节。

## 1. 采用的官方文件（现行最新版，均已含全部勘误）

| 等级 | 文件（本目录内） | 官方 URL | 版本/日期 |
|---|---|---|---|
| Technician (Element 2) | `tech_2026-2030_errata_2026-02-19.pdf` | https://ncvec.org/downloads/2026-2030%20Technician%20Pool%20and%20Syllabus%20Public%20Release%20Feb%2019%202026.pdf | 2026–2030 库，2025-12-18 发布，2026-02-19 勘误版 |
| General (Element 3) | `general_2023-2027_errata6_2026-02-04.pdf` | https://ncvec.org/downloads/General%20Class%20Pool%20and%20Syllabus%202023-2027%20Public%20Release%20with%206th%20Errata%20Feb%204%202026.pdf | 2023–2027 库，含第 6 次勘误（2026-02-04） |
| Amateur Extra (Element 4) | `extra_2024-2028_errata4_2026-02-04.pdf` | https://ncvec.org/downloads/2024-2028%20Extra%20Class%20Question%20Pool%20and%20Syllabus%20Public%20Release%20with%204th%20Errata%20Feb%204%202026.pdf | 2024–2028 库，含第 4 次勘误（2026-02-04） |

发布页（含勘误说明原文，题库公有领域声明）：https://ncvec.org/index.php/2026-2030-technician-question-pool · https://ncvec.org/index.php/2023-2027-general-question-pool-release · https://ncvec.org/index.php/2024-2028-extra-class-question-pool-release

各文件 sha256 见 `../data/pools/<level>.json` 的 `source.sha256` 字段（复跑 parse_pools.py 自动重算比对）。

## 2. 题量结论（以现行版官方 PDF 逐题解析为准）

| 等级 | 可用题数 | 撤用题数 | 撤用题号（正文 "Question Deleted" 标记，与勘误说明逐条对上） |
|---|---|---|---|
| Technician | **409** | 0 | — |
| General | **423** | 9 | G1A04, G1C08, G1C09, G1C10, G1E09, G6B09, G8C01, G9C06, G9D13 |
| Extra | **599** | 4 | E2A13, E4D05, E6D07, E9E10 |

## 3. 与 motan-fact-check-v0.md 在档数字的差异说明

motan 在档：Tech 409 / **Gen 429 / Extra 602**，其中 Gen/Extra 标注来源为 HamTestOnline 转述（unverified）。差异原因：

- **429 / 602 是题库"首次发布"的原始题量口径**（未扣勘误撤用）。
- 官方现行版 PDF 中，历次勘误撤用的题在正文以 "Question Deleted" 保留占位、不重排题号（官方原话 "The remaining questions … were not renumbered"）：
  - General：9 题撤用 → 原始 432 − 9 = **423** 可用。勘误链：第 2 次 1 题、第 3 次 G1C08+G1C10、第 4 次 G1E09、第 5 次 G8C01、第 6 次 G1A04+G1C09，另含 G6B09/G9C06/G9D13（勘误说明逐条可查，见上表）。
  - Extra：4 题撤用（E2A13、E4D05、E6D07、E9E10）→ **599** 可用。
- 模拟器按现行有效题抽卷，必须用扣除撤用后的可用题集，因此 **409/423/599 是正确采用口径**；409/429/602 口径会把已撤用题喂给用户。
- 注意：现行 PDF 顶部的 syllabus 汇总行部分未随最新勘误刷新（如 General G1 仍印 54，实际 52）；逐题正文 + 勘误说明才是权威。解析器已做三重校验：①每组题号 1..N 连续无缺口 ②正文删除标记与勘误说明撤用清单完全一致 ③每题恰 4 选项 + 有效答案字母、组卷组数 = 35/35/50；v2 追加 ④续行回归闸（题干 "?" 后不得再跟选项续行文字、行尾断词须重接、题块内不得混入页眉页脚）。复跑命令（仓库根目录；PDF 不入库）：`python3 data/parse_pools.py --pdf-dir <存放 3 个官方 PDF 的目录>`，产物 `data/pools/*.json` + `data/parse-report.json`；随后 `node scripts/gen-seed.mjs` 生成 `data/seed.sql`。

## 4. 产出

`../data/pools/{technician,general,extra}.json` —— 含每题 id/子元素/组/正确答案/FCC 条款引用/题干/4 选项，及 source 出处块。供 `scripts/gen-seed.mjs` 生成 `data/seed.sql`（本地 D1 自测 / R11 远端灌库）使用。

## 5. 解析器 v2 修订（2026-11-26，t_7a8e775e 墨界）

v1 缺陷：选项跨行时，续行被拼到**题干**尾部、该选项被截断（如 T8D11 题干多出 "retransmission"，选项 C 缺这一截）；另有行尾断词被拆成 "quarter- wave"。

v2 修正：续行归并到**当前选项**；行尾连字符断词重接（"quarter-" + "wave" → "quarter-wave"，悬垂连字符如 "17- and 12-meter" 保持原样）。

全库差异经脚本逐条归类（仅此两类，未解释差异 0）：**113 题**文字修正 —— Tech 22 / Gen 16 / Extra 75（续行归并 105 题，断词重接 8 题）。题号、顺序、正确答案字母、FCC 引用、题量（409/423/599）逐字段断言不变。修正清单（题号 + 修正前后）：`/root/.hermes/mo/ham/mojie-pool-parse-corrections-v1.md`。

独立交叉验证：poppler pdftotext（另一提取器）重建 1431 题，1419 题逐字相同，12 处仅差在 poppler 丢弃行尾连字符；修正后的 7 道 Tech 题另经 PDF 页面渲染目视核对逐字一致。

复跑环境（与下列 sha256 对应）：Python 3.14.7 + pypdf 6.21.1。

| 产物 | sha256 |
|---|---|
| `pools/technician.json` | `611820cef2284848e221f6a3091c20c6cfdc09100da7575547e8374d16e7acb5` |
| `pools/general.json` | `078de2646d9b29e6b1efa97c7e3dacccce6338c00836f7ade42b5cc9d1c92835` |
| `pools/extra.json` | `91512e15f4a1e8413dd1836c41ee4bda4b727fc0353dd3bb11f2c3df02256f7e` |
| `parse-report.json` | `6280c962c19cb9abd5709fe051726489c7b16f591f855cb3f7bd6db109436197` |
| `seed.sql`（`gen-seed.mjs` 产物，不入库） | `26554a4053187026e3be0301e52d4dcf438b2c1198c5d7adf636096c507c8162` |
