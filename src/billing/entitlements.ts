/** Entitlements（R8.5 任务 2；R19.2 取消口径）——Free/Basic/Pro 权限位集中一处 can(user, feature)
 *  真源：PRD v0.4 §2.5 功能分档矩阵 + §0-8 分档铁律 + §10.2 取消红线。
 *  取消口径（老板 2026-11-26 批准，以 R19.2 卡为准）：用户取消订阅后，**已付的当期结束前保持付费权益**；到期才降 Free。
 *  规则（档位判定唯一口，按「status + period_end + 当前时间」推导，全站不得在别处散落判断）：
 *   - 订阅表 subscriptions 是档位唯一事实源；users.plan 只是展示缓存（事件落地时同步；本文件兜底自愈）
 *   - active → 付费档全量
 *   - canceled / past_due 且 当前时间 < period_end → **保持付费档 + 完整访问**（取消=不再续费，不是立即掉档；
 *     past_due 宽限至 period_end 同此分支）
 *   - canceled / past_due 且 当前时间 ≥ period_end（或 period_end 无效）→ **兜底降档**：Free + 只读 + 导出窗口 90 天
 *     （从 period_end 起算；period_end 无效时从 canceled_at／当前时间起算）。每次解析权益时就地完成
 *     （写 users.plan 缓存），不依赖回调、不依赖 cron——老板禁巡检定时任务。
 *   - refunded → 立即降档（钱已退回，不看 period_end）：Free + 只读 + 90 天导出窗（从 canceled_at 起算）
 *   - ADIF 导入导出永不上付费墙（AC3 红线）；只读模式下导出开放至 export_until
 */

import { Env } from "../common";
import { CANCEL_EXPORT_WINDOW_DAYS } from "./pricing";

export type Tier = "free" | "basic" | "pro";

/** 全站权限位（v1 生效集；日志工作台/同步/语音=Pro 位 v1.5 接管消费，位先冻结） */
export type Feature =
  | "explanations_unlimited" // 深度解析无限（free=30 条/月，配额在 exam.ts）
  | "wrong_question_loop" // 错题循环
  | "study_plan_14d" // 14 天备考计划
  | "favorites_cloud_sync" // 收藏云同步
  | "streak" // streak 战绩
  | "tools_advanced" // 工具高级：切割清单打印/批量计算/保存方案/呼号保存列表/摩斯高级
  | "freq_full_view" // 频率完整视图+打印 PDF
  | "logbook_workbench" // 日志工作台全量（Pro，v1.5）
  | "sync_services" // 四服务自动同步（Pro，v1.5）
  | "voice_logging" // 语音速记 60min/月（Pro，v1.5；Free=0 分钟）
  | "rf_report" // RF 合规报告导出（Pro）
  | "feedline_planning" // 馈线规划（Pro）
  | "poster_pdf" // 高清打印级 PDF/海报（Pro 权益，10-25 拍板并入）
  | "adif_export"; // 数据出口：全档免费、永不付费墙（AC3 红线；只读窗口语义见 can）

const BASIC_FEATURES: Feature[] = [
  "explanations_unlimited",
  "wrong_question_loop",
  "study_plan_14d",
  "favorites_cloud_sync",
  "streak",
  "tools_advanced",
  "freq_full_view",
  "adif_export",
];

const PRO_FEATURES: Feature[] = [
  ...BASIC_FEATURES,
  "logbook_workbench",
  "sync_services",
  "voice_logging",
  "rf_report",
  "feedline_planning",
  "poster_pdf",
];

const FREE_FEATURES: Feature[] = ["adif_export"];

export function featureList(tier: Tier): Feature[] {
  if (tier === "pro") return PRO_FEATURES;
  if (tier === "basic") return BASIC_FEATURES;
  return FREE_FEATURES;
}

export interface Entitlements {
  user_id: number;
  tier: Tier;
  access_mode: "full" | "readonly";
  /** 只读导出截止（ISO）；full 模式为 null */
  export_until: string | null;
  subscription: null | {
    tier: "basic" | "pro";
    billing_cycle: "monthly" | "yearly";
    status: string;
    period_end: string;
    auto_renew: boolean;
    canceled_at: string | null;
    refunded_at: string | null;
  };
}

interface SubRow {
  tier: "basic" | "pro";
  billing_cycle: "monthly" | "yearly";
  status: string;
  period_end: string;
  auto_renew: number;
  canceled_at: string | null;
  refunded_at: string | null;
}

function plusDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86400_000).toISOString();
}

/** ISO 串 → 毫秒；空串/非法 → null（period_end 历史数据可能为空串） */
function toMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

/** users.plan 展示缓存自愈：仅当与推导结果不一致时才写一行；best-effort（失败不影响权益判定，下次调用再愈） */
async function syncPlanCache(env: Env, userId: number, tier: Tier): Promise<void> {
  try {
    await env.DB.prepare("UPDATE users SET plan = ?, updated_at = datetime('now') WHERE id = ? AND plan <> ?")
      .bind(tier, userId, tier)
      .run();
  } catch {
    // 缓存层：订阅表仍是事实源，不向上抛
  }
}

export async function getEntitlements(env: Env, userId: number): Promise<Entitlements> {
  const sub = await env.DB.prepare(
    `SELECT tier, billing_cycle, status, period_end, auto_renew, canceled_at, refunded_at
       FROM subscriptions WHERE user_id = ?`,
  )
    .bind(userId)
    .first<SubRow>();
  const base = { user_id: userId } as const;

  if (!sub) {
    return { ...base, tier: "free", access_mode: "full", export_until: null, subscription: null };
  }

  const subInfo: Entitlements["subscription"] = {
    tier: sub.tier,
    billing_cycle: sub.billing_cycle,
    status: sub.status,
    period_end: sub.period_end,
    auto_renew: sub.auto_renew === 1,
    canceled_at: sub.canceled_at,
    refunded_at: sub.refunded_at,
  };
  const paidFull = (): Entitlements => ({ ...base, tier: sub.tier, access_mode: "full", export_until: null, subscription: subInfo });
  const now = new Date();

  if (sub.refunded_at) {
    // 退款：钱已退回 → 立即降档，不看 period_end（口径不变）
    const fromMs = toMs(sub.canceled_at) ?? toMs(sub.refunded_at) ?? now.getTime();
    await syncPlanCache(env, userId, "free");
    return { ...base, tier: "free", access_mode: "readonly", export_until: plusDays(new Date(fromMs).toISOString(), CANCEL_EXPORT_WINDOW_DAYS), subscription: subInfo };
  }

  if (sub.status === "active") return paidFull();

  // canceled / past_due：看 period_end
  const endMs = toMs(sub.period_end);
  const ended = endMs === null || endMs <= now.getTime();
  if (!ended) {
    // 已付当期未结束：保持付费档 + 完整访问（取消=不再续费；past_due 宽限）
    if (sub.status === "canceled") await syncPlanCache(env, userId, sub.tier); // 旧口径取消曾把缓存写成 free → 自愈
    return paidFull();
  }

  // 到期兜底（回调丢失也能降档）：Free + 只读 + 导出窗口从 period_end 起算 90 天
  await syncPlanCache(env, userId, "free");
  const windowStart = endMs !== null ? sub.period_end : (toMs(sub.canceled_at) !== null ? sub.canceled_at! : now.toISOString());
  return { ...base, tier: "free", access_mode: "readonly", export_until: plusDays(windowStart, CANCEL_EXPORT_WINDOW_DAYS), subscription: subInfo };
}

export interface CanResult {
  allowed: boolean;
  reason?: "tier" | "readonly" | "export_expired";
}

/** 权限位唯一判定口。全站（前端引导、API 门控）一律经此，不得散落 if plan==… */
export function can(ent: Entitlements, feature: Feature): CanResult {
  if (feature === "adif_export") {
    // AC3：ADIF 出口全档免费。只读模式开放至 export_until；过期即关（§10.2「90 天内可导出」）
    if (ent.access_mode === "readonly") {
      const open = ent.export_until !== null && ent.export_until > new Date().toISOString();
      return open ? { allowed: true } : { allowed: false, reason: "export_expired" };
    }
    return { allowed: true };
  }
  if (!featureList(ent.tier).includes(feature)) return { allowed: false, reason: "tier" };
  if (ent.access_mode === "readonly") {
    // 只读模式：付费位全部冻结（工作台可看不可写——写入类 API 落地于 v1.5，位先冻结）
    return { allowed: false, reason: "readonly" };
  }
  return { allowed: true };
}
