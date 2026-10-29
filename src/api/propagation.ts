/**
 * 传播看板 API — GET /api/propagation（公开免费，契约 §10 口径：IP 10 req/min）
 * R8.4 实现（任务卡拍板，覆盖契约 §10 的 spots 口径——spots 聚合留待 v1.5 增强）：
 *   - NOAA SWPC 太阳指数：SFI（10.7cm 通量）+ Kp（行星 K 指数）+ A 指数（8 个 3h a 值均值）
 *   - 13 波段（160m→70cm，与传播页/频率簇口径一致）开放状态推算（Open/Fair/Closed + 白话原因）
 *   - KV 缓存 30 min；上游失败 → 降级：有旧缓存回旧数据（cached:true + stale），无缓存回静态说明（200，不白屏不 502）
 * 上游（实测 2026-10-29）：
 *   https://services.swpc.noaa.gov/products/summary/10cm-flux.json
 *   https://services.swpc.noaa.gov/json/planetary_k_index_1m.json
 *   https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json
 * 状态推算规则为本卡工程拍板（设计包 v1「状态推算规则归墨界」），逐条写入 ham-data-sources-v1.md。
 */
import { Env, err, json, rateLimit, clientIp } from "../common";

const PROP_LIMIT = 10;   // 契约 §10：公开 10 req/min/IP
const WINDOW = 60;
const CACHE_KEY = "tools:propagation:v1";
const FRESH_SEC = 30 * 60; // 30 min 节拍（设计包口径「Updated every 30 min.」）

export interface SolarIndices {
  /** 10.7 cm 太阳射电通量 sfu（SFI） */
  sfi: number | null;
  /** 行星 K 指数 0–9（当前） */
  kIndex: number | null;
  /** 当日 A 指数（最近 8 个 3h a 指数均值） */
  aIndex: number | null;
  fetchedAt: string;
}

export type BandState = "Open" | "Fair" | "Closed";
export interface BandCondition { band: string; state: BandState; reason: string }

interface Rule {
  band: string;
  /** Open 需要的最低 SFI（null=不依赖 SFI） */
  sfiOpen: number | null;
  /** Fair 需要的最低 SFI */
  sfiFair: number | null;
  /** Open 允许的最大 Kp；Fair 允许的最大 Kp */
  kpOpen: number;
  kpFair: number;
  lowBand: boolean;
}

/** 推算规则表（工程拍板 v1；HF 上段 SFI 驱动、低段 Kp 驱动、VHF 本地恒开） */
const RULES: Rule[] = [
  { band: "160m", sfiOpen: null, sfiFair: null, kpOpen: 2, kpFair: 4, lowBand: true },
  { band: "80m", sfiOpen: null, sfiFair: null, kpOpen: 2, kpFair: 4, lowBand: true },
  { band: "60m", sfiOpen: null, sfiFair: null, kpOpen: 3, kpFair: 4, lowBand: true },
  { band: "40m", sfiOpen: null, sfiFair: null, kpOpen: 3, kpFair: 4, lowBand: true },
  { band: "30m", sfiOpen: 90, sfiFair: 70, kpOpen: 3, kpFair: 5, lowBand: false },
  { band: "20m", sfiOpen: 120, sfiFair: 90, kpOpen: 3, kpFair: 4, lowBand: false },
  { band: "17m", sfiOpen: 140, sfiFair: 100, kpOpen: 3, kpFair: 4, lowBand: false },
  { band: "15m", sfiOpen: 160, sfiFair: 120, kpOpen: 3, kpFair: 4, lowBand: false },
  { band: "12m", sfiOpen: 180, sfiFair: 140, kpOpen: 2, kpFair: 3, lowBand: false },
  { band: "10m", sfiOpen: 200, sfiFair: 150, kpOpen: 2, kpFair: 3, lowBand: false },
  { band: "6m", sfiOpen: null, sfiFair: null, kpOpen: 9, kpFair: 9, lowBand: false },
  { band: "2m", sfiOpen: null, sfiFair: null, kpOpen: 9, kpFair: 9, lowBand: false },
  { band: "70cm", sfiOpen: null, sfiFair: null, kpOpen: 9, kpFair: 9, lowBand: false },
];

const VHF_BANDS = new Set(["6m", "2m", "70cm"]);

/** 由 SFI/Kp 推 13 波段状态（纯函数，单测覆盖） */
export function deriveBandStates(sfi: number | null, kp: number | null): BandCondition[] {
  return RULES.map((r) => {
    if (VHF_BANDS.has(r.band)) {
      if (r.band === "6m")
        return { band: r.band, state: "Fair" as BandState, reason: "Mostly line-of-sight — listen for openings and watch the beacons" };
      return { band: r.band, state: "Open" as BandState, reason: "Local and repeater coverage works every day" };
    }
    if (sfi === null || kp === null)
      return { band: r.band, state: "Fair" as BandState, reason: "Not enough data right now" };
    const kpOkOpen = kp <= r.kpOpen;
    const kpOkFair = kp <= r.kpFair;
    const sfiOkOpen = r.sfiOpen === null || sfi >= r.sfiOpen;
    const sfiOkFair = r.sfiFair === null || sfi >= r.sfiFair;
    if (r.lowBand) {
      if (kpOkOpen) return { band: r.band, state: "Open" as BandState, reason: `Quiet conditions (K ${kp}) — low-band noise is down` };
      if (kpOkFair) return { band: r.band, state: "Fair" as BandState, reason: `K ${kp} — some absorption on the low bands` };
      return { band: r.band, state: "Closed" as BandState, reason: `Stormy conditions (K ${kp}) — low bands are noisy` };
    }
    if (kpOkOpen && sfiOkOpen) return { band: r.band, state: "Open" as BandState, reason: `Sunspot flux ${sfi} is carrying this band well` };
    if (kpOkFair && sfiOkFair) return { band: r.band, state: "Fair" as BandState, reason: `Flux ${sfi}, K ${kp} — workable but patchy` };
    return { band: r.band, state: "Closed" as BandState, reason: `Flux ${sfi} is too low / conditions too disturbed (K ${kp})` };
  });
}

const DEGRADED_NOTICE =
  "Space-weather data is unavailable right now. HF conditions vary hour to hour — SFI above ~150 usually favors the upper HF bands, a K index of 3 or lower favors the low bands, and 2 m / 70 cm work locally regardless.";

async function fetchJson(base: string, path: string): Promise<unknown> {
  const r = await fetch(base + path, { headers: { accept: "application/json" }, cf: { cacheTtl: 300 } } as RequestInit);
  if (!r.ok) throw new Error(`${path} -> ${r.status}`);
  return r.json();
}

export async function fetchSolarIndices(base: string): Promise<SolarIndices> {
  const base_ = base.replace(/\/$/, "");
  const [flux, kp1m, kp3h] = await Promise.all([
    fetchJson(base_, "/products/summary/10cm-flux.json"),
    fetchJson(base_, "/json/planetary_k_index_1m.json"),
    fetchJson(base_, "/products/noaa-planetary-k-index.json"),
  ]);
  const fluxArr = flux as { flux?: number }[];
  const sfi = fluxArr?.[fluxArr.length - 1]?.flux ?? null;
  const kpArr = kp1m as { kp_index?: number }[];
  const kIndex = kpArr?.[kpArr.length - 1]?.kp_index ?? null;
  const a3h = kp3h as { a_running?: number }[];
  const last8 = (a3h ?? []).slice(-8).map((r) => r.a_running).filter((v): v is number => typeof v === "number");
  const aIndex = last8.length ? Math.round(last8.reduce((s, v) => s + v, 0) / last8.length) : null;
  if (sfi === null && kIndex === null) throw new Error("no usable indices");
  return { sfi, kIndex, aIndex, fetchedAt: new Date().toISOString() };
}

export async function handlePropagation(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") return err(405, "METHOD_NOT_ALLOWED", { headers: { Allow: "GET" } });
  if (!(await rateLimit(env, "prop", clientIp(request), PROP_LIMIT, WINDOW))) {
    return err(429, "RATE_LIMITED", { headers: { "Retry-After": String(WINDOW) } });
  }

  const cached = await env.WL_KV.get(CACHE_KEY, "json") as { fetched_at: string; indices: SolarIndices; bands: BandCondition[] } | null;
  const ageSec = cached ? (Date.now() - Date.parse(cached.fetched_at)) / 1000 : Infinity;

  if (cached && ageSec < FRESH_SEC) {
    return json(200, { ...cached, cached: true, stale: false });
  }

  const base = env.SWPC_BASE ?? "https://services.swpc.noaa.gov";
  try {
    const indices = await fetchSolarIndices(base);
    const bands = deriveBandStates(indices.sfi, indices.kIndex);
    const body = { fetched_at: indices.fetchedAt, indices, bands };
    await env.WL_KV.put(CACHE_KEY, JSON.stringify(body)).catch(() => {});
    return json(200, { ...body, cached: false, stale: false });
  } catch (e) {
    // 降级链：旧缓存 → 静态说明（200，页面不白屏）
    if (cached) {
      return json(200, { ...cached, cached: true, stale: true, notice: DEGRADED_NOTICE });
    }
    return json(200, {
      fetched_at: null,
      indices: null,
      bands: null,
      cached: false,
      stale: false,
      degraded: true,
      notice: DEGRADED_NOTICE,
    });
  }
}
