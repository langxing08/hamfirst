/**
 * Coax-loss 同轴损耗 — 8 型线材 dB/100ft 原样引用厂商表 + 锚点间 log-log 插值
 * loss_total = a(f)·(L/100ft)；到达天线端功率 = P·10^(−loss/10)
 * 来源：calculator-data-v1.md §7（Belden 8216/9201/9258/8267 techdata；Times Microwave LMR-195/240/400/600 datasheet）
 * 锚点：LMR-400 / 100 ft / 146.520 MHz → 1.49 dB；100 W → 71.0 W（RG-58 对照 4.71 dB → 33.8 W）
 * 频域：插值仅限锚点范围，超界取端点值（clamped，不做外推）
 */

export interface CoaxSpec {
  /** 厂商型号名 */
  name: string;
  /** [MHz, dB/100ft] 锚点表（原样引用，不改写） */
  points: [number, number][];
  /** 速度因子（EFHW 页馈线常识段用） */
  velocityFactor?: number;
  source: string;
}

export const COAX_SPECS: CoaxSpec[] = [
  { name: "RG-174", points: [[50, 5.8], [100, 8.4], [200, 12.5], [400, 19.0], [700, 27.0], [900, 31.0], [1000, 34.0]], source: "Belden 8216 techdata" },
  { name: "RG-58", points: [[50, 2.5], [100, 3.8], [200, 5.6], [400, 8.4], [700, 11.7], [900, 13.7], [1000, 14.5]], velocityFactor: 0.66, source: "Belden 9201 techdata" },
  { name: "RG-8X", points: [[50, 2.1], [100, 3.1], [200, 4.5], [400, 6.6], [700, 9.1], [900, 10.7], [1000, 11.2]], source: "Belden 9258 techdata" },
  { name: "RG-213", points: [[50, 1.3], [100, 1.9], [200, 2.7], [400, 4.1], [700, 6.5], [900, 7.6], [1000, 8.0]], velocityFactor: 0.66, source: "Belden 8267 techdata" },
  { name: "LMR-195", points: [[30, 2.0], [50, 2.5], [150, 4.4], [220, 5.4], [450, 7.8], [900, 11.1], [1500, 14.5]], source: "Times Microwave LMR-195 datasheet" },
  { name: "LMR-240", points: [[30, 1.3], [50, 1.7], [150, 3.0], [220, 3.7], [450, 5.3], [900, 7.6], [1500, 9.9]], source: "Times Microwave LMR-240 datasheet" },
  { name: "LMR-400", points: [[30, 0.7], [50, 0.9], [100, 1.3], [150, 1.5], [220, 1.9], [450, 2.7], [900, 3.9], [1500, 5.1]], velocityFactor: 0.85, source: "Times Microwave LMR-400 datasheet" },
  { name: "LMR-600", points: [[30, 0.4], [50, 0.5], [150, 1.0], [220, 1.2], [450, 1.7], [900, 2.5], [1500, 3.3]], source: "Times Microwave LMR-600 datasheet" },
];

export interface CoaxLossResult {
  cable: string;
  /** 插值频率 MHz（超出锚点范围时为实际频率，clamped 标志说明取端点） */
  frequencyMHz: number;
  /** dB/100ft @f */
  attenuationDbPer100ft: number;
  clamped: boolean;
  /** 全线损耗 dB = a(f)·L/100 */
  lossDb: number;
  /** 可选：到达天线端功率 W = P·10^(−loss/10) */
  powerAtAntennaW: number | null;
  /** 可选：剩余百分比 */
  remainingPercent: number | null;
  method: string;
}

/** log-log 插值（工程惯例；锚点值原样引用不改写，超界取端点） */
export function attenuationDbPer100ft(spec: CoaxSpec, fMHz: number): { value: number; clamped: boolean } {
  const pts = spec.points;
  const lo = pts[0][0];
  const hi = pts[pts.length - 1][0];
  if (fMHz <= lo) return { value: pts[0][1], clamped: fMHz < lo };
  if (fMHz >= hi) return { value: pts[pts.length - 1][1], clamped: fMHz > hi };
  for (let i = 1; i < pts.length; i++) {
    if (fMHz <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const r = (Math.log(fMHz) - Math.log(x0)) / (Math.log(x1) - Math.log(x0));
      return { value: Math.exp(Math.log(y0) + r * (Math.log(y1) - Math.log(y0))), clamped: false };
    }
  }
  return { value: pts[pts.length - 1][1], clamped: false };
}

export function coaxLoss(cableName: string, fMHz: number, lengthFt: number, powerW?: number): CoaxLossResult {
  const spec = COAX_SPECS.find((c) => c.name.toLowerCase() === cableName.toLowerCase());
  if (!spec) throw new Error(`unknown cable: ${cableName}`);
  const { value, clamped } = attenuationDbPer100ft(spec, fMHz);
  const lossDb = (value * lengthFt) / 100;
  const remaining = powerW !== undefined ? Math.pow(10, -lossDb / 10) : null;
  return {
    cable: spec.name,
    frequencyMHz: fMHz,
    attenuationDbPer100ft: Math.round(value * 100) / 100,
    clamped,
    lossDb: Math.round(lossDb * 100) / 100,
    powerAtAntennaW: remaining !== null ? Math.round(powerW! * remaining * 10) / 10 : null,
    remainingPercent: remaining !== null ? Math.round(remaining * 1000) / 10 : null,
    method: "log-log interpolation between manufacturer datasheet points (clamped at table edges, never extrapolated)",
  };
}
