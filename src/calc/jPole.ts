/**
 * J-pole — 主公式 1/2λ 辐射段 468/f、1/4λ 匹配段 234/f（k7mem 通式，0.95 端效应已含）
 * M0UKD λ 通式（B=(λ/2)vf、C=(λ/4)vf、D=(λ/40)vf、A=0.75λvf）进推导对照
 * 来源：calculator-data-v1.md §3（k7mem.com/Ant_J-Pole.html；m0ukd.com Slim Jim/J-Pole calculator）
 * 锚点：f=146.520 → 辐射段 3.19 ft、匹配段 1.60 ft、馈点 2.01 in
 */
import { ftToM, round } from "./units";

export interface JPoleResult {
  /** 1/2λ 垂直辐射段 ft = 468/f */
  halfWaveSectionFt: number;
  halfWaveSectionM: number;
  /** 1/4λ 匹配段 ft = 234/f */
  quarterMatchSectionFt: number;
  quarterMatchSectionM: number;
  /** 50Ω 馈点自匹配段底部起 ft = (λ/40)·vf；vf=1 基准（M0UKD 口径，装调上下滑动找 1:1） */
  feedpointFromBottomFt: number;
  feedpointFromBottomIn: number;
  /** 整体长 A = 0.75λ·vf（M0UKD；vf≈1 裸线） */
  overallFt: number;
  /** λ ft = 984/f（M0UKD λ 通式对照用） */
  lambdaFt: number;
  spacingNote: string;
  formula: string;
  derivation: string;
}

export function jPole(fMHz: number, velocityFactor = 1.0): JPoleResult {
  const half = 468 / fMHz;
  const quarter = 234 / fMHz;
  const lambda = 984 / fMHz;
  const d = (lambda / 40) * velocityFactor;
  return {
    halfWaveSectionFt: round(half, 2),
    halfWaveSectionM: round(ftToM(half), 2),
    quarterMatchSectionFt: round(quarter, 2),
    quarterMatchSectionM: round(ftToM(quarter), 2),
    feedpointFromBottomFt: round(d, 3),
    feedpointFromBottomIn: round(d * 12, 2),
    overallFt: round(0.75 * lambda * velocityFactor, 2),
    lambdaFt: round(lambda, 2),
    spacingNote: "Element spacing is not critical — 45 mm typical on 2 m (M0UKD)",
    formula: "1/2λ section(ft) = 468 / f; 1/4λ match(ft) = 234 / f",
    derivation: "M0UKD: B=(λ/2)·vf, C=(λ/4)·vf, D=(λ/40)·vf, A=0.75λ·vf — starting point, slide for 1:1",
  };
}
