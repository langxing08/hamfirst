/**
 * 考证引擎 API — R8.1
 * 真源：PRD v0.4 §0-2（Tech/Gen 35 题 26 过、Extra 50 题 37 过，47 CFR §97.503）
 *       §0-6/§2.5（未登录 10 题体验；登录 30 条解析/月；Basic 起无限）
 *       R8.1 纪律 #5：一切配额计数（trial/解析 count_used）永不下发前端——响应体零 remaining 字段。
 */

import { Env, err, json, methodNotAllowed, randomToken, currentPeriod, cookieHeader, getCookie, csrfOk } from "./common";
import { SessionUser, ANON_COOKIE } from "./auth";
import { can, getEntitlements } from "./billing/entitlements";

const ANON_TTL_SEC = 365 * 24 * 3600;
const TRIAL_QUESTIONS = 10;      // 未登录体验题数（10=建议默认值，上线前 A/B 可调；PRD §0-6）
const FREE_EXPLANATIONS = 30;    // 登录免费深度解析条数/自然月（PRD §2.5）
const READINESS_MIN_EXAMS = 3;   // <3 次模拟=就绪度上锁（PRD §2.5，不虚标）

export const LEVELS = ["technician", "general", "extra"] as const;
export type Level = (typeof LEVELS)[number];

interface PoolRow {
  level: Level;
  exam_questions: number;
  pass_mark: number;
}

// ---------- 题池元数据 ----------

export async function handlePools(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const rows = await env.DB.prepare(
    `SELECT level, element, version, effective, errata, question_count, exam_questions, pass_mark
       FROM pools ORDER BY element`,
  ).all();
  return json(200, { pools: rows.results });
}

async function getPool(env: Env, level: string): Promise<PoolRow | null> {
  return await env.DB.prepare(
    "SELECT level, exam_questions, pass_mark FROM pools WHERE level = ?",
  )
    .bind(level)
    .first<PoolRow>();
}

// ---------- 未登录设备（静默记账） ----------

async function ensureAnonDevice(request: Request, env: Env): Promise<{ deviceId: string; setCookie?: Record<string, string> }> {
  const existing = getCookie(request, ANON_COOKIE);
  if (existing && /^[0-9a-f]{64}$/.test(existing)) {
    await env.DB.prepare(
      "INSERT INTO anon_devices (device_id) VALUES (?) ON CONFLICT(device_id) DO UPDATE SET last_seen_at = datetime('now')",
    )
      .bind(existing)
      .run();
    return { deviceId: existing };
  }
  const deviceId = randomToken();
  await env.DB.prepare("INSERT INTO anon_devices (device_id) VALUES (?)").bind(deviceId).run();
  return { deviceId, setCookie: cookieHeader(request, ANON_COOKIE, deviceId, ANON_TTL_SEC) };
}

// ---------- 组卷 ----------

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface QRow {
  id: string;
  sub: string;
  group_id: string;
  correct: "A" | "B" | "C" | "D";
  ref: string | null;
  question: string;
  opt_a: string;
  opt_b: string;
  opt_c: string;
  opt_d: string;
  explanation: string | null;
}

/** 官方组卷口径：35/35/50 组各抽 1 题（NCVEC syllabus，组数=考题数）；卷内按组序排列。
 *  体验卷：全组洗牌取前 10 组各 1 题（跨子元素铺开，不偏科）。 */
async function drawPaper(env: Env, level: Level, count: number): Promise<string[]> {
  const rows = await env.DB.prepare("SELECT id, group_id FROM questions WHERE level = ?").bind(level).all<{ id: string; group_id: string }>();
  const byGroup = new Map<string, string[]>();
  for (const r of rows.results) {
    const list = byGroup.get(r.group_id) ?? [];
    list.push(r.id);
    byGroup.set(r.group_id, list);
  }
  const pickedGroups =
    count >= byGroup.size ? [...byGroup.keys()].sort() : shuffle([...byGroup.keys()]).slice(0, count);
  return pickedGroups.map((g) => {
    const ids = byGroup.get(g)!;
    return ids[Math.floor(Math.random() * ids.length)];
  });
}

// ---------- POST /api/exams ----------

export async function handleExamStart(request: Request, env: Env, user: SessionUser | null): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  let body: { level?: unknown; mode?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const level = body.level;
  if (typeof level !== "string" || !(LEVELS as readonly string[]).includes(level)) {
    return err(400, "VALIDATION_FAILED");
  }
  const pool = await getPool(env, level);
  if (!pool) return err(404, "NOT_FOUND");

  if (user) {
    // 登录：完整组卷（PRD §0-6 L1：全池+组卷+答案与出处免费）；mode=exam 不逐题亮答案，practice 逐题即时判定
    const mode = body.mode === "practice" ? "practice" : "exam";
    const ids = await drawPaper(env, level as Level, pool.exam_questions);
    const examId = randomToken().slice(0, 16);
    await env.DB.prepare(
      `INSERT INTO exams (id, user_id, level, mode, question_ids, total) VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(examId, user.id, level, mode, JSON.stringify(ids), ids.length)
      .run();
    return json(201, { exam_id: examId, level, mode, total: ids.length, pass_mark: pool.pass_mark, questions: await fetchQuestions(env, ids) });
  }

  // 未登录：10 题体验，每设备一次；已用=登录墙（CTA 引导登录，额度计数不下发）
  const { deviceId, setCookie } = await ensureAnonDevice(request, env);
  const used = await env.DB.prepare("SELECT trial_used FROM anon_devices WHERE device_id = ?")
    .bind(deviceId)
    .first<{ trial_used: number }>();
  if (used && used.trial_used >= 1) {
    return err(401, "TRIAL_USED", { cta: { kind: "login", url: "/api/auth/google/start" }, ...(setCookie ? { headers: setCookie } : {}) });
  }
  await env.DB.prepare("UPDATE anon_devices SET trial_used = 1, last_seen_at = datetime('now') WHERE device_id = ?")
    .bind(deviceId)
    .run();
  const ids = await drawPaper(env, level as Level, TRIAL_QUESTIONS);
  const examId = randomToken().slice(0, 16);
  await env.DB.prepare(
    `INSERT INTO exams (id, device_id, level, mode, question_ids, total) VALUES (?, ?, ?, 'trial', ?, ?)`,
  )
    .bind(examId, deviceId, level, JSON.stringify(ids), ids.length)
    .run();
  return json(
    201,
    { exam_id: examId, level, mode: "trial", total: ids.length, pass_mark: pool.pass_mark, questions: await fetchQuestions(env, ids) },
    setCookie,
  );
}

async function fetchQuestions(env: Env, ids: string[]): Promise<unknown[]> {
  if (ids.length === 0) return [];
  const ph = ids.map(() => "?").join(",");
  const rows = await env.DB.prepare(
    `SELECT id, question, opt_a, opt_b, opt_c, opt_d FROM questions WHERE id IN (${ph})`,
  )
    .bind(...ids)
    .all<{ id: string; question: string; opt_a: string; opt_b: string; opt_c: string; opt_d: string }>();
  const map = new Map(rows.results.map((r) => [r.id, r]));
  return ids.map((id) => {
    const r = map.get(id)!;
    return {
      id: r.id,
      q: r.question,
      options: { A: r.opt_a, B: r.opt_b, C: r.opt_c, D: r.opt_d },
    };
  });
}

// ---------- 卷归属校验 ----------

interface ExamRow {
  id: string;
  user_id: number | null;
  device_id: string | null;
  level: Level;
  mode: "trial" | "practice" | "exam";
  question_ids: string;
  status: string;
  score: number | null;
  total: number;
  started_at: string;
  finished_at: string | null;
}

async function loadExamForCaller(
  request: Request,
  env: Env,
  examId: string,
  user: SessionUser | null,
): Promise<ExamRow | null> {
  const exam = await env.DB.prepare("SELECT * FROM exams WHERE id = ?").bind(examId).first<ExamRow>();
  if (!exam) return null;
  if (user) {
    if (exam.user_id !== user.id) return null;
    return exam;
  }
  const device = getCookie(request, ANON_COOKIE);
  if (exam.device_id && device && exam.device_id === device) return exam;
  return null;
}

// ---------- POST /api/exams/:id/answers ----------

export async function handleAnswer(
  request: Request,
  env: Env,
  user: SessionUser | null,
  examId: string,
): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  const exam = await loadExamForCaller(request, env, examId, user);
  if (!exam) return err(404, "NOT_FOUND");
  if (exam.status !== "active") return err(404, "NOT_FOUND");
  let body: { question_id?: unknown; selected?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return err(400, "VALIDATION_FAILED");
  }
  const { question_id, selected } = body;
  if (typeof question_id !== "string" || typeof selected !== "string" || !["A", "B", "C", "D"].includes(selected)) {
    return err(400, "VALIDATION_FAILED");
  }
  const q = await env.DB.prepare("SELECT id, correct, ref FROM questions WHERE id = ? AND level = ?")
    .bind(question_id, exam.level)
    .first<{ id: string; correct: "A" | "B" | "C" | "D"; ref: string | null }>();
  if (!q || !JSON.parse(exam.question_ids).includes(question_id)) return err(404, "NOT_FOUND");
  const isCorrect = q.correct === selected ? 1 : 0;
  await env.DB.prepare(
    `INSERT INTO exam_answers (exam_id, question_id, selected, is_correct) VALUES (?, ?, ?, ?)
     ON CONFLICT(exam_id, question_id) DO UPDATE SET selected = excluded.selected, is_correct = excluded.is_correct, answered_at = datetime('now')`,
  )
    .bind(examId, question_id, selected, isCorrect)
    .run();
  // trial/practice=即时判定（含正确答案+条文出处；答案登录前在体验卷内也免费给出——PRD §0-6①）
  if (exam.mode === "exam") return json(200, { accepted: true });
  return json(200, { correct: isCorrect === 1, correct_option: q.correct, ref: q.ref });
}

// ---------- POST /api/exams/:id/finish ----------

export async function handleFinish(
  request: Request,
  env: Env,
  user: SessionUser | null,
  examId: string,
): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!csrfOk(request)) return err(403, "CSRF_REJECTED");
  const exam = await loadExamForCaller(request, env, examId, user);
  if (!exam) return err(404, "NOT_FOUND");
  const pool = await getPool(env, exam.level);
  if (!pool) return err(500, "INTERNAL");

  const agg = await env.DB.prepare(
    `SELECT COALESCE(SUM(is_correct), 0) AS score, COUNT(*) AS answered
       FROM exam_answers WHERE exam_id = ?`,
  )
    .bind(examId)
    .first<{ score: number; answered: number }>();
  const score = agg?.score ?? 0;
  const answered = agg?.answered ?? 0;
  const total = exam.total;

  const perSub = await env.DB.prepare(
    `SELECT q.sub AS sub, SUM(a.is_correct) AS correct, COUNT(*) AS answered
       FROM exam_answers a JOIN questions q ON q.id = a.question_id
      WHERE a.exam_id = ? GROUP BY q.sub ORDER BY q.sub`,
  )
    .bind(examId)
    .all<{ sub: string; correct: number; answered: number }>();

  await env.DB.prepare("UPDATE exams SET status = 'finished', score = ?, finished_at = datetime('now') WHERE id = ?")
    .bind(score, examId)
    .run();

  // 体验卷「差多少过线」对照：真实卷面 pass_mark/exam_questions 为准，体验卷阈值=同比例折算到 10 题向上取整
  let trial: { threshold: number; passed: boolean; exam_questions: number; pass_mark: number } | undefined;
  if (exam.mode === "trial") {
    const threshold = Math.ceil((pool.pass_mark / pool.exam_questions) * total);
    trial = { threshold, passed: score >= threshold, exam_questions: pool.exam_questions, pass_mark: pool.pass_mark };
  }
  return json(200, {
    exam_id: examId,
    level: exam.level,
    mode: exam.mode,
    score,
    answered,
    total,
    pass_mark: pool.pass_mark,
    passed: exam.mode === "trial" ? trial!.passed : score >= pool.pass_mark,
    per_sub: perSub.results.map((r) => ({ sub: r.sub, correct: r.correct, answered: r.answered })),
    ...(trial ? { trial } : {}),
  });
}

// ---------- GET /api/exams/:id/review ----------

export async function handleReview(
  request: Request,
  env: Env,
  user: SessionUser | null,
  examId: string,
): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const exam = await loadExamForCaller(request, env, examId, user);
  if (!exam) return err(404, "NOT_FOUND");
  // 逐题复盘（正确答案+条文出处）=登录后免费；体验卷复盘=登录墙（PRD §0-6：未登录只到即时判定+对照）
  if (!user) {
    return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  }
  const ids = JSON.parse(exam.question_ids) as string[];
  const ph = ids.map(() => "?").join(",");
  const qs = await env.DB.prepare(
    `SELECT id, question, opt_a, opt_b, opt_c, opt_d, correct, ref FROM questions WHERE id IN (${ph})`,
  )
    .bind(...ids)
    .all<QRow>();
  const ans = await env.DB.prepare("SELECT question_id, selected, is_correct FROM exam_answers WHERE exam_id = ?")
    .bind(examId)
    .all<{ question_id: string; selected: string; is_correct: number }>();
  const ansMap = new Map(ans.results.map((a) => [a.question_id, a]));
  const qMap = new Map(qs.results.map((q) => [q.id, q]));
  return json(200, {
    exam_id: examId,
    level: exam.level,
    mode: exam.mode,
    status: exam.status,
    score: exam.score,
    total: exam.total,
    questions: ids.map((id) => {
      const q = qMap.get(id)!;
      const a = ansMap.get(id);
      return {
        id,
        q: q.question,
        options: { A: q.opt_a, B: q.opt_b, C: q.opt_c, D: q.opt_d },
        correct_option: q.correct,
        ref: q.ref,
        selected: a?.selected ?? null,
        correct: a ? a.is_correct === 1 : null,
      };
    }),
  });
}

// ---------- GET /api/questions/:id/explanation ----------

export async function handleExplanation(
  request: Request,
  env: Env,
  user: SessionUser | null,
  questionId: string,
): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  if (!user) {
    return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  }
  const q = await env.DB.prepare("SELECT id, explanation FROM questions WHERE id = ?")
    .bind(questionId)
    .first<{ id: string; explanation: string | null }>();
  if (!q) return err(404, "NOT_FOUND");
  if (q.explanation === null) {
    // 深度解析=本站自写内容，未写不计数不扣配额
    return err(501, "NOT_READY");
  }
  // R8.5：付费判定集中走 entitlements（subscriptions 为事实源，users.plan 仅展示缓存）
  const ent = await getEntitlements(env, user.id);
  if (can(ent, "explanations_unlimited").allowed) {
    return json(200, { question_id: q.id, explanation: q.explanation });
  }
  const period = currentPeriod();
  await env.DB.prepare(
    `INSERT INTO explanation_usage (user_id, period, count_used) VALUES (?, ?, 1)
     ON CONFLICT(user_id, period) DO UPDATE SET count_used = count_used + 1`,
  )
    .bind(user.id, period)
    .run();
  const usage = await env.DB.prepare(
    "SELECT count_used FROM explanation_usage WHERE user_id = ? AND period = ?",
  )
    .bind(user.id, period)
    .first<{ count_used: number }>();
  if (usage && usage.count_used > FREE_EXPLANATIONS) {
    // 第 31 条才拦（前 30 条已放行且已计数）；引导升级 Basic，计数永不下发
    return err(403, "QUOTA_EXCEEDED", { cta: { kind: "upgrade", url: "/#pricing" } });
  }
  return json(200, { question_id: q.id, explanation: q.explanation });
}

// ---------- GET /api/history ----------

export async function handleHistory(request: Request, env: Env, user: SessionUser | null): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  const url = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 100);
  const offset = Math.max(parseInt(url.searchParams.get("offset") ?? "0", 10) || 0, 0);
  const rows = await env.DB.prepare(
    `SELECT id, level, mode, status, score, total, started_at, finished_at
       FROM exams WHERE user_id = ? ORDER BY started_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(user.id, limit, offset)
    .all();
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM exams WHERE user_id = ?")
    .bind(user.id)
    .first<{ n: number }>();
  return json(200, { exams: rows.results, total: totalRow?.n ?? 0, limit, offset });
}

// ---------- GET /api/readiness ----------

export async function handleReadiness(request: Request, env: Env, user: SessionUser | null): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  if (!user) return err(401, "LOGIN_REQUIRED", { cta: { kind: "login", url: "/api/auth/google/start" } });
  const done = await env.DB.prepare(
    `SELECT e.id, e.level, e.score, e.total, e.finished_at, p.pass_mark, p.exam_questions
       FROM exams e JOIN pools p ON p.level = e.level
      WHERE e.user_id = ? AND e.status = 'finished' AND e.mode != 'trial'
      ORDER BY e.finished_at DESC LIMIT 5`,
  )
    .bind(user.id)
    .all<{ id: string; level: string; score: number; total: number; finished_at: string; pass_mark: number; exam_questions: number }>();
  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM exams WHERE user_id = ? AND status = 'finished' AND mode != 'trial'`,
  )
    .bind(user.id)
    .first<{ n: number }>();
  const completed = countRow?.n ?? 0;
  if (completed < READINESS_MIN_EXAMS) {
    // PRD §2.5：<3 次模拟不虚标——「再练 N 次解锁就绪评估」（这是产品功能口径，非配额静默范围）
    return json(200, { status: "locked", exams_completed: completed, unlock_at: READINESS_MIN_EXAMS, remaining_exams: READINESS_MIN_EXAMS - completed });
  }
  const recent = done.results.slice().reverse(); // 时间升序
  const ratios = recent.map((e) => e.score / e.total);
  const passRatios = recent.map((e) => e.pass_mark / e.exam_questions);
  const passed = recent.map((e, i) => ratios[i] >= passRatios[i]);
  const recentPassed = passed.slice(-5).filter(Boolean).length;
  const avgRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const trend =
    ratios.length >= 2 && ratios[ratios.length - 1] > ratios[0] ? "improving" : ratios.length >= 2 && ratios[ratios.length - 1] < ratios[0] ? "declining" : "steady";

  const perSub = await env.DB.prepare(
    `SELECT q.sub AS sub, SUM(a.is_correct) AS correct, COUNT(*) AS answered
       FROM exam_answers a
       JOIN questions q ON q.id = a.question_id
       JOIN exams e ON e.id = a.exam_id
      WHERE e.user_id = ? AND e.status = 'finished' AND e.mode != 'trial'
      GROUP BY q.sub ORDER BY q.sub`,
  )
    .bind(user.id)
    .all<{ sub: string; correct: number; answered: number }>();
  const subStats = perSub.results.map((r) => ({ sub: r.sub, accuracy: r.correct / r.answered, answered: r.answered }));
  const weakSubs = subStats.filter((s) => s.answered >= 3 && s.accuracy < 0.75).sort((a, b) => a.accuracy - b.accuracy);
  const strongSubs = subStats.filter((s) => s.answered >= 3 && s.accuracy >= 0.9).map((s) => s.sub);

  const verdict =
    recentPassed >= 4 || (ratios.length >= 3 && recentPassed === ratios.length)
      ? "ready"
      : recentPassed >= 2
        ? "almost"
        : "keep_practicing";

  return json(200, {
    status: "ok",
    exams_completed: completed,
    verdict,
    recent_exams: recent.map((e, i) => ({
      id: e.id,
      level: e.level,
      score: e.score,
      total: e.total,
      ratio: ratios[i],
      passed: passed[i],
      finished_at: e.finished_at,
    })),
    avg_score_ratio: avgRatio,
    pass_ratio_target: Math.max(...passRatios),
    recent_pass_count: recentPassed,
    trend,
    subelement_stats: subStats,
    weak_subelements: weakSubs.map((s) => ({ sub: s.sub, accuracy: s.accuracy })),
    strong_subelements: strongSubs,
  });
}
