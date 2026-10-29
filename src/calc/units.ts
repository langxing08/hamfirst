/**
 * 单位换算与数值工具（纯函数，无 Workers 依赖）
 * 口径：calculator-data-v1.md（t_f3db21fa，2026-10-28 终裁版本）
 */

export const FT_PER_M = 3.280839895; // 1 m = 3.280839895 ft（国际英尺，NIST 定义 0.3048 m/ft 之倒数）

export function mToFt(m: number): number {
  return m * FT_PER_M;
}

export function ftToM(ft: number): number {
  return ft / FT_PER_M;
}

export function round(x: number, digits = 2): number {
  const p = 10 ** digits;
  return Math.round(x * p) / p;
}

/** 解析正数；NaN/<=0/非有限 → null（API 层转 VALIDATION_FAILED） */
export function parsePositive(v: string | null): number | null {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/** 解析 ≥0 数（增益 dBi 允许 0） */
export function parseNonNegative(v: string | null): number | null {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}
