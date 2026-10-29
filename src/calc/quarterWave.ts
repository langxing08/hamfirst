/**
 * Quarter-wave 1/4 波垂直 — 辐射体 234/f ft（ARRL）；径向 246/f ft（自由空间 1/4λ，约长 5%）
 * 来源：calculator-data-v1.md §4（agentcalc「ARRL 234/f」；waveshed r=1.00 vs k=0.95；nrtechstudio/ARRL 数量指引）
 * 锚点：f=146.520 → 辐射体 1.60 ft、径向 1.68 ft
 */
import { ftToM, round } from "./units";

export interface QuarterWaveResult {
  /** 垂直辐射体 ft = 234/f（k≈0.95 已含） */
  radiatorFt: number;
  radiatorM: number;
  /** 每根径向 ft = 246/f（不乘 k，全尺寸 1/4λ） */
  radialFt: number;
  radialM: number;
  /** 架高 3–4 根即够；落地 ≥16（理想 32–60） */
  radialCountElevated: string;
  radialCountGround: string;
  formula: string;
  radialFormula: string;
}

export function quarterWave(fMHz: number): QuarterWaveResult {
  const radiator = 234 / fMHz;
  const radial = 246 / fMHz;
  return {
    radiatorFt: round(radiator, 2),
    radiatorM: round(ftToM(radiator), 2),
    radialFt: round(radial, 2),
    radialM: round(ftToM(radial), 2),
    radialCountElevated: "3–4 radials are enough when elevated (~1/8λ up)",
    radialCountGround: "≥16 radials on the ground; 32–60 ideal (ARRL/ON4UN)",
    formula: "radiator(ft) = 234 / f(MHz) — cut 5% long, trim to tune",
    radialFormula: "radial(ft) = 246 / f(MHz) (full-size 1/4λ, ~5% longer than radiator)",
  };
}
