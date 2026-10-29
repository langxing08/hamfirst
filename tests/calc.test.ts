/**
 * R8.4 单测 — 共享计算模块公式抽算复验
 * 锚点全部来自 calculator-data-v1.md §9（2026-10-28 墨帅终裁冻结值）
 * + decisions.md 2026-10-27 抽算记录（468/7.2=65.0 等）+ RF 暴露 P1 修正后口径
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dipole, invertedV, efhw, jPole, quarterWave, groundPlane, coaxLoss, mpeLimit, rfExposure,
  parsePositive, FREQ_MIN, FREQ_MAX,
} from "../src/calc";

const close = (actual: number, expected: number, tol = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${expected} ±${tol}, got ${actual}`);

test("dipole 468/f：任务卡抽算组 468/7.2 = 65.0 ft，每臂 234/7.2 = 32.5 ft", () => {
  const r = dipole(7.2);
  close(r.totalFt, 65.0);
  close(r.legFt, 32.5);
  close(r.totalM, 19.81, 0.01);
});

test("dipole 边界频率 1.8 / 148 MHz（MF 顶与 2 m 顶）均可用", () => {
  close(dipole(1.8).totalFt, 260.0, 0.01);
  assert.ok(dipole(148).totalFt > 3 && dipole(148).totalFt < 4);
});

test("inverted-V 锚点：7.200 MHz / 90° → 臂 32.50 / span 45.96 / drop 22.98 / trim 33.15–34.45", () => {
  const r = invertedV(7.2, 90);
  close(r.legFt, 32.5);
  close(r.spanFt, 45.96, 0.01);
  close(r.apexDropFt, 22.98, 0.01);
  close(r.trimStartFt, 33.15, 0.01);
  close(r.trimEndFt, 34.45, 0.01);
});

test("inverted-V 顶夹角 70–110° 全程几何连续（span/drop 恒等式）", () => {
  for (let a = 70; a <= 110; a += 5) {
    const r = invertedV(14.2, a);
    const L = 234 / 14.2;
    const half = (a * Math.PI) / 360;
    close(r.spanFt, 2 * L * Math.sin(half), 0.02);
    close(r.apexDropFt, L * Math.cos(half), 0.02);
  }
});

test("EFHW 锚点：7.200 MHz → 辐射体 65.00 ft、λ 136.67 ft、counterpoise 6.83 ft、49:1", () => {
  const r = efhw(7.2);
  close(r.radiatorFt, 65.0);
  close(r.wavelengthFt, 136.67, 0.01);
  close(r.counterpoiseFt, 6.83, 0.01);
  assert.match(r.transformer, /49:1/);
});

test("EFHW 0.66 速度因子仅进馈线电气长度提示（468 终裁口径不乘 0.66）", () => {
  const r = efhw(7.2);
  close(r.radiatorFt, 468 / 7.2, 0.001);
  assert.match(r.coaxQuarterWaveFt, /0\.66/);
});

test("J-pole 锚点：146.520 MHz → 辐射段 3.19 ft、匹配段 1.60 ft、馈点 2.01 in", () => {
  const r = jPole(146.52);
  close(r.halfWaveSectionFt, 3.19, 0.01);
  close(r.quarterMatchSectionFt, 1.6, 0.01);
  close(r.feedpointFromBottomIn, 2.01, 0.01);
});

test("quarter-wave / ground-plane 锚点：146.520 → 辐射体 1.60 ft、径向 1.68 ft", () => {
  const q = quarterWave(146.52);
  close(q.radiatorFt, 1.6, 0.01);
  close(q.radialFt, 1.68, 0.01);
  const g = groundPlane(146.52);
  close(g.radiatorFt, 1.6, 0.01);
  assert.match(g.droopNote, /45/);
});

test("coax-loss 锚点：LMR-400/100 ft/146.520 → 1.49 dB、100W→71.0W；RG-58 对照 4.71 dB→33.8W", () => {
  const l = coaxLoss("LMR-400", 146.52, 100, 100);
  close(l.lossDb, 1.49, 0.01);
  close(l.powerAtAntennaW!, 71.0, 0.1);
  const r = coaxLoss("RG-58", 146.52, 100, 100);
  close(r.lossDb, 4.71, 0.01);
  close(r.powerAtAntennaW!, 33.8, 0.1);
});

test("coax-loss：datasheet 锚点频点取原值、超表域 clamp 不外推", () => {
  close(coaxLoss("LMR-400", 150, 100).attenuationDbPer100ft, 1.5, 0.001);
  const below = coaxLoss("LMR-400", 5, 100);
  assert.equal(below.clamped, true);
  close(below.attenuationDbPer100ft, 0.7, 0.001);
  const above = coaxLoss("LMR-400", 20000, 100);
  assert.equal(above.clamped, true);
  close(above.attenuationDbPer100ft, 5.1, 0.001);
});

test("RF 暴露 P1 修正锁：30–300 MHz 限值固定 1.0/0.2（不得用 f/300、f/1500）", () => {
  assert.equal(mpeLimit(146.52, "controlled").sMwCm2, 1.0);
  assert.equal(mpeLimit(146.52, "uncontrolled").sMwCm2, 0.2);
  assert.equal(mpeLimit(30, "controlled").sMwCm2, 1.0);
  assert.equal(mpeLimit(299.999, "uncontrolled").sMwCm2, 0.2);
});

test("RF 暴露五段限值表：段边公式逐段核对（OET-65 Appendix A Table 1）", () => {
  close(mpeLimit(0.3, "controlled").sMwCm2, 100);
  // 1.34 为段边界：落入 1.34–30 段，180/f² 在边界处 ≈100（表格设计的连续性）
  close(mpeLimit(1.34, "uncontrolled").sMwCm2, 180 / (1.34 * 1.34), 0.001);
  close(mpeLimit(1.34, "controlled").sMwCm2, 100, 0.001); // 受控表首段 0.3–3.0 边界内
  close(mpeLimit(3.0001, "controlled").sMwCm2, 900 / (3.0001 * 3.0001), 0.01);
  close(mpeLimit(7.2, "uncontrolled").sMwCm2, 180 / (7.2 * 7.2), 0.001);
  close(mpeLimit(300.0001, "controlled").sMwCm2, 300.0001 / 300, 0.001);
  close(mpeLimit(300.0001, "uncontrolled").sMwCm2, 300.0001 / 1500, 0.001);
  close(mpeLimit(1500.0001, "controlled").sMwCm2, 5);
  close(mpeLimit(1500.0001, "uncontrolled").sMwCm2, 1.0);
  // E/H 场公式
  close(mpeLimit(7.2, "uncontrolled").eVm!, 824 / 7.2, 0.001);
  close(mpeLimit(7.2, "controlled").hAm!, 4.89 / 7.2, 0.001);
});

test("RF 暴露锚点（修正后双 PASS 口径）：100W/146.52/2.15dBi/3m → S=0.145，非受控 72.5%、受控 14.5%", () => {
  const r = rfExposure(146.52, 100, 2.15, 3.0);
  close(r.eirpW, 164.1, 0.1);
  close(r.sMwCm2, 0.145, 0.001);
  assert.equal(r.uncontrolled.compliant, true);
  close(r.uncontrolled.ratio, 0.725, 0.005);
  close(r.controlled.ratio, 0.145, 0.005);
  assert.equal(r.controlled.compliant, true);
  assert.equal(r.routineEvaluation!.thresholdW, 50); // VHF 全部 50 W
});

test("RF 暴露极限功率：1500 W 法定上限与 100 kW 教育对照均收敛不炸", () => {
  const legal = rfExposure(14.2, 1500, 6, 10);
  assert.ok(Number.isFinite(legal.sMwCm2));
  // EIRP=5969 W，S=5969/(4π·10²)×0.1=0.475 mW/cm²，仍低于 20m 非受控 180/14.2²≈0.89
  close(legal.sMwCm2, 0.475, 0.005);
  assert.equal(legal.uncontrolled.compliant, true);
  const extreme = rfExposure(146.52, 100000, 0, 1);
  // S = 100000/(4π·1²)×0.1 = 795.8 mW/cm²，远超 0.2
  assert.ok(extreme.sMwCm2 > 790 && extreme.sMwCm2 < 800);
  assert.equal(extreme.uncontrolled.compliant, false);
});

test("RF 暴露频域边界 0.3–100,000 MHz：两端可用、超界抛错", () => {
  assert.ok(rfExposure(0.3, 100, 0, 3).sMwCm2 > 0);
  assert.ok(rfExposure(100000, 100, 0, 3).sMwCm2 > 0);
  assert.throws(() => mpeLimit(0.29, "controlled"));
  assert.throws(() => mpeLimit(100001, "controlled"));
});

test("API 入参域：0.1–30000 MHz 线天线域边界", () => {
  assert.equal(parsePositive("0.1"), FREQ_MIN);
  assert.equal(parsePositive("30000"), FREQ_MAX);
  assert.equal(parsePositive("0"), null);
  assert.equal(parsePositive("-7"), null);
  assert.equal(parsePositive("abc"), null);
  assert.equal(parsePositive(""), null);
  assert.equal(parsePositive(null), null);
});
