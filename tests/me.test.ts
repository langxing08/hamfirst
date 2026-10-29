/**
 * R8.5b 单测 — PATCH /api/me 校验器 parseMePatch（契约 §4 400 规则）
 * 口径：服务端 trim+大写化后校验；callsign ^[A-Z0-9]{3,10}$、grid ^[A-R]{2}\d{2}([A-X]{2})?$
 * license 枚举 TECHNICIAN/GENERAL/EXTRA（大小写不敏感；null/""=清除）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMePatch } from "../src/auth";

test("parseMePatch: 空对象=无字段（路由层 400 VALIDATION_FAILED）", () => {
  const r = parseMePatch({});
  assert.deepEqual(r.fields, {});
  assert.equal(r.error, undefined);
});

test("parseMePatch: 非对象 body → 错误", () => {
  assert.ok(parseMePatch(null).error);
  assert.ok(parseMePatch("ke0abc").error);
  assert.ok(parseMePatch(42).error);
});

test("parseMePatch: callsign 小写进大写出", () => {
  const r = parseMePatch({ callsign: "  ke0abc " });
  assert.equal(r.error, undefined);
  assert.equal(r.fields.callsign, "KE0ABC");
});

test("parseMePatch: callsign 边界长度 3/10 可用，2/11 拒", () => {
  assert.equal(parseMePatch({ callsign: "AB1" }).error, undefined);
  assert.equal(parseMePatch({ callsign: "A0B1C2D3E4" }).error, undefined);
  assert.equal(parseMePatch({ callsign: "AB" }).error, "CALLSIGN_INVALID");
  assert.equal(parseMePatch({ callsign: "A0B1C2D3E4F" }).error, "CALLSIGN_INVALID");
});

test("parseMePatch: callsign 符号/空格拒（KE0 ABC!）", () => {
  assert.equal(parseMePatch({ callsign: "KE0 ABC!" }).error, "CALLSIGN_INVALID");
});

test("parseMePatch: grid 4/6 字符 Maidenhead，越界字母/短格拒", () => {
  assert.equal(parseMePatch({ grid: "dn70" }).fields.grid, "DN70");
  assert.equal(parseMePatch({ grid: "dn70ab" }).fields.grid, "DN70AB");
  assert.equal(parseMePatch({ grid: "ZZ99" }).error, "GRID_INVALID"); // A-R 域外
  assert.equal(parseMePatch({ grid: "DN7" }).error, "GRID_INVALID"); // 3 字符
  assert.equal(parseMePatch({ grid: "DN70ZY" }).error, "GRID_INVALID"); // 后缀 A-X 域外
  assert.equal(parseMePatch({ grid: "DN70a" }).error, "GRID_INVALID"); // 5 字符
});

test("parseMePatch: license 枚举大小写不敏感，null/空串=清除", () => {
  assert.equal(parseMePatch({ license_class: "general" }).fields.license_class, "GENERAL");
  assert.equal(parseMePatch({ license_class: "Extra" }).fields.license_class, "EXTRA");
  assert.equal(parseMePatch({ license_class: null }).fields.license_class, null);
  assert.equal(parseMePatch({ license_class: "" }).fields.license_class, null);
  assert.equal(parseMePatch({ license_class: "AMATEUR" }).error, "LICENSE_INVALID");
  assert.equal(parseMePatch({ license_class: 7 }).error, "LICENSE_INVALID");
});

test("parseMePatch: 未提供字段不进 fields（部分更新语义）", () => {
  const r = parseMePatch({ callsign: "KE0ABC" });
  assert.equal(r.error, undefined);
  assert.ok(!("grid" in r.fields));
  assert.ok(!("license_class" in r.fields));
});

test("parseMePatch: 组合更新三字段一次过", () => {
  const r = parseMePatch({ callsign: "ke0abc", grid: "dn70", license_class: "TECHNICIAN" });
  assert.equal(r.error, undefined);
  assert.equal(r.fields.callsign, "KE0ABC");
  assert.equal(r.fields.grid, "DN70");
  assert.equal(r.fields.license_class, "TECHNICIAN");
});
