/**
 * 工具簇 API handlers — R8.4（阶段二）
 * 端点（全部公开：工具页永不设墙，decisions 2026-10-24 SEO 保护原则）：
 *   GET /api/tools/calc/:type?f=&angle=&cable=&length=&power=&gain=&distance=&vf=
 *   GET /api/tools/bands?license=technician|general|extra
 *   GET /api/tools/morse[?text=]
 *   GET /api/tools/phonetics[?text=]
 *   GET /api/tools/abbreviations
 * 传播看板：src/api/propagation.ts（GET /api/propagation，契约 §10 公开口径）
 */
import { Env, err, json, methodNotAllowed, rateLimit, clientIp } from "../common";
import {
  dipole, invertedV, efhw, jPole, quarterWave, groundPlane, coaxLoss, rfExposure,
  CALC_TYPES, CalcType, FREQ_MIN, FREQ_MAX, EXPOSURE_FREQ_MIN, EXPOSURE_FREQ_MAX,
  POWER_MIN, POWER_MAX, parsePositive, parseNonNegative, COAX_SPECS,
} from "../calc";
import { US_BAND_PLAN, SITE_LICENSE_TIERS, LicenseClass, BAND_PLAN_SOURCES } from "../data/bandPlan";
import { MORSE_LETTERS, MORSE_DIGITS, MORSE_PUNCTUATION, encodeMorse, MORSE_SOURCES } from "../data/morse";
import { ICAO_ALPHABET, spellPhonetics, PHONETIC_SOURCES } from "../data/phonetics";
import { CW_ABBREVIATIONS, Q_SIGNALS, Q_SIGNAL_NOTE, PROSIGNS, PROSIGN_NOTE, ABBREV_SOURCES } from "../data/abbreviations";

const TOOLS_LIMIT = 30;  // 30 req/min/IP（读向工具端点）
const WINDOW = 60;

function inRange(v: number | null, lo: number, hi: number): v is number {
  return v !== null && v >= lo && v <= hi;
}

async function gate(request: Request, env: Env): Promise<Response | null> {
  if (!(await rateLimit(env, "tools", clientIp(request), TOOLS_LIMIT, WINDOW))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": String(WINDOW) } });
  }
  return null;
}

/** GET /api/tools/calc/:type */
export function handleCalc(request: Request, env: Env, type: string, q: URLSearchParams): Response {
  if (!CALC_TYPES.includes(type as CalcType)) return err(404, "NOT_FOUND");

  if (type === "dipole") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f }, result: dipole(f) });
  }
  if (type === "inverted-v") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    const angle = parsePositive(q.get("angle")) ?? 90;
    if (!inRange(angle, 20, 180)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f, apex_angle_deg: angle }, result: invertedV(f, angle) });
  }
  if (type === "efhw") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f }, result: efhw(f) });
  }
  if (type === "j-pole") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    const vf = parsePositive(q.get("vf")) ?? 1.0;
    if (!inRange(vf, 0.5, 1.0)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f, velocity_factor: vf }, result: jPole(f, vf) });
  }
  if (type === "quarter-wave") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f }, result: quarterWave(f) });
  }
  if (type === "ground-plane") {
    const f = parsePositive(q.get("f"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX)) return err(400, "VALIDATION_FAILED");
    return json(200, { type, input: { f_mhz: f }, result: groundPlane(f) });
  }
  if (type === "coax-loss") {
    const f = parsePositive(q.get("f"));
    const lengthFt = parsePositive(q.get("length"));
    if (!inRange(f, FREQ_MIN, FREQ_MAX) || !inRange(lengthFt, 1, 5000)) return err(400, "VALIDATION_FAILED");
    const cable = q.get("cable") ?? "LMR-400";
    if (!COAX_SPECS.some((c) => c.name.toLowerCase() === cable.toLowerCase())) return err(400, "VALIDATION_FAILED");
    const powerW = q.has("power") ? parsePositive(q.get("power")) : undefined;
    if (powerW !== undefined && !inRange(powerW, POWER_MIN, POWER_MAX)) return err(400, "VALIDATION_FAILED");
    return json(200, {
      type,
      input: { cable, f_mhz: f, length_ft: lengthFt, ...(powerW ? { power_w: powerW } : {}) },
      result: coaxLoss(cable, f, lengthFt, powerW ?? undefined),
      cables: COAX_SPECS.map((c) => ({ name: c.name, source: c.source })),
    });
  }
  // rf-exposure
  const f = parsePositive(q.get("f"));
  const power = parsePositive(q.get("power"));
  const gain = parseNonNegative(q.get("gain"));
  const distance = parsePositive(q.get("distance"));
  if (!inRange(f, EXPOSURE_FREQ_MIN, EXPOSURE_FREQ_MAX)) return err(400, "VALIDATION_FAILED");
  if (!inRange(power, POWER_MIN, POWER_MAX) || !inRange(gain, 0, 100) || !inRange(distance, 0.1, 10000)) {
    return err(400, "VALIDATION_FAILED");
  }
  return json(200, {
    type,
    input: { f_mhz: f, power_w: power, gain_dbi: gain, distance_m: distance },
    result: rfExposure(f, power, gain, distance),
  });
}

/** GET /api/tools/bands?license= */
export function handleBands(request: Request, env: Env, q: URLSearchParams): Response {
  const lic = q.get("license");
  if (lic !== null && !SITE_LICENSE_TIERS.includes(lic as LicenseClass)) return err(400, "VALIDATION_FAILED");
  const bands = lic
    ? US_BAND_PLAN.map((b) => ({
        name: b.name,
        rangeMHz: b.rangeMHz,
        segments: b.segments.filter((s) => s.classes.includes(lic as LicenseClass)),
        sources: b.sources,
      })).filter((b) => b.segments.length > 0)
    : US_BAND_PLAN;
  return json(200, {
    license: lic,
    bands,
    classes_included: lic ? [lic] : ["extra", "advanced", "general", "technician"],
    sources: BAND_PLAN_SOURCES,
    version: "eCFR current, accessed 2026-10-29",
  });
}

/** GET /api/tools/morse[?text=] */
export function handleMorse(request: Request, env: Env, q: URLSearchParams): Response {
  const text = q.get("text");
  if (text !== null) {
    if (text.length > 200) return err(400, "VALIDATION_FAILED");
    return json(200, { input: text, ...encodeMorse(text), sources: MORSE_SOURCES });
  }
  return json(200, {
    letters: MORSE_LETTERS,
    digits: MORSE_DIGITS,
    punctuation: MORSE_PUNCTUATION,
    sources: MORSE_SOURCES,
  });
}

/** GET /api/tools/phonetics[?text=] */
export function handlePhonetics(request: Request, env: Env, q: URLSearchParams): Response {
  const text = q.get("text");
  if (text !== null) {
    if (text.length > 100) return err(400, "VALIDATION_FAILED");
    return json(200, { input: text, ...spellPhonetics(text), sources: PHONETIC_SOURCES });
  }
  return json(200, { alphabet: ICAO_ALPHABET, sources: PHONETIC_SOURCES });
}

/** GET /api/tools/abbreviations */
export function handleAbbreviations(): Response {
  return json(200, {
    abbreviations: CW_ABBREVIATIONS,
    q_signals: Q_SIGNALS,
    q_signal_note: Q_SIGNAL_NOTE,
    prosigns: PROSIGNS,
    prosign_note: PROSIGN_NOTE,
    sources: ABBREV_SOURCES,
  });
}

/** /api/tools/* 路由入口 */
export async function handleTools(request: Request, env: Env, path: string): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const limited = await gate(request, env);
  if (limited) return limited;

  const rest = path.slice("/api/tools/".length);
  const qi = rest.indexOf("?");
  const sub = qi >= 0 ? rest.slice(0, qi) : rest;
  const q = new URL(request.url).searchParams;

  if (sub === "bands") return handleBands(request, env, q);
  if (sub === "morse") return handleMorse(request, env, q);
  if (sub === "phonetics") return handlePhonetics(request, env, q);
  if (sub === "abbreviations") return handleAbbreviations();
  if (sub.startsWith("calc/")) return handleCalc(request, env, sub.slice("calc/".length), q);
  return err(404, "NOT_FOUND");
}
