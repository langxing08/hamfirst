/**
 * Dipole 半波偶极天线 — 总长 468/f ft、每臂 234/f ft
 * 来源：calculator-data-v1.md §1（qsl.net/wb4bxw；KB6NU 468=492×~0.95 端效应）
 * 口径：decisions.md 2026-10-27 抽算「EFHW 65.0ft=468/7.2」同链；剪 5% 长再修剪
 */
import { ftToM, round } from "./units";

export interface DipoleResult {
  /** 总长 ft = 468/f */
  totalFt: number;
  totalM: number;
  /** 每臂 ft = 234/f（=468/2） */
  legFt: number;
  legM: number;
  /** 建议下料：总长上浮 ~5% 后取整到 0.1 ft，留修剪余量 */
  cutLongFt: number;
  formula: string;
}

export function dipole(fMHz: number): DipoleResult {
  const totalFt = 468 / fMHz;
  const legFt = 234 / fMHz;
  return {
    totalFt: round(totalFt, 2),
    totalM: round(ftToM(totalFt), 2),
    legFt: round(legFt, 2),
    legM: round(ftToM(legFt), 2),
    cutLongFt: round(Math.ceil(totalFt * 1.05 * 10) / 10, 1),
    formula: "L(ft) = 468 / f(MHz); each leg = 234 / f",
  };
}
