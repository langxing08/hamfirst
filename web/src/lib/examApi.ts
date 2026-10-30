/**
 * 考试引擎 API 客户端（R8.10）· 端点照 ham-api-v1.md（R8.1，/root/projects/hamfirst/ham-api-v1.md）
 *   POST /api/exams                     → 组卷（未登录=10 题体验卷；401 TRIAL_USED=登录墙）
 *   POST /api/exams/:id/answers         → 逐题作答（trial/practice 即时判定+条文出处；exam 只回 accepted）
 *   POST /api/exams/:id/finish          → 交卷（体验卷附 trial 对照块）
 *   GET  /api/exams/:id/review          → 复盘（登录墙 401 LOGIN_REQUIRED + action）
 *   GET  /api/readiness                 → 就绪度（<3 场 locked / ≥3 场 ok）
 *   GET  /api/questions/:id/explanation → 深度解析（free 30 条/月；501=未写不计数）
 * 错误信封 {error:{code,message,action?}}；action={kind:"login"|"upgrade",url} 照渲染引导。
 * 额度静默（硬性）：任何响应不含 remaining/count_used，前端同样不得展示计数。
 */

import type { ExamLevel } from '../data/exams'

export type OptionKey = 'A' | 'B' | 'C' | 'D'

export interface ErrAction {
  kind: 'login' | 'upgrade'
  url: string
}

export interface ApiFail {
  status: number
  code: string
  message: string
  action?: ErrAction
}

export class ExamApiError extends Error {
  readonly fail: ApiFail
  constructor(fail: ApiFail) {
    super(`${fail.status} ${fail.code}`)
    this.fail = fail
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    })
  } catch {
    throw new ExamApiError({ status: 0, code: 'NETWORK', message: 'Network error. Try again.' })
  }
  if (res.ok) return (await res.json()) as T
  const body = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; action?: ErrAction } }
    | null
  throw new ExamApiError({
    status: res.status,
    code: body?.error?.code ?? `HTTP_${res.status}`,
    message: body?.error?.message ?? 'Something went wrong. Try again.',
    action: body?.error?.action,
  })
}

/* ---------- 类型（与 ham-api-v1.md §2 逐字段对应） ---------- */

export interface QuestionOut {
  id: string
  q: string
  options: Record<OptionKey, string>
}

export type ExamMode = 'trial' | 'practice' | 'exam'

export interface ExamCreated {
  exam_id: string
  level: ExamLevel
  mode: ExamMode
  total: number
  pass_mark: number
  questions: QuestionOut[]
}

export interface AnswerJudge {
  correct: boolean
  correct_option: OptionKey
  ref: string
}

export interface TrialBlock {
  threshold: number
  passed: boolean
  exam_questions: number
  pass_mark: number
}

export interface FinishResult {
  exam_id: string
  level: ExamLevel
  mode: ExamMode
  score: number
  answered: number
  total: number
  pass_mark: number
  passed: boolean
  per_sub: { sub: string; correct: number; answered: number }[]
  trial?: TrialBlock
}

export interface ReviewQuestion {
  id: string
  q: string
  options: Record<OptionKey, string>
  correct_option: OptionKey
  ref: string
  selected: OptionKey | null
  correct: boolean
}

export interface ReviewResult {
  exam_id: string
  level: ExamLevel
  mode: ExamMode
  status: string
  score: number
  total: number
  questions: ReviewQuestion[]
}

export type Readiness =
  | {
      status: 'locked'
      exams_completed: number
      unlock_at: number
      remaining_exams: number
    }
  | {
      status: 'ok'
      exams_completed: number
      verdict: 'ready' | 'almost' | 'keep_practicing'
      recent_exams: {
        id: string
        level: ExamLevel
        score: number
        total: number
        ratio: number
        passed: boolean
        finished_at: string
      }[]
      avg_score_ratio: number
      pass_ratio_target: number
      recent_pass_count: number
      trend: 'improving' | 'steady' | 'declining'
      subelement_stats: { sub: string; accuracy: number; answered: number }[]
      weak_subelements: { sub: string; accuracy: number }[]
      strong_subelements: string[]
    }

export interface ExplanationResult {
  question_id: string
  explanation: string
}

/* ---------- 端点 ---------- */

/** 组卷。登录 mode 缺省=exam（收卷才判）；practice=逐题即时判定；未登录恒 trial（10 题）。 */
export function createExam(level: ExamLevel, mode?: 'practice' | 'exam') {
  return call<ExamCreated>('/api/exams', {
    method: 'POST',
    body: JSON.stringify({ level, ...(mode ? { mode } : {}) }),
  })
}

export function answerQuestion(examId: string, questionId: string, selected: OptionKey) {
  return call<AnswerJudge | { accepted: true }>(`/api/exams/${examId}/answers`, {
    method: 'POST',
    body: JSON.stringify({ question_id: questionId, selected }),
  })
}

export function finishExam(examId: string) {
  return call<FinishResult>(`/api/exams/${examId}/finish`, { method: 'POST' })
}

export function getReview(examId: string) {
  return call<ReviewResult>(`/api/exams/${examId}/review`)
}

/** 登录专属；未登录 401 LOGIN_REQUIRED（墙在复盘不在做题）。 */
export function getReadiness() {
  return call<Readiness>('/api/readiness')
}

/** 501 NOT_READY=解析未写（不计数）；403 QUOTA_EXCEEDED=free 月配额用尽（action=upgrade）。 */
export function getExplanation(questionId: string) {
  return call<ExplanationResult>(`/api/questions/${questionId}/explanation`)
}
