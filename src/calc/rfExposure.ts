/**
 * RF 暴露 — FCC OET-65 Edition 97-01 (Aug 1997)
 * 功率密度：S = P·G / (4πR²)（OET-65 式(3)，远场精确/近场过估=保守口径）
 * MPE 限值：OET-65 Appendix A Table 1 五段限值表（逐字口径）
 * ⚠ P1 历史教训（decisions 2026-10-27）：30–300 MHz 段限值为固定 1.0/0.2 mW/cm²，
 *   不得误用 300–1500 段的 f/300、f/1500 公式。此为本模块单测重点。
 * 例行评估门槛：47 CFR §97.13(c)(1) Table 1（经 OET-65 §4 引用）
 */

export type MpePopulation = "controlled" | "uncontrolled";

export interface MpeLimit {
  /** 段描述（MHz） */
  rangeMHz: string;
  /** E 场 V/m（表列或公式值；f/… 为代入后数值，原始公式见 formulaE） */
  eVm: number | null;
  /** H 场 A/m */
  hAm: number | null;
  /** 平面波等效功率密度 mW/cm²（*号=平面波等效） */
  sMwCm2: number;
  /** 平均时间 min */
  averagingMin: number;
  formulaE?: string;
  formulaH?: string;
  formulaS?: string;
}

/** OET-65 Appendix A Table 1（五段，逐字；E=614/824 等 V/m，S 带 * 者平面波等效） */
export function mpeLimit(fMHz: number, population: MpePopulation): MpeLimit {
  if (fMHz < 0.3 || fMHz > 100000) throw new RangeError("MPE table covers 0.3–100,000 MHz (OET-65 Table 1)");
  if (population === "controlled") {
    if (fMHz < 3.0) return { rangeMHz: "0.3–3.0", eVm: 614, hAm: 1.63, sMwCm2: 100, averagingMin: 6 };
    if (fMHz < 30) return { rangeMHz: "3.0–30", eVm: 1842 / fMHz, hAm: 4.89 / fMHz, sMwCm2: 900 / (fMHz * fMHz), averagingMin: 6, formulaE: "1842/f", formulaH: "4.89/f", formulaS: "(900/f²)*" };
    if (fMHz < 300) return { rangeMHz: "30–300", eVm: 61.4, hAm: 0.163, sMwCm2: 1.0, averagingMin: 6 };
    if (fMHz < 1500) return { rangeMHz: "300–1500", eVm: null, hAm: null, sMwCm2: fMHz / 300, averagingMin: 6, formulaS: "f/300" };
    return { rangeMHz: "1500–100,000", eVm: null, hAm: null, sMwCm2: 5, averagingMin: 6 };
  }
  // uncontrolled
  if (fMHz < 1.34) return { rangeMHz: "0.3–1.34", eVm: 614, hAm: 1.63, sMwCm2: 100, averagingMin: 30 };
  if (fMHz < 30) return { rangeMHz: "1.34–30", eVm: 824 / fMHz, hAm: 2.19 / fMHz, sMwCm2: 180 / (fMHz * fMHz), averagingMin: 30, formulaE: "824/f", formulaH: "2.19/f", formulaS: "(180/f²)*" };
  if (fMHz < 300) return { rangeMHz: "30–300", eVm: 27.5, hAm: 0.073, sMwCm2: 0.2, averagingMin: 30 };
  if (fMHz < 1500) return { rangeMHz: "300–1500", eVm: null, hAm: null, sMwCm2: fMHz / 1500, averagingMin: 30, formulaS: "f/1500" };
  return { rangeMHz: "1500–100,000", eVm: null, hAm: null, sMwCm2: 1.0, averagingMin: 30 };
}

export interface RfExposureResult {
  frequencyMHz: number;
  /** EIRP W = P·10^(dBi/10) */
  eirpW: number;
  /** 距离 m（输入） */
  distanceM: number;
  /** 功率密度 mW/cm² = EIRP/(4πR²) W/m² ×0.1 */
  sMwCm2: number;
  controlled: MpeLimit & { verdict: string; ratio: number; compliant: boolean };
  uncontrolled: MpeLimit & { verdict: string; ratio: number; compliant: boolean };
  routineEvaluation: { band: string; thresholdW: number } | null;
  basis: string;
}

/** 47 CFR §97.13(c)(1) Table 1 例行评估门槛（W 发射功率）——业余电台是否必须做评估 */
export const ROUTINE_EVALUATION_W: Record<string, number> = {
  "160m": 500, "80m": 500, "75m": 500, "40m": 500, "30m": 425, "20m": 225,
  "17m": 125, "15m": 100, "12m": 75, "10m": 50, "VHF": 50, "70cm": 70,
  "33cm": 150, "23cm": 200, "13cm": 250, "SHF": 250, "EHF": 250,
};

/** 业余频段→例行评估门槛波段键（VHF 全部 50 W） */
function routineBandKey(fMHz: number): string | null {
  const bands: [string, number, number][] = [
    ["160m", 1.8, 2.0], ["80m", 3.5, 3.6], ["75m", 3.6, 4.0], ["60m", 5.0, 5.5],
    ["40m", 7.0, 7.3], ["30m", 10.1, 10.15], ["20m", 14.0, 14.35], ["17m", 18.068, 18.168],
    ["15m", 21.0, 21.45], ["12m", 24.89, 24.99], ["10m", 28.0, 29.7],
    ["70cm", 420, 450], ["33cm", 902, 928], ["23cm", 1240, 1300], ["13cm", 2300, 2450],
  ];
  for (const [name, lo, hi] of bands) if (fMHz >= lo && fMHz <= hi) return name;
  if (fMHz >= 50 && fMHz < 300) return "VHF";
  if (fMHz >= 3000 && fMHz <= 300000) return "SHF";
  return null;
}

/**
 * S = P·10^(dBi/10) / (4πR²) [W/m²] × 0.1 [mW/cm²]（1 W/m² = 0.1 mW/cm²，OET-65 §1）
 * 原文注明：远场精确、近场过估（保守 worst case）。
 */
export function rfExposure(fMHz: number, powerW: number, gainDbi: number, distanceM: number): RfExposureResult {
  const eirp = powerW * Math.pow(10, gainDbi / 10);
  const sWm2 = eirp / (4 * Math.PI * distanceM * distanceM);
  const s = sWm2 * 0.1;

  const mk = (pop: MpePopulation) => {
    const lim = mpeLimit(fMHz, pop);
    const ratio = s / lim.sMwCm2;
    return {
      ...lim,
      ratio: Math.round(ratio * 1000) / 1000,
      compliant: s <= lim.sMwCm2,
      verdict:
        s <= lim.sMwCm2
          ? `Compliant: ${Math.round(ratio * 1000) / 10}% of the ${pop === "controlled" ? "occupational" : "general-population"} limit`
          : `Exceeds the ${pop === "controlled" ? "occupational" : "general-population"} limit by ${Math.round(ratio * 100) / 100}× — control access, lower power, or increase distance`,
    };
  };

  const bk = routineBandKey(fMHz);
  return {
    frequencyMHz: fMHz,
    eirpW: Math.round(eirp * 10) / 10,
    distanceM,
    sMwCm2: Math.round(s * 1000) / 1000,
    controlled: mk("controlled"),
    uncontrolled: mk("uncontrolled"),
    routineEvaluation: bk ? { band: bk, thresholdW: ROUTINE_EVALUATION_W[bk] } : null,
    basis: "FCC OET-65 (1997) Eq.(3): S = P·G / 4πR², far-field exact, near-field overestimates (conservative)",
  };
}
