/**
 * R8.7 任务 3 —— 统计聚合（就绪度仪表同款数据管线：一次登录门 + 数条 GROUP BY）
 * 口径：DXCC 国家数=distinct lower(extra.COUNTRY)（ADIF COUNTRY 字段导入进 extra；手动/快速录入无国家不计）
 * 月度曲线=近 12 个自然月（UTC，qso_date 前 6 位），服务端补零洞供图表直绘。
 */

import { Env, json } from "../common";
import { gateRead } from "./entries";

function last12Months(now = new Date()): string[] {
  const out: string[] = [];
  let y = now.getUTCFullYear();
  let m = now.getUTCMonth(); // 0-based
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export async function handleStats(request: Request, env: Env): Promise<Response> {
  const g = await gateRead(request, env);
  if (g instanceof Response) return g;
  const uid = g.user.id;

  const [totals, byMode, byBand, byMonth, byCountry] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS qsos, COUNT(DISTINCT callsign) AS uniq FROM qsos WHERE user_id = ?").bind(uid)
      .first<{ qsos: number; uniq: number }>(),
    env.DB.prepare("SELECT mode, COUNT(*) AS c FROM qsos WHERE user_id = ? GROUP BY mode ORDER BY c DESC, mode").bind(uid)
      .all<{ mode: string; c: number }>(),
    env.DB.prepare("SELECT band, COUNT(*) AS c FROM qsos WHERE user_id = ? GROUP BY band ORDER BY c DESC, band").bind(uid)
      .all<{ band: string; c: number }>(),
    env.DB.prepare(
      "SELECT substr(qso_date,1,6) AS ym, COUNT(*) AS c FROM qsos WHERE user_id = ? GROUP BY substr(qso_date,1,6)",
    ).bind(uid).all<{ ym: string; c: number }>(),
    env.DB.prepare(
      "SELECT COUNT(DISTINCT lower(json_extract(extra,'$.COUNTRY'))) AS n FROM qsos WHERE user_id = ? AND json_extract(extra,'$.COUNTRY') IS NOT NULL",
    ).bind(uid).first<{ n: number }>(),
  ]);

  const months = last12Months();
  const monthMap = new Map((byMonth.results ?? []).map((r) => [r.ym.slice(0, 4) + "-" + r.ym.slice(4, 6), r.c]));
  // 未来日期的 QSO（时钟漂移/提前补录）不丢数：窗口末尾按序补挂窗口之外且晚于当前月的数据月
  const extra = [...monthMap.keys()].filter((m) => m > months[months.length - 1]).sort();
  const monthly = [...months, ...extra].map((m) => ({ month: m, count: monthMap.get(m) ?? 0 }));

  return json(200, {
    total_qsos: totals?.qsos ?? 0,
    unique_callsigns: totals?.uniq ?? 0,
    dxcc_countries: byCountry?.n ?? 0,
    by_mode: (byMode.results ?? []).map((r) => ({ mode: r.mode, count: r.c })),
    by_band: (byBand.results ?? []).map((r) => ({ band: r.band, count: r.c })),
    monthly,
  });
}
