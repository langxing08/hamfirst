/** Entitlements（R8.5 任务 2）——Free/Basic/Pro 权限位集中一处 can(user, feature)
 *  真源：PRD v0.4 §2.5 功能分档矩阵 + §0-8 分档铁律 + §10.2 取消红线。
 *  规则：
 *   - 订阅表 subscriptions 是档位唯一事实源；users.plan 只是展示缓存（webhook 同步维护）
 *   - active → 付费档全量；canceled → 立即掉档回 free + 数据只读 + 90 天导出窗口
 *   - refunded → 同 canceled 处理（退款=取消的子集，导出窗口照给）
 *   - past_due → 宽限至 period_end（PRD 未细化，工程口径，文档已注明）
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

  if (sub.status === "active" || sub.status === "past_due") {
    // past_due 宽限至 period_end（工程口径，API 文档已注明）
    const expired =
      sub.status === "past_due" && sub.period_end <= new Date().toISOString();
    if (!expired) {
      return { ...base, tier: sub.tier, access_mode: "full", export_until: null, subscription: subInfo };
    }
  }

  if (sub.canceled_at) {
    // §10.2 红线：取消=立即只读 + 90 天可导出
    return {
      ...base,
      tier: "free",
      access_mode: "readonly",
      export_until: plusDays(sub.canceled_at, CANCEL_EXPORT_WINDOW_DAYS),
      subscription: subInfo,
    };
  }

  return { ...base, tier: "free", access_mode: "full", export_until: null, subscription: subInfo };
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
