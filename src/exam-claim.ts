/** 登录时认领游客设备卷（R18.3 · 设计 P0-7 A 案前置）
 *  背景：游客试用卷只挂 device_id（hf_anon，src/exam.ts handleExamStart）；登录后 loadExamForCaller 要求
 *        exam.user_id === 当前用户 → 那张卷返回 null → 复盘接口 404。本模块在 OAuth 回调建会话成功后把卷改挂到用户。
 *  规则（只认领「当前这台设备、尚未归属任何用户」的卷）：
 *    - 命中条件：device_id = 当前 hf_anon 且 user_id IS NULL（表/列真源 migrations/0002_exam_engine.sql）
 *    - 只写 user_id，device_id 保留：游客侧既有规则（按设备判归属）零变化——登出后本设备仍能命中这张卷并落到登录墙（401），
 *      重新登录即恢复；其它设备/其它用户仍按 user_id 判 → 404
 *    - 不碰已有 user_id 的卷；anon_devices.trial_used 不动（游客额度已用的事实不因登录回滚）
 *  调用方负责 best-effort：认领失败不得影响登录（见 src/auth.ts handleCallback）。
 */

import { Env } from "./common";

/** 与 ensureAnonDevice 同一格式口径（src/exam.ts）：64 位十六进制，畸形 cookie 一律不认领 */
const ANON_DEVICE_ID_RE = /^[0-9a-f]{64}$/;

/** 返回被认领的卷数（0 = 该设备无未归属卷 / cookie 畸形） */
export async function claimDeviceExams(env: Env, userId: number, deviceId: string): Promise<number> {
  if (!ANON_DEVICE_ID_RE.test(deviceId)) return 0;
  const res = await env.DB.prepare(
    "UPDATE exams SET user_id = ? WHERE device_id = ? AND user_id IS NULL",
  )
    .bind(userId, deviceId)
    .run();
  return res.meta?.changes ?? 0;
}
