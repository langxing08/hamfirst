/**
 * Inverted-V 倒 V 天线 — 基础腿 234/f，ARRL/wb4bxw 修正：腿比平 dipole 加长 2–6%
 * 来源：calculator-data-v1.md §1（qsl.net/wb4bxw NOTE「许多计算器算短是错的」；k7mem 顶夹角 70–110°）
 * 几何恒等式（非经验值）：span=2L·sin(θ/2)、drop=L·cos(θ/2)
 * 锚点：f=7.200, θ=90° → 臂 32.50 ft / span 45.96 ft / drop 22.98 ft / trim 33.15–34.45 ft
 */
import { ftToM, round } from "./units";

export interface InvertedVResult {
  /** 每臂谐振长度 ft = 234/f（与平 dipole 同式） */
  legFt: number;
  legM: number;
  /** 下料区间（腿 ×1.02 – ×1.06，剪长不剪短） */
  trimStartFt: number;
  trimEndFt: number;
  /** 水平跨度 ft = 2L·sin(θ/2)，L=腿长 */
  spanFt: number;
  spanM: number;
  /** 顶点垂高 ft = L·cos(θ/2)（自馈点量起的支撑高度） */
  apexDropFt: number;
  apexDropM: number;
  formula: string;
  geometry: string;
}

export function invertedV(fMHz: number, apexAngleDeg: number): InvertedVResult {
  const leg = 234 / fMHz;
  const half = (apexAngleDeg * Math.PI) / 180 / 2;
  const span = 2 * leg * Math.sin(half);
  const drop = leg * Math.cos(half);
  return {
    legFt: round(leg, 2),
    legM: round(ftToM(leg), 2),
    trimStartFt: round(leg * 1.02, 2),
    trimEndFt: round(leg * 1.06, 2),
    spanFt: round(span, 2),
    spanM: round(ftToM(span), 2),
    apexDropFt: round(drop, 2),
    apexDropM: round(ftToM(drop), 2),
    formula: "leg(ft) = 234 / f(MHz); cut 2–6% LONG, then trim to tune",
    geometry: "span = 2·L·sin(θ/2); apex drop = L·cos(θ/2)",
  };
}
