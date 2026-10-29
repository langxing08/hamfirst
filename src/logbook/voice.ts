/**
 * R8.7 任务 5 —— 语音速记月额度（Pro 60min/月，静默计数）
 * PRD §3.1：封顶 60 分钟/订阅月（自然月 UTC，与解析配额同口径）；超额=降级手动输入（前端切换，不打断）
 * 额度静默（硬性）：本端点任何响应不携带 minutes_used/remaining 类字段；voice_usage 表计数永不下发。
 */

import { Env, err, json } from "../common";
import { currentPeriod } from "../common";
import { gateWriteFeature } from "./entries";

export const VOICE_MONTHLY_LIMIT_MIN = 60;

export async function handleVoiceUsage(request: Request, env: Env): Promise<Response> {
  const g = await gateWriteFeature(request, env, "voice_logging");
  if (g instanceof Response) return g;
  let body: { minutes?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const minutes = typeof body.minutes === "number" ? body.minutes : Number(body.minutes);
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > VOICE_MONTHLY_LIMIT_MIN) {
    return err(400, "VALIDATION_FAILED");
  }

  const period = currentPeriod();
  const row = await env.DB.prepare(
    "SELECT minutes_used FROM voice_usage WHERE user_id = ? AND period = ?",
  ).bind(g.user.id, period).first<{ minutes_used: number }>();
  const used = row?.minutes_used ?? 0;
  if (used + minutes > VOICE_MONTHLY_LIMIT_MIN + 1e-9) {
    // 超额：403 + upgrade 位无意义（已是 Pro）——固定降级语义，前端收到即切手动录入
    return err(403, "QUOTA_EXCEEDED");
  }
  await env.DB.prepare(
    `INSERT INTO voice_usage (user_id, period, minutes_used) VALUES (?, ?, ?)
     ON CONFLICT(user_id, period) DO UPDATE SET minutes_used = minutes_used + excluded.minutes_used`,
  )
    .bind(g.user.id, period, minutes)
    .run();
  return json(200, { ok: true });
}
