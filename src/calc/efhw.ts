/**
 * EFHW 端馈半波天线 — 辐射体 468/f ft（与 dipole 同式）；counterpoise ~0.05λ；49:1 变换器
 * 来源：calculator-data-v1.md §2（myantennas/ARRL Kit 66/33/16 ft 对照；antennacalcs 0.05λ≈6.5 ft on 40m）
 * 冲突备案（已终裁）：0.66 速度因子仅适用于同轴内电气长度（PE 绝缘），不适用辐射体（端效应 ~5% 已含在 468）
 * 锚点：f=7.200 → 辐射体 65.00 ft、λ 136.67 ft、counterpoise 6.83 ft
 */
import { ftToM, round } from "./units";

export interface EfhwResult {
  /** 辐射体长度 ft = 468/f */
  radiatorFt: number;
  radiatorM: number;
  /** 自由空间波长 ft = 984/f（936/f 含端效应的 0.95×492 不用于 λ 展示） */
  wavelengthFt: number;
  /** counterpoise ft = 0.05λ = 49.2/f */
  counterpoiseFt: number;
  counterpoiseM: number;
  transformer: string;
  /** 1/4 波同轴电气长度提示（solid PE VP=0.66）——仅馈线常识，非辐射体口径 */
  coaxQuarterWaveFt: string;
  warning: string;
  formula: string;
}

export function efhw(fMHz: number): EfhwResult {
  const radiator = 468 / fMHz;
  const lambda = 984 / fMHz;
  const counterpoise = 0.05 * lambda;
  return {
    radiatorFt: round(radiator, 2),
    radiatorM: round(ftToM(radiator), 2),
    wavelengthFt: round(lambda, 2),
    counterpoiseFt: round(counterpoise, 2),
    counterpoiseM: round(ftToM(counterpoise), 2),
    transformer: "49:1 (≈2450 Ω → 50 Ω; 64:1 for ≈3200 Ω) — feedpoint is 2000–3000 Ω",
    coaxQuarterWaveFt: `0.66 × 246 / f = ${round(0.66 * 246 / fMHz, 2)} ft (electrical, solid-PE coax only)`,
    warning: "High voltage at the feed end — respect power ratings at the transformer.",
    formula: "radiator(ft) = 468 / f(MHz); counterpoise = 0.05λ",
  };
}
