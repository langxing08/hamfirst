# NCVEC 题库源数据与题量出处（PROVENANCE）

抓取日：2026-10-24（墨界，R8-v1c 返工）。所有 PDF 由 ncvec.org 官方直接下载，解析脚本 `parse_pools.py` 可复跑（exit 0 = 全部校验通过）。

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
- 注意：现行 PDF 顶部的 syllabus 汇总行部分未随最新勘误刷新（如 General G1 仍印 54，实际 52）；逐题正文 + 勘误说明才是权威。解析器已做三重校验：①每组题号 1..N 连续无缺口 ②正文删除标记与勘误说明撤用清单完全一致 ③每题恰 4 选项 + 有效答案字母、组卷组数 = 35/35/50。复跑命令：`python3 parse_pools.py`（本目录）。

## 4. 产出

`../data/pools/{technician,general,extra}.json` —— 含每题 id/子元素/组/正确答案/FCC 条文引用/题干/4 选项，及 source 出处块。供 gen.py 构建模拟器使用。
