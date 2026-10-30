/**
 * 考试模拟器三级页数据层（R8.10）
 * 数字口径全部来自冻结设计件（practice-exam-v2 + ge-design-package-v1 §2.2）：
 * - 结构行/及格线：47 CFR §97.503（Tech/Gen 35-26 / Extra 50-37，均 74%）
 * - 桌面章卡=池正文有效题唯一计数（撤用题已剔除）；手机行=每章考题数（大纲 N Qs，
 *   求和=整卷题数，设计件已交叉验证）
 */

export type ExamLevel = 'technician' | 'general' | 'extra'

export interface ChapterDef {
  /** 章码 T1/G1/E1…（题号前两位=章码） */
  code: string
  /** 桌面卡全名（设计件逐字） */
  name: string
  /** 手机行短名（设计件逐字） */
  short: string
  /** 池正文有效题数（桌面卡右上 mono 读数） */
  pool: number
  /** 每章考题数（手机行 N Qs） */
  examQs: number
}

export interface LevelDef {
  id: ExamLevel
  /** tab/页脚短名 */
  label: string
  /** H1 全名（Extra 用 FCC 官方全称 Amateur Extra） */
  h1: string
  questions: number
  passMark: number
  /** 结果屏对照块口径（26/35 与 37/50 均 74%） */
  percentNeeded: string
  /** 结果屏对照块右侧读数（FCC POOL T1–T0 等） */
  poolRange: string
  /** 模式卡 A 标题 */
  cardATitle: string
  /** 模式卡 A 说明句（…against the {N}-question passing line.） */
  cardADesc: string
  chapters: ChapterDef[]
}

const TECH_CHAPTERS: ChapterDef[] = [
  { code: 'T1', name: "Commission's Rules", short: 'Commission Rules', pool: 68, examQs: 6 },
  { code: 'T2', name: 'Operating Procedures', short: 'Operating Procedures', pool: 37, examQs: 3 },
  { code: 'T3', name: 'Radio Wave Propagation', short: 'Radio Wave Characteristics', pool: 35, examQs: 3 },
  { code: 'T4', name: 'Amateur Radio Practices', short: 'Amateur Radio Practices', pool: 23, examQs: 2 },
  { code: 'T5', name: 'Electrical Principles', short: 'Electrical Principles', pool: 50, examQs: 4 },
  { code: 'T6', name: 'Electronic & Electrical Components', short: 'Electrical Components', pool: 46, examQs: 4 },
  { code: 'T7', name: 'Practical Circuits', short: 'Station Equipment', pool: 44, examQs: 4 },
  { code: 'T8', name: 'Signals and Emissions', short: 'Modulation Modes', pool: 47, examQs: 4 },
  { code: 'T9', name: 'Antennas and Feed Lines', short: 'Antennas & Feed Lines', pool: 23, examQs: 2 },
  { code: 'T0', name: 'Safety', short: 'Electrical & RF Safety', pool: 36, examQs: 3 },
]

const GENERAL_CHAPTERS: ChapterDef[] = [
  { code: 'G1', name: "Commission's Rules", short: 'Commission Rules', pool: 52, examQs: 5 },
  { code: 'G2', name: 'Operating Procedures', short: 'Operating Procedures', pool: 60, examQs: 5 },
  { code: 'G3', name: 'Radio Wave Propagation', short: 'Radio Wave Propagation', pool: 37, examQs: 3 },
  { code: 'G4', name: 'Amateur Radio Practices', short: 'Amateur Practices', pool: 60, examQs: 5 },
  { code: 'G5', name: 'Electrical Principles', short: 'Electrical Principles', pool: 40, examQs: 3 },
  { code: 'G6', name: 'Circuit Components', short: 'Circuit Components', pool: 23, examQs: 2 },
  { code: 'G7', name: 'Practical Circuits', short: 'Practical Circuits', pool: 38, examQs: 3 },
  { code: 'G8', name: 'Signals and Emissions', short: 'Signals & Emissions', pool: 42, examQs: 3 },
  { code: 'G9', name: 'Antennas and Feed Lines', short: 'Antennas & Feed Lines', pool: 46, examQs: 4 },
  { code: 'G0', name: 'Electrical and RF Safety', short: 'Electrical & RF Safety', pool: 25, examQs: 2 },
]

const EXTRA_CHAPTERS: ChapterDef[] = [
  { code: 'E1', name: 'Commission Rules', short: 'Commission Rules', pool: 68, examQs: 6 },
  { code: 'E2', name: 'Operating Procedures', short: 'Operating Procedures', pool: 60, examQs: 5 },
  { code: 'E3', name: 'Radio Wave Propagation', short: 'Radio Wave Propagation', pool: 39, examQs: 3 },
  { code: 'E4', name: 'Amateur Practices', short: 'Amateur Practices', pool: 63, examQs: 5 },
  { code: 'E5', name: 'Electrical Principles', short: 'Electrical Principles', pool: 49, examQs: 4 },
  { code: 'E6', name: 'Circuit Components', short: 'Circuit Components', pool: 68, examQs: 6 },
  { code: 'E7', name: 'Practical Circuits', short: 'Practical Circuits', pool: 99, examQs: 8 },
  { code: 'E8', name: 'Signals and Emissions', short: 'Signals & Emissions', pool: 48, examQs: 4 },
  { code: 'E9', name: 'Antennas and Transmission Lines', short: 'Antennas & Feed Lines', pool: 93, examQs: 8 },
  { code: 'E0', name: 'Safety', short: 'Safety', pool: 12, examQs: 1 },
]

export const LEVEL_DEFS: Record<ExamLevel, LevelDef> = {
  technician: {
    id: 'technician',
    label: 'Technician',
    h1: 'Technician Practice Exam',
    questions: 35,
    passMark: 26,
    percentNeeded: '74%',
    poolRange: 'T1–T0',
    cardATitle: '35-question timed exam',
    cardADesc:
      'Sit the full exam end to end, then see your score against the 26-question passing line.',
    chapters: TECH_CHAPTERS,
  },
  general: {
    id: 'general',
    label: 'General',
    h1: 'General Practice Exam',
    questions: 35,
    passMark: 26,
    percentNeeded: '74%',
    poolRange: 'G1–G0',
    cardATitle: '35-question timed exam',
    cardADesc:
      'Sit the full exam end to end, then see your score against the 26-question passing line.',
    chapters: GENERAL_CHAPTERS,
  },
  extra: {
    id: 'extra',
    label: 'Extra',
    h1: 'Amateur Extra Practice Exam',
    questions: 50,
    passMark: 37,
    percentNeeded: '74%',
    poolRange: 'E1–E0',
    cardATitle: '50-question timed exam',
    cardADesc:
      'Sit the full exam end to end, then see your score against the 37-question passing line.',
    chapters: EXTRA_CHAPTERS,
  },
}

export const EXAM_LEVELS: ExamLevel[] = ['technician', 'general', 'extra']

export function isExamLevel(v: string | undefined): v is ExamLevel {
  return v === 'technician' || v === 'general' || v === 'extra'
}

/** 题号 → 章码（T1B06 → T1） */
export function chapterOf(questionId: string): string {
  return questionId.slice(0, 2)
}

/** 章码 → 定义（未知章码回退 null） */
export function findChapter(level: ExamLevel, code: string): ChapterDef | null {
  return LEVEL_DEFS[level].chapters.find((c) => c.code === code) ?? null
}

/** 模式卡下结构行（v2 §1.2 唯一保留的数字承诺，逐字） */
export function structureLine(level: ExamLevel): string {
  const d = LEVEL_DEFS[level]
  return `Real FCC exam format: ${d.questions} questions, ${d.passMark} to pass`
}
