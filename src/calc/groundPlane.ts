/**
 * Ground-plane 地网天线 — 与 quarter-wave 同口径（辐射体 234/f、径向 246/f）
 * 差异：4 根径向下倾 45° → 阻抗自 ~35Ω 升向 ~72Ω，45° 落在中点附近 ≈50Ω 匹配
 * 来源：calculator-data-v1.md §5（agentcalc 45° 阻抗口径；hamantennas 1+4 构型）
 */
import { quarterWave, QuarterWaveResult } from "./quarterWave";

export interface GroundPlaneResult extends QuarterWaveResult {
  droopNote: string;
}

export function groundPlane(fMHz: number): GroundPlaneResult {
  return {
    ...quarterWave(fMHz),
    radialCountElevated: "4 radials, drooped 45° down from horizontal",
    droopNote: "Drooping the 4 radials ~45° raises feed impedance from ~35 Ω toward ~72 Ω — about 50 Ω at 45° (easy coax match)",
  };
}
