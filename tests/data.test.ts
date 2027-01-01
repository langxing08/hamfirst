/**
 * R8.4 单测 — 数据集（band plan / morse / phonetics / abbreviations / 题池）与传播推算
 */
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { US_BAND_PLAN, SITE_LICENSE_TIERS, LicenseClass } from "../src/data/bandPlan";
import { encodeMorse, MORSE_LETTERS, MORSE_DIGITS } from "../src/data/morse";
import { ICAO_ALPHABET, spellPhonetics } from "../src/data/phonetics";
import { CW_ABBREVIATIONS, Q_SIGNALS, PROSIGNS } from "../src/data/abbreviations";
import { deriveBandStates } from "../src/api/propagation";

test("band plan 结构完整性：每段 from<=to、在波段内、classes/power 非空、来源齐全", () => {
  assert.ok(US_BAND_PLAN.length >= 16);
  for (const b of US_BAND_PLAN) {
    assert.ok(b.sources.length > 0, `${b.name} 缺来源`);
    for (const s of b.segments) {
      assert.ok(s.fromMHz <= s.toMHz, `${b.name} 段序错误`);
      assert.ok(s.fromMHz >= b.rangeMHz[0] - 0.0001 && s.toMHz <= b.rangeMHz[1] + 0.0001, `${b.name} 段越界`);
      assert.ok(s.classes.length > 0, `${b.name} 段缺执照`);
      assert.ok(s.powerW > 0, `${b.name} 段缺功率`);
      assert.ok(s.modes.length > 0, `${b.name} 段缺模式`);
      assert.ok(s.powerBasis.length > 0, `${b.name} 段缺功率依据`);
    }
  }
});

test("band plan 关键法定值抽查：30m 200W、Tech HF 200W、60m 9.15W ERP 段、219-220 50W", () => {
  const b30 = US_BAND_PLAN.find((b) => b.name === "30 m")!;
  assert.equal(b30.segments[0].powerW, 200);
  assert.ok(!b30.segments[0].modes.includes("phone"));
  const b40 = US_BAND_PLAN.find((b) => b.name === "40 m")!;
  const techSeg = b40.segments.find((s) => s.classes.includes("technician"))!;
  assert.equal(techSeg.powerW, 200);
  assert.deepEqual(techSeg.modes, ["cw"]);
  const b60 = US_BAND_PLAN.find((b) => b.name === "60 m")!;
  assert.equal(b60.segments[0].powerW, 9.15);
  assert.equal(b60.segments.filter((s) => s.powerW === 100).length, 4);
  const b125 = US_BAND_PLAN.find((b) => b.name === "1.25 m")!;
  assert.equal(b125.segments[0].powerW, 50);
});

test("band plan 执照过滤：technician 无 160m；10m 语音 28.3-28.5 含 SSB；extra 全段", () => {
  const has = (lic: LicenseClass, name: string) =>
    US_BAND_PLAN.filter((b) => b.name === name).flatMap((b) => b.segments).some((s) => s.classes.includes(lic));
  assert.equal(has("technician", "160 m"), false);
  assert.equal(has("technician", "10 m"), true);
  assert.equal(has("extra", "160 m"), true);
  const b10 = US_BAND_PLAN.find((b) => b.name === "10 m")!;
  const t283 = b10.segments.find((s) => s.fromMHz === 28.3 && s.classes.includes("technician"))!;
  assert.ok(t283.modes.includes("phone"));
  assert.equal(t283.powerW, 200);
});

test("morse：字母 26、数字 10；73=--... ...--（点读屏冻结值）；SOS 编码", () => {
  assert.equal(MORSE_LETTERS.length, 26);
  assert.equal(MORSE_DIGITS.length, 10);
  const enc = encodeMorse("73");
  assert.equal(enc.encoded, "--... ...--");
  assert.equal(encodeMorse("SOS").encoded, "... --- ...");
  assert.equal(encodeMorse("CQ CQ CQ DE W1ABC K").encoded,
    "-.-. --.- / -.-. --.- / -.-. --.- / -.. . / .-- .---- .- -... -.-. / -.-");
});

test("NATO/ICAO 正字锁：Alfa≠Alpha、Juliett≠Juliet、X-ray 连字符；W1ABC 报读", () => {
  assert.equal(ICAO_ALPHABET.length, 26);
  const words = ICAO_ALPHABET.map((e) => e.word);
  assert.ok(words.includes("Alfa") && !words.includes("Alpha"));
  assert.ok(words.includes("Juliett") && !words.includes("Juliet"));
  assert.equal(ICAO_ALPHABET.find((e) => e.letter === "X")!.word, "X-ray");
  const sp = spellPhonetics("W1ABC");
  assert.equal(sp.spelled, "Whiskey One Alfa Bravo Charlie");
  assert.equal(spellPhonetics("KC2Z/F").spelled, "Kilo Charlie Two Zulu stroke Foxtrot");
});

test("缩语表冻结量：CW 缩语 28、Q 简语 16、prosigns 4（moying-morse-abbrev-design-package-v1）", () => {
  assert.equal(CW_ABBREVIATIONS.length, 28);
  assert.equal(Q_SIGNALS.length, 16);
  assert.equal(PROSIGNS.length, 4);
  assert.equal(PROSIGNS.find((p) => p.sign.startsWith("SK"))!.morse, "...-.-");
});

test("传播推算：静默条件（SFI 150/K 2）低段与 20m 开放、10m Fair、13 行齐", () => {
  const bands = deriveBandStates(150, 2);
  assert.equal(bands.length, 13);
  const by = Object.fromEntries(bands.map((b) => [b.band, b.state]));
  assert.equal(by["160m"], "Open");
  assert.equal(by["80m"], "Open");
  assert.equal(by["20m"], "Open");
  assert.equal(by["15m"], "Fair"); // SFI 150 < 160
  assert.equal(by["10m"], "Fair"); // SFI 150 ≥ 150, K 2 ≤ 3 → Fair
  assert.equal(by["2m"], "Open");
  assert.equal(by["70cm"], "Open");
});

test("传播推算：高流量（SFI 220/K 1）上段 HF 开放", () => {
  const by = Object.fromEntries(deriveBandStates(220, 1).map((b) => [b.band, b.state]));
  assert.equal(by["10m"], "Open");
  assert.equal(by["12m"], "Open");
  assert.equal(by["15m"], "Open");
  assert.equal(by["20m"], "Open");
});

test("传播推算：磁暴（K 6）低段关闭、高流量上段也关闭", () => {
  const by = Object.fromEntries(deriveBandStates(220, 6).map((b) => [b.band, b.state]));
  assert.equal(by["160m"], "Closed");
  assert.equal(by["80m"], "Closed");
  assert.equal(by["40m"], "Closed");
  assert.equal(by["20m"], "Closed");
  assert.equal(by["2m"], "Open"); // 本地段不受磁暴影响
});

test("传播推算：指数缺失 → HF 全 Fair + 提示语，VHF 不受影响", () => {
  const bands = deriveBandStates(null, null);
  const hf = bands.filter((b) => !["6m", "2m", "70cm"].includes(b.band));
  assert.ok(hf.every((b) => b.state === "Fair" && b.reason === "Not enough data right now"));
  assert.equal(bands.find((b) => b.band === "2m")!.state, "Open");
});

// NCVEC 2026-02-06 撤废题排除（General 第 6 次勘误 G1A04/G1C09、Extra 第 4 次勘误 E4D05）。
// 题池 questions 数组是 seed.sql → D1 → 模拟考/章节练习抽题的唯一真源：三题在此缺席，
// 任何练习、模拟、体验卷都不会抽出（gen-seed.mjs 另按题号 RETIRED 双保险过滤）。
interface QuestionPoolFile {
  questions: { id: string }[];
  counts: { usable: number; deleted_ids: string[] };
}

test("NCVEC 撤废题排除：G1A04/G1C09（General）、E4D05（Extra）不在可用题集且撤废留痕", () => {
  const readPool = (level: string): QuestionPoolFile =>
    JSON.parse(readFileSync(`data/pools/${level}.json`, "utf8"));
  const general = readPool("general");
  const extra = readPool("extra");
  const genIds = new Set(general.questions.map((q) => q.id));
  const extIds = new Set(extra.questions.map((q) => q.id));
  assert.ok(!genIds.has("G1A04"), "G1A04 已撤废，不得出现在 general 可用题集");
  assert.ok(!genIds.has("G1C09"), "G1C09 已撤废，不得出现在 general 可用题集");
  assert.ok(!extIds.has("E4D05"), "E4D05 已撤废，不得出现在 extra 可用题集");
  // 撤废在官方勘误清单留痕（与 data/PROVENANCE.md 同口径）
  assert.ok(general.counts.deleted_ids.includes("G1A04"));
  assert.ok(general.counts.deleted_ids.includes("G1C09"));
  assert.ok(extra.counts.deleted_ids.includes("E4D05"));
  // usable 计数与实际可用题数一致（防止半剔除状态）
  assert.equal(general.questions.length, general.counts.usable);
  assert.equal(extra.questions.length, extra.counts.usable);
});
