/**
 * R8.7 单测 — 日志工作台纯函数层：ADIF 3.1.4 解析/序列化 + 真实样本往返一致性 + 输入校验 + 波段表
 * 样本：tests/fixtures/sample.adi（6 条：混大小写标签/4 位时间/无 band 靠频率推段/非法呼号+非法日期各一）
 * 验收口径（任务卡）：真实 ADIF 样本文件进出一致（parse→entry→export→parse 字段等价）
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseAdif, exportAdif, entryToAdifRecord, adifRecordToEntry,
  bandFromFreq, normalizeBand, freqFromBand, normalizeTime, validateEntryInput, dedupeKey,
  QsoEntry,
} from "../src/logbook/adif";

// unit-test.sh 从项目根运行（tsc→CJS→node --test），fixtures 按项目根相对路径取
const SAMPLE = readFileSync(process.cwd() + "/tests/fixtures/sample.adi", "utf8");

// ---------------- 波段表 ----------------

test("bandFromFreq 锚点：14.074→20m、7.074→40m、3.573→80m、28.074→10m、21.074→15m、144.5→2m、50.1→6m", () => {
  assert.equal(bandFromFreq(14.074), "20m");
  assert.equal(bandFromFreq(7.074), "40m");
  assert.equal(bandFromFreq(3.573), "80m");
  assert.equal(bandFromFreq(28.074), "10m");
  assert.equal(bandFromFreq(21.074), "15m");
  assert.equal(bandFromFreq(144.5), "2m");
  assert.equal(bandFromFreq(50.1), "6m");
});

test("bandFromFreq 边界：段界值入段（14.0=20m/14.35=20m），段间洞= null，60m 段宽口径 5.06-5.45", () => {
  assert.equal(bandFromFreq(14.0), "20m");
  assert.equal(bandFromFreq(14.35), "20m");
  assert.equal(bandFromFreq(13.9), null); // 30m(≤10.15) 与 20m(≥14) 之间
  assert.equal(bandFromFreq(5.357), "60m");
  assert.equal(bandFromFreq(0), null);
  assert.equal(bandFromFreq(-1), null);
});

test("normalizeBand：20M/20→20m、1.25m 原样、xyz→null；freqFromBand(20m)=14.074", () => {
  assert.equal(normalizeBand("20M"), "20m");
  assert.equal(normalizeBand("20"), "20m");
  assert.equal(normalizeBand("1.25m"), "1.25m");
  assert.equal(normalizeBand("xyz"), null);
  assert.equal(freqFromBand("20m"), 14.074);
});

test("normalizeTime：HHMM→HHMMSS、HHMMSS 原样、非法 null", () => {
  assert.equal(normalizeTime("2359"), "235900");
  assert.equal(normalizeTime("131530"), "131530");
  assert.equal(normalizeTime("2460"), null);
  assert.equal(normalizeTime("13"), null);
});

// ---------------- 输入校验 ----------------

test("validateEntryInput 全量：合法输入归一（大写呼号/网格、时间补秒、band 由 freq 推导）", () => {
  const r = validateEntryInput(
    { callsign: "k3lr", qso_date: "20261024", time_on: "1315", freq: 14.074, mode: "ft8", gridsquare: "em72", rst_sent: "-09" },
    { partial: false },
  );
  assert.ok(r.ok);
  assert.equal(r.values.callsign, "K3LR");
  assert.equal(r.values.time_on, "131500");
  assert.equal(r.values.band, "20m");
  assert.equal(r.values.mode, "FT8");
  assert.equal(r.values.gridsquare, "EM72");
});

test("validateEntryInput：band/freq 全缺=拒；非法呼号/日期/网格=拒并指名字段", () => {
  const a = validateEntryInput({ callsign: "K3LR", qso_date: "20261024", time_on: "131500", mode: "FT8" }, { partial: false });
  assert.ok(!a.ok);

  const b = validateEntryInput({ callsign: "K3 LR", qso_date: "20261024", time_on: "131500", mode: "FT8", band: "20m" }, { partial: false });
  assert.ok(!b.ok && b.errors.some((e) => e.field === "callsign"));

  const c = validateEntryInput({ callsign: "K3LR", qso_date: "20269999", time_on: "131500", mode: "FT8", band: "20m" }, { partial: false });
  assert.ok(!c.ok && c.errors.some((e) => e.field === "qso_date"));

  const d = validateEntryInput({ callsign: "K3LR", qso_date: "20261024", time_on: "131500", mode: "FT8", band: "20m", gridsquare: "ZZ99" }, { partial: false });
  assert.ok(!d.ok && d.errors.some((e) => e.field === "gridsquare"));
});

test("validateEntryInput 增量（PATCH）：只校验出现字段；空串=清空可选字段", () => {
  const r = validateEntryInput({ comments: "", rst_sent: "59" }, { partial: true });
  assert.ok(r.ok);
  assert.equal(r.values.comments, null);
  assert.equal(r.values.rst_sent, "59");
  assert.equal("callsign" in r.values, false);
});

// ---------------- 解析（真实样本） ----------------

test("parseAdif 样本：6 条记录；头部 ADIF_VER/PROGRAMID 正确；混大小写标签与 4 位时间均吃到", () => {
  const p = parseAdif(SAMPLE);
  assert.equal(p.records.length, 6);
  assert.equal(p.header.ADIF_VER, "3.1.4");
  assert.equal(p.header.PROGRAMID, "hamtest");
  assert.equal(p.records[0].CALL, "K3LR "); // 长度含尾随空格=原值保真（entry 层再 trim）
  assert.equal(p.records[0].CALL.trim(), "K3LR");
  assert.equal(p.records[0].BAND, "20m"); // 小写 <Band:3> 标签
  assert.equal(p.records[1].TIME_ON, "2359"); // 4 位时间原值保留在解析层
});

test("adifRecordToEntry：必填缺/非法=拒（BAD! 呼号+20269999 日期）；G4XYZ 无 band 由 3.573 推 80m", () => {
  const p = parseAdif(SAMPLE);
  const bad = adifRecordToEntry(p.records[5]);
  assert.ok(!bad.ok);
  const noBand = adifRecordToEntry(p.records[4]);
  assert.ok(noBand.ok);
  assert.equal(noBand.entry?.band, "80m");
  assert.equal(noBand.entry?.freq, 3.573);
});

test("adifRecordToEntry：归一（time_on 2359→235900、呼号大写、COUNTRY/CONTEST_ID 进 extra）", () => {
  const p = parseAdif(SAMPLE);
  const e = adifRecordToEntry(p.records[1]);
  assert.ok(e.ok && e.entry);
  assert.equal(e.entry.time_on, "235900");
  assert.equal(e.entry.callsign, "JA1YXP");
  assert.equal(e.entry.extra?.COUNTRY, "Japan");
  const e0 = adifRecordToEntry(p.records[0]);
  assert.ok(e0.ok && e0.entry);
  assert.equal(e0.entry.extra?.CONTEST_ID, "CQWWSSB");
  assert.equal(e0.entry.extra?.COUNTRY, "United States");
});

// ---------------- 往返一致性（任务卡验收口径） ----------------

const CORE_KEYS: Array<[keyof QsoEntry, string]> = [
  ["station_callsign", "STATION_CALLSIGN"], ["callsign", "CALL"], ["qso_date", "QSO_DATE"],
  ["time_on", "TIME_ON"], ["time_off", "TIME_OFF"], ["band", "BAND"], ["mode", "MODE"],
  ["rst_sent", "RST_SENT"], ["rst_rcvd", "RST_RCVD"], ["gridsquare", "GRIDSQUARE"],
  ["my_gridsquare", "MY_GRIDSQUARE"], ["comments", "COMMENTS"], ["pota_ref", "POTA_REF"],
];

test("ADIF 往返一致：样本 5 条有效记录 entry→serialize→parse 核心字段全等（freq/tx_pwr 数值等价）", () => {
  const p = parseAdif(SAMPLE);
  for (const rec of p.records.slice(0, 5)) {
    const toEntry = adifRecordToEntry(rec);
    assert.ok(toEntry.ok && toEntry.entry, `record ${rec.CALL} should parse`);
    const entry = toEntry.entry as QsoEntry;
    const line = entryToAdifRecord(entry);
    const back = parseAdif(line).records[0];

    for (const [key, tag] of CORE_KEYS) {
      assert.equal(back[tag] ?? null, (entry[key] as string | null) ?? null, `${rec.CALL}.${tag}`);
    }
    assert.equal(Number(back.FREQ), entry.freq, `${rec.CALL}.FREQ 数值`);
    if (entry.tx_pwr !== null && entry.tx_pwr !== undefined) {
      assert.equal(Number(back.TX_PWR), entry.tx_pwr, `${rec.CALL}.TX_PWR 数值`);
    }
    // extra 逐键保真（COUNTRY/CONTEST_ID/NAME/QTH）
    for (const [k, v] of Object.entries(entry.extra ?? {})) {
      assert.equal(back[k.toUpperCase()], v, `${rec.CALL}.extra.${k}`);
    }
  }
});

test("exportAdif 文件级往返：头含 3.1.4+hamfirst+EOH；整文件导出→再解析→记录数与每条字段等价", () => {
  const p = parseAdif(SAMPLE);
  const entries = p.records
    .map((r) => adifRecordToEntry(r))
    .filter((r) => r.ok)
    .map((r) => r.entry as QsoEntry);
  assert.equal(entries.length, 5);

  const file = exportAdif(entries, "test-1.0");
  assert.ok(file.includes("<ADIF_VER:5>3.1.4"));
  assert.ok(file.includes("<PROGRAMID:8>hamfirst"));
  assert.ok(file.includes("<EOH>"));

  const reparsed = parseAdif(file);
  assert.equal(reparsed.records.length, 5);
  reparsed.records.forEach((rec, i) => {
    const again = adifRecordToEntry(rec);
    assert.ok(again.ok && again.entry);
    const e0 = entries[i];
    const e1 = again.entry;
    for (const [key] of CORE_KEYS) {
      assert.equal((e1 as unknown as Record<string, unknown>)[key] ?? null, (e0 as unknown as Record<string, unknown>)[key] ?? null);
    }
    assert.equal(e1.freq, e0.freq);
    assert.equal(e1.tx_pwr ?? null, e0.tx_pwr ?? null);
    assert.deepEqual(e1.extra ?? {}, e0.extra ?? {});
  });
});

test("dedupeKey：五元组同键判重（与 qsos 唯一索引同源）", () => {
  const a = { callsign: "K3LR", qso_date: "20261024", time_on: "131500", band: "20m" };
  const b = { callsign: "K3LR", qso_date: "20261024", time_on: "131500", band: "40m" };
  assert.equal(dedupeKey(a), dedupeKey({ ...a }));
  assert.notEqual(dedupeKey(a), dedupeKey(b));
});

test("parseAdif 容错：无头文件直接以 <CALL 起始；尾记录缺 <EOR> 也收", () => {
  const p1 = parseAdif("<CALL:4>K3LR<QSO_DATE:8>20261024<TIME_ON:4>1315<BAND:3>20m<MODE:3>FT8<EOR>");
  assert.equal(p1.records.length, 1);
  assert.equal(p1.records[0].CALL, "K3LR");
  const p2 = parseAdif("<CALL:4>W1AW<QSO_DATE:8>20261024<TIME_ON:6>120000<BAND:3>40m<MODE:3>CW");
  assert.equal(p2.records.length, 1);
  assert.equal(p2.records[0].CALL, "W1AW");
});
