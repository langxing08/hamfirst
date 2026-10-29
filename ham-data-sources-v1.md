# ham-data-sources-v1 — 工具簇数据源溯源自档

补件产出：R8.4b（任务卡 t_9cb8b9db），2026-10-29。覆盖 R8.4 工具簇三块外部数据的权威出处，
与题库溯源自档（`data/PROVENANCE.md`）互补。改数据源必须先改本文档。

---

## 1. US 业余频段计划（`src/data/bandPlan.ts` → `GET /api/bands`）

**权威源：美国联邦法规 47 CFR Part 97（Amateur Radio Service），以 eCFR 官方现行版为准。**

- 口径：eCFR current，抓取/核对日 2026-10-29；Title 47 最近修正 2026-10-26。
- 入口：https://www.ecfr.gov/current/title-47/part-97 （Subpart D — Technical Standards）
- 逐条引用与用途：

| 条文 | 内容 | 本数据集用途 |
|---|---|---|
| 47 CFR §97.301 | 授权频率表（按 ITU Region × 控制操作员执照级分表 a–e） | 每波段各执照级的频率授权（全表用 Region 2 列） |
| 47 CFR §97.305(c) | 发射类型 × 频段授权表（+ §97.305(a)：CW 可用于一切被授权频率） | 每段 modes 字段 |
| 47 CFR §97.307(f) | 发射附加标准（(f)(9) Tech CW 限段、(f)(10) 10 m Tech SSB、(f)(11) 40 m 地理限） | 段级 note |
| 47 CFR §97.313 | 功率标准：1.5 kW PEP 总限 (b)、30 m 200 W (c)(1)、Novice/Tech HF 200 W (c)(2)、70 cm 特区 50 W (f)、33 cm 白沙 50 W (g)、219–220 MHz 50 W (h)、60 m 100 W ERP 信道 / 9.15 W ERP 连续段 (i) | 每段 powerW / powerBasis |

- **ARRL Band Plan（http://www.arrl.org/band-plan）仅作社区参考，非权威**：波段内 FT8 落点、
  CW/SSB 惯用细分等属自愿惯例，非 FCC 规定，**不进本数据集**（bandPlan.ts 头注同口径）。
- 版本锚点：`src/data/bandPlan.ts` 的 `BAND_PLAN_SOURCES` 常量内嵌同日期口径，
  eCFR 修正后须同步核对（§97.303/305/313 历史上不定期微调）。

## 2. NOAA 太阳指数（`src/api/propagation.ts` → `GET /api/propagation`）

**权威源：NOAA 太空天气预测中心（SWPC）公开 JSON API。数据属美国政府作品（public domain）。**

三个上游端点（实测抓取 2026-10-29，均 200 且字段与代码解析一致）：

| 端点 | 字段（代码采用） | 更新频率（实测/官方） |
|---|---|---|
| `https://services.swpc.noaa.gov/products/summary/10cm-flux.json` | `flux`（10.7 cm 太阳射电通量，sfu）、`time_tag`（小时粒度） | 每小时观测值；实测列表仅保留最新 1 条（源头为 Penticton 射电观测，当日正式值为本地正午 ≈20:00Z 那次） |
| `https://services.swpc.noaa.gov/json/planetary_k_index_1m.json` | `kp_index`（0–9 整数）、`estimated_kp`、`kp`（如 "0P"） | 每 1 分钟；实测保留约 358 条（≈6 h 滚动窗口） |
| `https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json` | `Kp`（3 h 均值）、`a_running`、`station_count` | 每 3 小时一行；实测保留 59 条（≈7.4 天） |

代码映射（`fetchSolarIndices`）：
- `sfi` = 10 cm flux 列表末条 `flux`；
- `kIndex` = 1 m 列表末条 `kp_index`（当前行星 K 指数）；
- `aIndex` = 3 h 列表最近 8 条 `a_running` 均值取整 —— **工程近似**：正式 A 指数为 UT 日
  8 个 3 h a 值均值，此处用滚动 8 条逼近"当日水平"，跨 UT 日时与官方日值略有出入。
- 落库节拍：成功响应写 KV（key `tools:propagation:v1`）缓存 30 min（设计包口径 "Updated every 30 min."），
  节流/超时由降级链兜底（见 §4）。

## 3. 摩斯电码 / 字母解释法码表（`src/data/morse.ts`、`src/data/phonetics.ts` → `/api/morse`、`/api/phonetics`）

**摩斯电码：ITU-R 建议 M.1677-1《International Morse code》（2009-10 现行版）。**
- 官方页（实测 HTTP 200，2026-10-29）：https://www.itu.int/rec/R-REC-M.1677-1-200910-I
- 覆盖 26 字母 + 10 数字 + 常用标点，逐条按 ITU 表抄录；prosigns（缩语设计包口径）另在
  `abbreviations.ts`，不混入本表。

**字母解释法：ICAO 无线电话拼写字母表（radiotelephony spelling alphabet），1956 定版，
流行名 "NATO phonetic alphabet"。ICAO Annex 10 Vol II 为条文真源。**
- **NATO 正字出处（Alfa / Juliett / X-ray）**：NATO 官方解密页
  https://www.nato.int/cps/en/natohq/declassified_136216.htm （实测抓取 2026-10-29）。
  该页对每个字母给出多个候选拼写并标注现行官方词：**Alfa=true**（Alpha=false）、
  **Juliett=true**（Jerusalem/Jig=false）、**X-ray=true**（带连字符）。
- 站内口径（moying-phonetics-terminology-v1）：全站 ICAO 正字 Alfa/Juliett/X-ray；
  数字改读 One…Niner 属 ICAO 附件 10 惯例。
- CW 缩语 / Q 简语：白话含义唯一真源为 moying 缩语设计包（冻结不改写）；学科溯源
  Q 简语 = ITU Radio Regulations Appendix 15，CW 缩语 = 百年业余惯例（ARRL Operating Aids 收录）。

## 4. 附：传播看板状态推算规则（工程拍板 v1，非官方预报）

13 波段 Open/Fair/Closed 为本站工程启发式（HF 上段 SFI 驱动、低段 Kp 驱动、VHF 本地恒开），
**不是 NOAA 官方预报**；页面文案须保持"经验法则"口径，不得表述为预报。

| 波段 | Open 最低 SFI | Fair 最低 SFI | Open 最大 Kp | Fair 最大 Kp |
|---|---|---|---|---|
| 160m / 80m | —（不依赖） | — | 2 | 4 |
| 60m / 40m | — | — | 3 | 4 |
| 30m | 90 | 70 | 3 | 5 |
| 20m | 120 | 90 | 3 | 4 |
| 17m | 140 | 100 | 3 | 4 |
| 15m | 160 | 120 | 3 | 4 |
| 12m | 180 | 140 | 2 | 3 |
| 10m | 200 | 150 | 2 | 3 |
| 6m | —（视距为主，恒 Fair："listen for openings"） | | 9 | 9 |
| 2m / 70cm | —（本地/中继，恒 Open） | | 9 | 9 |

- 指数缺失（sfi/kp 为 null）→ 该段 Fair + "Not enough data right now"。
- 降级链（上游失败时页面不白屏）：30 min 内缓存直接回（`cached:true`）；缓存过期但存在 →
  回旧数据（`stale:true` + notice）；无任何缓存 → 200 + `degraded:true` + 静态说明：
  > "Space-weather data is unavailable right now. HF conditions vary hour to hour — SFI above ~150
  > usually favors the upper HF bands, a K index of 3 or lower favors the low bands, and 2 m / 70 cm
  > work locally regardless."

---

*核对记录：三端点 + NATO 页 + ITU 页均于 2026-10-29 实测可访问（curl，证据见
`selftest-degrade-last.log` 及本卡 comment）。降级演示证据亦在该 log。*
