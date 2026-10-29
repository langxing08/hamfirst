/**
 * src/calc 入口 — 9 页计算器（hub 无公式）共 8 个公式模块的统一派发与入参校验
 * 公式口径唯一真源：calculator-data-v1.md（decisions 2026-10-27/28 终裁）；不得自行发明公式
 */
export { dipole } from "./dipole";
export { invertedV } from "./invertedV";
export { efhw } from "./efhw";
export { jPole } from "./jPole";
export { quarterWave } from "./quarterWave";
export { groundPlane } from "./groundPlane";
export { coaxLoss, attenuationDbPer100ft, COAX_SPECS } from "./coaxLoss";
export { rfExposure, mpeLimit, ROUTINE_EVALUATION_W } from "./rfExposure";
export { mToFt, ftToM, round, parsePositive, parseNonNegative, FT_PER_M } from "./units";

export type { DipoleResult } from "./dipole";
export type { InvertedVResult } from "./invertedV";
export type { EfhwResult } from "./efhw";
export type { JPoleResult } from "./jPole";
export type { QuarterWaveResult } from "./quarterWave";
export type { GroundPlaneResult } from "./groundPlane";
export type { CoaxLossResult, CoaxSpec } from "./coaxLoss";
export type { MpeLimit, MpePopulation, RfExposureResult } from "./rfExposure";

export const CALC_TYPES = [
  "dipole", "inverted-v", "efhw", "j-pole", "quarter-wave", "ground-plane", "coax-loss", "rf-exposure",
] as const;
export type CalcType = (typeof CALC_TYPES)[number];

/** 线天线频率域（MHz）：0.1–30000（沿用前端 calc.js 口径） */
export const FREQ_MIN = 0.1;
export const FREQ_MAX = 30000;
/** RF 暴露频率域（MHz）：MPE 表覆盖 0.3–100,000 */
export const EXPOSURE_FREQ_MIN = 0.3;
export const EXPOSURE_FREQ_MAX = 100000;
/** RF 暴露功率域（W）：1–100000（法定上限 1500 W，宽域留教育对照） */
export const POWER_MIN = 1;
export const POWER_MAX = 100000;
