/**
 * US 业余频段结构化数据 — 执照级 × 波段 × 模式 × 功率限
 * 真源（逐条可溯，版本 2026-10-27 eCFR，Title 47 last amended 2026-10-26）：
 *   - 47 CFR §97.301 授权频段表（ITU Region 2，按控制操作员执照级分表 a–e）
 *   - 47 CFR §97.305(c) 发射类型/频段表 + §97.307(f) 附加标准
 *   - 47 CFR §97.313 功率标准（1.5 kW PEP 总限、30 m 200 W、Tech/Novice HF 段 200 W、
 *     60 m 信道 100 W ERP / 5.3515–5.3665 9.15 W ERP、219–220 MHz 50 W）
 *   - CW 可用于控制操作员被授权的任何频率（§97.305(a)）
 * 波段内社区 band-plan 细分（如 FT8 落点）非 FCC 规定，不进本数据集。
 */

export type LicenseClass = "extra" | "advanced" | "general" | "technician";
export const SITE_LICENSE_TIERS: LicenseClass[] = ["technician", "general", "extra"];

export type BandMode = "cw" | "mcw" | "rtty" | "data" | "phone" | "image" | "test" | "ss" | "pulse";

export interface BandSegment {
  fromMHz: number;
  toMHz: number;
  modes: BandMode[];
  classes: LicenseClass[];
  /** 该段法定最大功率（W，PEP 发射机功率；注 ERP/EIRP 时 note 说明） */
  powerW: number;
  powerBasis: string;
  note?: string;
}

export interface BandEntry {
  name: string;
  rangeMHz: [number, number];
  segments: BandSegment[];
  sources: string[];
}

const ALL = ["extra", "advanced", "general", "technician"] as LicenseClass[];
const EAG = ["extra", "advanced", "general"] as LicenseClass[];
const EA = ["extra", "advanced"] as LicenseClass[];
const E = ["extra"] as LicenseClass[];
const EAGT_HF = ["extra", "advanced", "general", "technician"] as LicenseClass[];

const P1500 = "47 CFR §97.313(b) 1.5 kW PEP";
const P1500_60M_CH = "47 CFR §97.313(i) 100 W ERP on discrete channels";
const P1500_60M_BAND = "47 CFR §97.313(i) 9.15 W ERP in 5.3515–5.3665 MHz";
const P200_30M = "47 CFR §97.313(c)(1) 200 W PEP on 30 m";
const P200_TECH = "47 CFR §97.313(c)(2) 200 W PEP for Novice/Technician control operators";
const P50_219 = "47 CFR §97.313(h) 50 W PEP on 219–220 MHz";

export const US_BAND_PLAN: BandEntry[] = [
  {
    name: "160 m",
    rangeMHz: [1.8, 2.0],
    segments: [
      { fromMHz: 1.8, toMHz: 2.0, modes: ["cw", "rtty", "data", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b)(c)(d) R2 1800–2000 kHz", "97.305(c)(2)(iii)(iv)", "97.313(b)"],
  },
  {
    name: "80/75 m",
    rangeMHz: [3.5, 4.0],
    segments: [
      { fromMHz: 3.5, toMHz: 3.525, modes: ["cw", "rtty", "data"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 3.525, toMHz: 3.6, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 3.525, toMHz: 3.6, modes: ["cw"], classes: ["technician"], powerW: 200, powerBasis: P200_TECH, note: "Technician: CW only (§97.307(f)(9))" },
      { fromMHz: 3.6, toMHz: 3.7, modes: ["cw", "rtty", "data", "phone", "image"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 3.7, toMHz: 3.8, modes: ["cw", "rtty", "data", "phone", "image"], classes: EA, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 3.8, toMHz: 4.0, modes: ["cw", "rtty", "data", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b) 3.5–4.0 / (c) 3.525–3.6+3.7–4.0 / (d) 3.525–3.6+3.8–4.0 / (e) 3.525–3.6", "97.305(c)(3)(i)(ii)", "97.313(c)(2)"],
  },
  {
    name: "60 m",
    rangeMHz: [5.3305, 5.405],
    segments: [
      {
        fromMHz: 5.3515, toMHz: 5.3665, modes: ["phone", "rtty", "data"], classes: EAG, powerW: 9.15, powerBasis: P1500_60M_BAND,
        note: "Continuous segment; ERP limit computed as PEP × gain vs half-wave dipole",
      },
      {
        fromMHz: 5.332, toMHz: 5.332, modes: ["phone", "rtty", "data"], classes: EAG, powerW: 100, powerBasis: P1500_60M_CH,
        note: "Discrete channel 5332 kHz (USB dial); from/to = center-equivalent channel",
      },
      {
        fromMHz: 5.348, toMHz: 5.348, modes: ["phone", "rtty", "data"], classes: EAG, powerW: 100, powerBasis: P1500_60M_CH, note: "Discrete channel 5348 kHz",
      },
      {
        fromMHz: 5.373, toMHz: 5.373, modes: ["phone", "rtty", "data"], classes: EAG, powerW: 100, powerBasis: P1500_60M_CH, note: "Discrete channel 5373 kHz",
      },
      {
        fromMHz: 5.405, toMHz: 5.405, modes: ["phone", "rtty", "data"], classes: EAG, powerW: 100, powerBasis: P1500_60M_CH, note: "Discrete channel 5405 kHz",
      },
    ],
    sources: ["97.301(b)(c)(d) 5.3515–5.3665 MHz", "97.305(c)(3)(iii) channels + segment", "97.313(i)"],
  },
  {
    name: "40 m",
    rangeMHz: [7.0, 7.3],
    segments: [
      { fromMHz: 7.0, toMHz: 7.025, modes: ["cw", "rtty", "data"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 7.025, toMHz: 7.125, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 7.025, toMHz: 7.125, modes: ["cw"], classes: ["technician"], powerW: 200, powerBasis: P200_TECH, note: "Technician: CW only (§97.307(f)(9))" },
      { fromMHz: 7.075, toMHz: 7.1, modes: ["phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500, note: "§97.307(f)(11): Region 2 stations west of 130°W or south of 20°N only" },
      { fromMHz: 7.125, toMHz: 7.175, modes: ["cw", "phone", "image"], classes: EA, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 7.175, toMHz: 7.3, modes: ["cw", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b) 7.0–7.3 / (c) 7.025–7.3 / (d) 7.025–7.125+7.175–7.3 / (e) 7.025–7.125", "97.305(c)(3)(iv)(v)(vi)(vii)", "97.307(f)(9)(11)", "97.313(c)(2)"],
  },
  {
    name: "30 m",
    rangeMHz: [10.1, 10.15],
    segments: [
      { fromMHz: 10.1, toMHz: 10.15, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 200, powerBasis: P200_30M, note: "No phone/image on 30 m" },
    ],
    sources: ["97.301(b)(c)(d) 10.100–10.150 MHz", "97.305(c)(3)(viii)", "97.313(c)(1)"],
  },
  {
    name: "20 m",
    rangeMHz: [14.0, 14.35],
    segments: [
      { fromMHz: 14.0, toMHz: 14.025, modes: ["cw", "rtty", "data"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 14.025, toMHz: 14.15, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 14.15, toMHz: 14.175, modes: ["cw", "phone", "image"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 14.175, toMHz: 14.225, modes: ["cw", "phone", "image"], classes: EA, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 14.225, toMHz: 14.35, modes: ["cw", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b) 14.0–14.35 / (c)(d) 14.025–14.15+14.175–14.35 (G: 14.225–14.35)", "97.305(c)(3)(ix)(x)", "97.313(b)"],
  },
  {
    name: "17 m",
    rangeMHz: [18.068, 18.168],
    segments: [
      { fromMHz: 18.068, toMHz: 18.11, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 18.11, toMHz: 18.168, modes: ["cw", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b)(c)(d) 18.068–18.168 MHz", "97.305(c)(3)(xi)(xii)", "97.313(b)"],
  },
  {
    name: "15 m",
    rangeMHz: [21.0, 21.45],
    segments: [
      { fromMHz: 21.0, toMHz: 21.025, modes: ["cw", "rtty", "data"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 21.025, toMHz: 21.2, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 21.025, toMHz: 21.2, modes: ["cw"], classes: ["technician"], powerW: 200, powerBasis: P200_TECH, note: "Technician: CW only (§97.307(f)(9))" },
      { fromMHz: 21.2, toMHz: 21.225, modes: ["cw", "phone", "image"], classes: E, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 21.225, toMHz: 21.275, modes: ["cw", "phone", "image"], classes: EA, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 21.275, toMHz: 21.45, modes: ["cw", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b) 21.0–21.45 / (c)(d) 21.025–21.2+21.225–21.45 (G: 21.275–21.45) / (e) 21.025–21.2", "97.305(c)(3)(xiii)(xiv)", "97.313(c)(2)"],
  },
  {
    name: "12 m",
    rangeMHz: [24.89, 24.99],
    segments: [
      { fromMHz: 24.89, toMHz: 24.93, modes: ["cw", "rtty", "data"], classes: EAG, powerW: 1500, powerBasis: P1500 },
      { fromMHz: 24.93, toMHz: 24.99, modes: ["cw", "phone", "image"], classes: EAG, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b)(c)(d) 24.890–24.990 MHz", "97.305(c)(3)(xv)(xvi)", "97.313(b)"],
  },
  {
    name: "10 m",
    rangeMHz: [28.0, 29.7],
    segments: [
      { fromMHz: 28.0, toMHz: 28.3, modes: ["cw", "rtty", "data"], classes: ["extra", "advanced", "general"], powerW: 1500, powerBasis: P1500, note: "Beacon sub-band 28.2–28.3" },
      { fromMHz: 28.0, toMHz: 28.5, modes: ["cw"], classes: ["technician"], powerW: 200, powerBasis: P200_TECH },
      { fromMHz: 28.3, toMHz: 28.5, modes: ["phone", "image"], classes: ["extra", "advanced", "general"], powerW: 1500, powerBasis: P1500 },
      { fromMHz: 28.3, toMHz: 28.5, modes: ["phone"], classes: ["technician"], powerW: 200, powerBasis: P200_TECH, note: "Technician: SSB J3E/R3E only (§97.307(f)(10))" },
      { fromMHz: 28.5, toMHz: 29.7, modes: ["cw", "phone", "image"], classes: ["extra", "advanced", "general"], powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(b)(c)(d) 28.0–29.7 / (e) 28.0–28.5", "97.305(c)(3)(xvii)(xviii)(xix)(xx)", "97.307(f)(9)(10)", "97.313(c)(2)"],
  },
  {
    name: "6 m",
    rangeMHz: [50, 54],
    segments: [
      { fromMHz: 50, toMHz: 50.1, modes: ["cw"], classes: ALL, powerW: 1500, powerBasis: P1500, note: "Below 50.1 only CW is listed in §97.305(c); beacon sub-band 50.06–50.08" },
      { fromMHz: 50.1, toMHz: 54, modes: ["mcw", "phone", "image", "rtty", "data", "test"], classes: ALL, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(a) 50–54 MHz", "97.305(c)(4)(i)(ii)", "97.313(b)"],
  },
  {
    name: "2 m",
    rangeMHz: [144, 148],
    segments: [
      { fromMHz: 144, toMHz: 144.1, modes: ["cw"], classes: ALL, powerW: 1500, powerBasis: P1500, note: "CW-only edge; beacons 144.275–144.3 area conventions are voluntary" },
      { fromMHz: 144.1, toMHz: 148, modes: ["mcw", "phone", "image", "rtty", "data", "test"], classes: ALL, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(a) 144–148 MHz (R2)", "97.305(c)(4)(iii)", "97.313(b)"],
  },
  {
    name: "1.25 m",
    rangeMHz: [219, 225],
    segments: [
      { fromMHz: 219, toMHz: 220, modes: ["data"], classes: ALL, powerW: 50, powerBasis: P50_219, note: "Secondary allocation, fixed/data operation only" },
      { fromMHz: 222, toMHz: 225, modes: ["rtty", "data", "test", "mcw", "phone", "ss", "image"], classes: ALL, powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(a)(e) 219–220 + 222–225 MHz", "97.305(c)(4)(iv)(v)", "97.313(h)"],
  },
  {
    name: "70 cm",
    rangeMHz: [420, 450],
    segments: [
      { fromMHz: 420, toMHz: 450, modes: ["mcw", "phone", "image", "rtty", "data", "ss", "test"], classes: ALL, powerW: 1500, powerBasis: P1500, note: "50 W PEP limit in specified federal areas (§97.313(f)); Earth stations 435–438 MHz per §97.313(f)" },
    ],
    sources: ["97.301(a) 420–450 MHz (R2)", "97.305(c)(5)(i)", "97.313(f)"],
  },
  {
    name: "33 cm",
    rangeMHz: [902, 928],
    segments: [
      { fromMHz: 902, toMHz: 928, modes: ["mcw", "phone", "image", "rtty", "data", "ss", "test", "pulse"], classes: ALL, powerW: 1500, powerBasis: P1500, note: "50 W within 241 km of White Sands (§97.313(g))" },
    ],
    sources: ["97.301(a) 902–928 MHz", "97.305(c)(5)(ii)", "97.313(g)"],
  },
  {
    name: "23 cm",
    rangeMHz: [1240, 1300],
    segments: [
      { fromMHz: 1240, toMHz: 1270, modes: ["mcw", "phone", "image", "rtty", "data", "ss", "test"], classes: ["extra", "advanced", "general"], powerW: 1500, powerBasis: P1500 },
      { fromMHz: 1270, toMHz: 1295, modes: ["mcw", "phone", "image", "rtty", "data", "ss", "test"], classes: ALL, powerW: 1500, powerBasis: P1500, note: "Technician/Novice grant is 1270–1295 only (§97.301(e))" },
      { fromMHz: 1295, toMHz: 1300, modes: ["mcw", "phone", "image", "rtty", "data", "ss", "test"], classes: ["extra", "advanced", "general"], powerW: 1500, powerBasis: P1500 },
    ],
    sources: ["97.301(a) 1240–1300 / (e) 1270–1295 MHz", "97.305(c)(5)(iii)", "97.313(b)"],
  },
];

export const BAND_PLAN_SOURCES = [
  "47 CFR §97.301 Authorized frequency bands (eCFR current, accessed 2026-10-29; Title 47 last amended 2026-10-26)",
  "47 CFR §97.305 Authorized emission types + §97.307 Emission standards (same access date)",
  "47 CFR §97.313 Transmitter power standards (same access date)",
  "ITU Region 2 columns used throughout (US contiguous/Alaska/Hawaii)",
];
