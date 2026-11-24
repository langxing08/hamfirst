import { LEVEL_DEFS, type ExamLevel } from '../data/exams'
import type { SeoOverrides } from '../seo'

/**
 * 考试模拟器动态路由的 SEO 覆盖项 —— 唯一出处（R17.3）。
 * 页面 useSEO 与构建期预渲染（scripts/prerender.mjs）都从这里取，两态 title/description 不会分叉。
 * check-seo.mjs 对组合出的 title 做 ≤60/唯一性校验，改文案须同步那边。
 */
export function examSeoOverrides(level: ExamLevel): SeoOverrides {
  const def = LEVEL_DEFS[level]
  return {
    path: `/practice-exam/${level}/`,
    title: `${def.h1} — Real FCC Questions | HamFirst`,
    description: `Take a full ${def.label.toLowerCase()} license practice exam built from the current NCVEC question pool — timed, instantly scored, with review of every question.`,
  }
}

export function examReviewSeoOverrides(level: ExamLevel): SeoOverrides {
  const def = LEVEL_DEFS[level]
  return {
    path: `/practice-exam/${level}/review/`,
    title: `${def.label} Exam Review | HamFirst`,
  }
}
