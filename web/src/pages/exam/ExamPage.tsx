import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { Button } from '../../components/ui/Button'
import { NotifyMe } from '../../components/ui/NotifyMe'
import {
  EXAM_LEVELS,
  LEVEL_DEFS,
  chapterOf,
  findChapter,
  isExamLevel,
  structureLine,
  type ExamLevel,
} from '../../data/exams'
import { useSEO } from '../../seo'
import { examSeoOverrides } from '../../lib/examSeo'
import { fetchSessionState, SIGNIN_URL, type SessionState } from '../../lib/session'
import {
  answerQuestion,
  createExam,
  finishExam,
  getExplanation,
  type AnswerJudge,
  type FinishResult,
  type OptionKey,
  type QuestionOut,
} from '../../lib/examApi'
import { ReadinessPanel } from './ReadinessPanel'
import { STUDY_GUIDE_BY_CHAPTER } from '../../content/study'

/**
 * 三级考试页（R8.10，冻结设计 practice-exam-v2 + ge 数据差异表）。
 * 三状态同页切换：未开始（模式双卡+十章索引）→ 做题中 → 结果（就绪度仪表+对照块+弱章槽）。
 * 做题态不新开 URL（?mode= 参数不做，防 SEO 碎片——跳转注释 v1）。
 * 登录墙仅此簇：交互后落墙（TRIAL_USED 401 → 墙卡），非 URL 墙。
 * R17.4：游客点章节卡=开 10 题整卷试用（不按章过滤、不弹墙，卷顶一句提示）；登录=按章练习。
 * 额度静默：页面零剩余计数、零免费承诺（v2 §1.1）。
 */

type Phase = 'start' | 'quiz' | 'results'

interface AnswerState {
  selected: OptionKey
  correct?: boolean
  correctOption?: OptionKey
  ref?: string
}

interface ExamSession {
  id: string
  mode: 'trial' | 'practice' | 'exam'
  passMark: number
  questions: QuestionOut[]
  /** 进入时点击的章节卡（整卷=未点击=null）。游客试用卷不按章过滤，仅用于卷顶提示 */
  chapter: string | null
}

export function ExamPage() {
  const { level: levelParam } = useParams()
  const level: ExamLevel = isExamLevel(levelParam) ? levelParam : 'technician'
  const def = LEVEL_DEFS[level]
  // ?chapter=Tn 直达（study 文章页回链）：仅定位高亮，不自动开卷（防误耗试用）
  const [searchParams] = useSearchParams()
  const chapterParam = searchParams.get('chapter')
  const focusChapter =
    chapterParam && def.chapters.some((c) => c.code === chapterParam) ? chapterParam : null
  useSEO('/practice-exam/:level/', examSeoOverrides(level))

  // R17.3：构建期预渲染（无 window）按游客态出首屏——H1/章节卡/说明文案进静态 HTML；
  // 浏览器运行时仍从 loading 起，挂载后 /api/auth/session 回填真实登录态（行为不变）。
  const [session, setSession] = useState<SessionState>({
    kind: typeof window === 'undefined' ? 'guest' : 'loading',
  })
  const [phase, setPhase] = useState<Phase>('start')
  const [wall, setWall] = useState(false)
  const [exam, setExam] = useState<ExamSession | null>(null)
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({})
  const [idx, setIdx] = useState(0)
  const [finished, setFinished] = useState<FinishResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [shared, setShared] = useState(false)

  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSession(s))
    return () => {
      alive = false
    }
  }, [])

  // exam 模式计时（读数展示，不做交卷强制）
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef(0)
  useEffect(() => {
    if (phase !== 'quiz') return
    const t = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt.current) / 1000))
    }, 1000)
    return () => window.clearInterval(t)
  }, [phase])

  function resetToStart() {
    setExam(null)
    setAnswers({})
    setIdx(0)
    setFinished(null)
    setError(null)
    setShared(false)
    setWall(false)
    setPhase('start')
  }

  async function startExam(chapter: string | null) {
    setBusy(true)
    setError(null)
    try {
      const isGuest = session.kind !== 'user'
      const created = await createExam(level, isGuest ? undefined : chapter ? 'practice' : 'exam')
      // R17.4：游客=后端 10 题整卷试用（无章节概念），**不按章过滤**（此前过滤→ 0 题→整页崩溃）；
      //        仅卷顶提示章节练习随免费账号开放。登录用户=按章过滤，行为不变。
      const questions =
        chapter && !isGuest ? created.questions.filter((q) => chapterOf(q.id) === chapter) : created.questions
      if (!questions.length) {
        // 兜底：任何路径不得因空卷白屏——留在开始态给可读错误
        resetToStart()
        setError('No questions were loaded. Please try again.')
        return
      }
      setExam({
        id: created.exam_id,
        mode: created.mode,
        passMark: created.pass_mark,
        questions,
        chapter,
      })
      setAnswers({})
      setIdx(0)
      setFinished(null)
      startedAt.current = Date.now()
      setElapsed(0)
      setPhase('quiz')
    } catch (err) {
      const code = (err as { fail?: { code?: string; message?: string } }).fail?.code
      if (code === 'TRIAL_USED') {
        setWall(true)
      } else {
        setError(
          (err as { fail?: { message?: string } }).fail?.message ??
            'Something went wrong. Try again.',
        )
      }
    } finally {
      setBusy(false)
    }
  }

  async function pick(opt: OptionKey) {
    if (!exam) return
    const q = exam.questions[idx]
    // 兜底：当前位无题（任何异常路径）不读 q.id，避免 undefined 崩溃
    if (!q) return
    if (answers[q.id]) return
    if (exam.mode === 'exam') {
      setAnswers((a) => ({ ...a, [q.id]: { selected: opt } }))
      try {
        await answerQuestion(exam.id, q.id, opt)
      } catch (err) {
        setError(
          (err as { fail?: { message?: string } }).fail?.message ?? 'Answer not saved. Try again.',
        )
      }
      return
    }
    setBusy(true)
    try {
      const judge = (await answerQuestion(exam.id, q.id, opt)) as AnswerJudge
      setAnswers((a) => ({
        ...a,
        [q.id]: {
          selected: opt,
          correct: judge.correct,
          correctOption: judge.correct_option,
          ref: judge.ref,
        },
      }))
    } catch (err) {
      setError(
        (err as { fail?: { message?: string } }).fail?.message ?? 'Answer not saved. Try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function finish() {
    if (!exam) return
    setBusy(true)
    try {
      const res = await finishExam(exam.id)
      setFinished(res)
      setPhase('results')
    } catch (err) {
      setError(
        (err as { fail?: { message?: string } }).fail?.message ?? 'Could not finish. Try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function share() {
    if (!finished) return
    const text = `I scored ${finished.score}/${finished.answered} on the HamFirst ${def.label} practice exam.`
    try {
      if (navigator.share) {
        await navigator.share({ text })
        return
      }
      await navigator.clipboard.writeText(text)
      setShared(true)
      window.setTimeout(() => setShared(false), 2000)
    } catch {
      /* 用户取消 share 不算错误 */
    }
  }

  if (session.kind === 'loading') {
    return (
      <Layout>
        <div className="page--exam">
          <p className="exam-loading">Loading…</p>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="page--exam">
        {phase === 'start' ? (
          <StartScreen
            level={level}
            wall={wall}
            busy={busy}
            error={error}
            focusChapter={focusChapter}
            onStart={startExam}
          />
        ) : null}

        {phase === 'quiz' && exam ? (
          exam.questions[idx] ? (
            <QuizScreen
              level={level}
              exam={exam}
              answers={answers}
              idx={idx}
              busy={busy}
              error={error}
              elapsed={elapsed}
              session={session}
              onPick={pick}
              onIdx={setIdx}
              onFinish={finish}
            />
          ) : (
            // 兜底：做题态下当前位无题 → 可读错误 + 回开始态，任何路径不得白屏
            <div className="exam-error" role="alert">
              <p className="exam-error__msg">Something went wrong while loading the questions.</p>
              <Button variant="signin" onClick={resetToStart}>
                Back to start
              </Button>
            </div>
          )
        ) : null}

        {phase === 'results' && exam && finished ? (
          <ResultsScreen
            level={level}
            exam={exam}
            finished={finished}
            session={session}
            shared={shared}
            onShare={share}
            onRetry={resetToStart}
          />
        ) : null}
      </div>
    </Layout>
  )
}

/* ================= 未开始屏 ================= */

function StartScreen({
  level,
  wall,
  busy,
  error,
  focusChapter,
  onStart,
}: {
  level: ExamLevel
  wall: boolean
  busy: boolean
  error: string | null
  /** /practice-exam/:level/?chapter=Tn 直达定位（study 文章页回链；仅高亮滚动，不自动开卷） */
  focusChapter: string | null
  onStart: (chapter: string | null) => void
}) {
  const def = LEVEL_DEFS[level]
  const wallRef = useRef<HTMLDivElement>(null)
  const googleRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (!focusChapter) return
    document.getElementById('chapters')?.scrollIntoView({ behavior: 'smooth' })
  }, [focusChapter])

  // R18.2 P0-2：试用用完后再点 Start / 章节卡 → 不替换页面，门控卡平滑滚到视口中部 + 焦点落 Google 钮
  // 焦点带 preventScroll：不打断平滑滚动；prefers-reduced-motion 下浏览器自动改即时
  function revealWall() {
    wallRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    googleRef.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!wall) return
    revealWall()
  }, [wall])

  function start(chapter: string | null) {
    if (wall) {
      revealWall()
      return
    }
    onStart(chapter)
  }

  return (
    <>
      <header>
        <p className="exam-eyebrow" style={{ margin: 0 }}>
          PRACTICE EXAM
        </p>
        <h1 className="exam-h1">{def.h1}</h1>
      </header>

      <nav className="exam-tabs" aria-label="License level">
        {EXAM_LEVELS.map((lv) => (
          <Link key={lv} to={`/practice-exam/${lv}/`} className={lv === level ? 'is-current' : ''}>
            {LEVEL_DEFS[lv].label}
          </Link>
        ))}
      </nav>

      {error ? (
        <div className="exam-error" role="alert">
          <p className="exam-error__msg">{error}</p>
          <button type="button" className="btn btn--sm exam-btn-quiet" onClick={() => onStart(null)}>
            Retry
          </button>
        </div>
      ) : null}

      <div className="exam-modes">
        <div className="mode-card">
          <div>
            <p className="mode-card__tag">FULL PRACTICE EXAM</p>
            <h2 className="mode-card__title">{def.cardATitle}</h2>
            <p className="mode-card__desc">{def.cardADesc}</p>
          </div>
          <Button variant="primary" disabled={busy} onClick={() => start(null)}>
            Start
          </Button>
          {/* R18.2 P0-3：开始卡小字（游客试用说明；额度静默纪律下只说「免费 10 题、无需账号」） */}
          <p className="exam-start-note">10 free questions · no account</p>
        </div>
        <div className="mode-card">
          <div>
            <p className="mode-card__tag">PRACTICE BY CHAPTER</p>
            <h2 className="mode-card__title">Drill one chapter at a time</h2>
            <p className="mode-card__desc">
              Instant feedback on every question, with the answer and FCC rule citation included.
            </p>
          </div>
          <Button
            variant="signin"
            onClick={() =>
              document.getElementById('chapters')?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            Browse chapters
          </Button>
        </div>
      </div>

      {/* R18.2 P0-2：门控内联在配置卡与章节网格之间（老板拍板②）；页面结构不替换，docH 不塌。
          三条权益全删（墨策稿 §2.1：定价页 Free 卡零对应行）。 */}
      {wall ? (
        <div
          ref={wallRef}
          className="exam-wall exam-wall--inline"
          role="region"
          aria-labelledby="exam-wall-title"
          tabIndex={-1}
        >
          <div className="exam-wall__copy">
            <span className="exam-wall__tag">TRIAL RUN COMPLETE</span>
            <h2 className="exam-wall__title" id="exam-wall-title">Sign in to keep practicing</h2>
            <p className="exam-wall__body">
              That’s the trial run done. Sign in for the full question pool.
            </p>
          </div>
          <div className="exam-wall__cta">
            <Button
              href={SIGNIN_URL}
              variant="google"
              block
              ref={googleRef}
            />
            <p className="exam-wall__micro">free account · no credit card</p>
          </div>
        </div>
      ) : null}

      <p className="exam-structure">{structureLine(level)}</p>
      {/* R17.2：三级别页 → Technician vs. General 长文入口（moyin-seo-geo-audit-v2 P0-4） */}
      <p className="exam-guide-line">
        Not sure which license level to aim for? Read{' '}
        <Link to="/study/technician-vs-general-license/">Technician vs. General</Link>.
      </p>
      <p className="exam-guide-line">
        While you drill, keep two desk tools close: the{' '}
        <Link to="/morse-code/translator/">morse code translator</Link> for decoding practice
        strings, and the <Link to="/ham-radio/band-plan/">ham radio bands</Link> chart that shows
        what you can operate once you pass.
      </p>

      <div id="chapters" className={wall ? 'is-locked' : ''}>
        <p className="chapters-head">PRACTICE BY CHAPTER — 10 CHAPTERS</p>
        <div className={'chapters-grid' + (wall ? ' is-locked' : '')}>
          {def.chapters.map((c) => (
            <div className="chap-cell" key={c.code}>
              <button
                type="button"
                className={'chap-card' + (c.code === focusChapter ? ' chap-card--focus' : '')}
                onClick={() => start(c.code)}
                aria-disabled={wall || undefined}
              >
                {wall ? <LockIcon className="chap-lock" /> : null}
                <span className="chap-card__top">
                  <span className="chap-card__code">{c.code}</span>
                  <span className="chap-card__count">{c.pool}</span>
                </span>
                <span className="chap-card__name">{c.name}</span>
              </button>
              {STUDY_GUIDE_BY_CHAPTER[c.code] ? (
                <Link className="chap-guide" to={STUDY_GUIDE_BY_CHAPTER[c.code]}>
                  Study guide →
                </Link>
              ) : null}
            </div>
          ))}
        </div>
        <div className={'chapters-rows' + (wall ? ' is-locked' : '')}>
          {def.chapters.map((c) => (
            <div className="chap-row" key={c.code}>
              <button type="button" onClick={() => start(c.code)} aria-disabled={wall || undefined}>
                <span>
                  {c.code} · {c.short}
                </span>
                <span className="qs">
                  {wall ? <LockIcon className="chap-lock" /> : null}
                  {c.examQs} Qs
                </span>
              </button>
              {STUDY_GUIDE_BY_CHAPTER[c.code] ? (
                <Link className="chap-guide" to={STUDY_GUIDE_BY_CHAPTER[c.code]}>
                  Guide →
                </Link>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/* 锁图标（14px，currentColor；与解析锁同一枚 rect+path 形；P0-2 章节锁定态用。P0-7 复盘钮本批不改，老板令另起卡） */
function LockIcon({ className, size = 14 }: { className?: string; size?: number }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

/* ================= 做题中屏 ================= */

function QuizScreen({
  level,
  exam,
  answers,
  idx,
  busy,
  error,
  elapsed,
  session,
  onPick,
  onIdx,
  onFinish,
}: {
  level: ExamLevel
  exam: ExamSession
  answers: Record<string, AnswerState>
  idx: number
  busy: boolean
  error: string | null
  elapsed: number
  session: SessionState
  onPick: (opt: OptionKey) => void
  onIdx: (i: number) => void
  onFinish: () => void
}) {
  const def = LEVEL_DEFS[level]
  const q = exam.questions[idx]
  const a = answers[q.id]
  const judged = Boolean(a?.correctOption)
  const last = idx === exam.questions.length - 1
  const chapter = findChapter(level, chapterOf(q.id))
  const correctOpt = judged ? (a.correctOption as OptionKey) : null
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')

  // R18.2 P0-3：状态条统一结构——左 = 章节 · 名称，右 = mono 计数（试用 TRIAL · n / N；考试 Q n / N · mm:ss）；
  // 下方 3px 进度条 = 已作答 / 总题数（停在第 3 题 = 20%，答完第 3 题 = 30%）
  const total = exam.questions.length
  const answeredCount = exam.questions.filter((x) => answers[x.id]).length
  const countText =
    exam.mode === 'exam'
      ? `Q ${idx + 1} / ${total} · ${mm}:${ss}`
      : exam.mode === 'trial'
        ? `TRIAL · ${idx + 1} / ${total}`
        : `Q ${idx + 1} / ${total}`
  const pct = total ? Math.round((answeredCount / total) * 1000) / 10 : 0

  return (
    <>
      <div className="exam-session">
        <div className="exam-session__left">
          <span className="exam-session__chapter">
            {chapterOf(q.id)} · {(chapter?.name ?? '').toUpperCase()}
          </span>
          <span className="exam-session__sep" aria-hidden="true" />
          <span className="exam-session__count">{countText}</span>
        </div>
      </div>
      <div
        className="exam-progress"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answeredCount}
      >
        <div className="exam-progress__fill" style={{ width: `${pct}%` }} />
      </div>

      {error ? (
        <div className="exam-error" role="alert">
          <p className="exam-error__msg">{error}</p>
        </div>
      ) : null}

      {/* R17.4：游客自章节卡进入=10 题整卷试用（不按章过滤、不弹登录墙），卷顶一句提示 */}
      {exam.mode === 'trial' && exam.chapter ? (
        <p className="exam-trial-note" role="note">
          Chapter practice is included with a free account —{' '}
          <a href={SIGNIN_URL}>sign in</a> any time.
        </p>
      ) : null}

      <section className="qcard" aria-label={`Question ${idx + 1}`}>
        <div className="qcard__meta">
          <span className="qchip">{q.id}</span>
          <span className="qcard__chapter">
            CHAPTER {chapterOf(q.id)} — {(chapter?.name ?? '').toUpperCase()}
          </span>
        </div>
        <h2 className="qcard__text">{q.q}</h2>

        <div className="qopts" role="group" aria-label="Answer choices">
          {(['A', 'B', 'C', 'D'] as OptionKey[]).map((k) => {
            const isCorrect = judged && a.correctOption === k
            const isWrongPick = judged && !a.correct && a.selected === k
            const isSelected = !judged && exam.mode === 'exam' && a?.selected === k
            const cls = isCorrect
              ? 'is-correct'
              : isWrongPick
                ? 'is-wrong'
                : isSelected
                  ? 'is-selected'
                  : ''
            return (
              <button
                key={k}
                type="button"
                className={`qopt ${cls}`.trim()}
                disabled={busy || judged}
                onClick={() => onPick(k)}
              >
                <span>
                  {k}.&nbsp;&nbsp;{q.options[k]}
                </span>
                {isCorrect ? (
                  <span className="qopt__mark qopt__mark--ok" aria-label="Correct">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                ) : null}
                {isWrongPick ? (
                  <span className="qopt__mark qopt__mark--no" aria-label="Your answer">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <path d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        {judged ? (
          <>
            <div className="q-verdict">
              <span className={`q-verdict__word ${a.correct ? 'q-verdict__word--ok' : 'q-verdict__word--no'}`}>
                {a.correct ? 'CORRECT.' : 'NOT QUITE.'}
              </span>
            </div>
            <div className="q-cite">
              <span className="q-cite__answer">
                Answer: {correctOpt} — {correctOpt ? q.options[correctOpt] : null}
              </span>
              <span className="q-cite__ref">
                {(a.ref ?? '').trim()
                  ? `Per FCC rules (47 CFR §${a.ref})`
                  : 'Per FCC rules (47 CFR Part 97)'}
              </span>
            </div>
          </>
        ) : null}
      </section>

      {judged ? <ExplanationPanel qid={q.id} session={session} /> : null}

      <div className="exam-nav">
        <Button
          variant="signin"
          disabled={idx === 0}
          onClick={() => onIdx(Math.max(0, idx - 1))}
        >
          Previous question
        </Button>
        {last ? (
          <Button variant="primary" disabled={busy} onClick={onFinish}>
            See my result
          </Button>
        ) : (
          <Button variant="primary" disabled={busy} onClick={() => onIdx(idx + 1)}>
            Next question
          </Button>
        )}
      </div>

      <p className="exam-structure">
        {exam.mode === 'exam'
          ? `${def.questions} questions · ${def.passMark} to pass`
          : `Real FCC exam format: ${def.questions} questions, ${def.passMark} to pass`}
      </p>
    </>
  )
}

/* ================= 解析面板 ================= */

function ExplanationPanel({ qid, session }: { qid: string; session: SessionState }) {
  const [text, setText] = useState<string | null>(null)
  const [quotaMsg, setQuotaMsg] = useState<string | null>(null)
  const isGuest = session.kind !== 'user'

  useEffect(() => {
    if (isGuest) return
    let alive = true
    getExplanation(qid)
      .then((r) => alive && setText(r.explanation))
      .catch((err) => {
        const fail = (err as { fail?: { code?: string; message?: string } }).fail
        if (!alive || !fail) return
        if (fail.code === 'QUOTA_EXCEEDED') setQuotaMsg(fail.message ?? 'Monthly limit reached.')
        // NOT_READY（501，解析未写）不计数不展示——面板隐藏，不留占位残渣
      })
    return () => {
      alive = false
    }
  }, [qid, isGuest])

  if (quotaMsg) {
    return (
      <section className="exp-panel" aria-label="Explanation">
        <p className="exp-panel__tag">EXPLANATION</p>
        <div className="exp-quota">
          <p className="exp-quota__msg">{quotaMsg}</p>
          <Button href="/pricing/" variant="primary" small>
            Upgrade to Basic
          </Button>
        </div>
      </section>
    )
  }

  if (text) {
    return (
      <section className="exp-panel" aria-label="Explanation">
        <p className="exp-panel__tag">EXPLANATION</p>
        <p className="exp-panel__body">{text}</p>
      </section>
    )
  }

  if (isGuest) {
    return (
      <section className="exp-panel" aria-label="Explanation locked">
        <p className="exp-panel__tag">EXPLANATION</p>
        <div className="exp-blur" aria-hidden="true">
          <p>████████████████████████████████████████████████████████</p>
          <p>████████████████████████████████████████████████████████████████</p>
          <p>████████████████████████████████████████████████</p>
        </div>
        <div className="exp-lock">
          <span className="exp-lock__label">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
              <rect x="5" y="11" width="14" height="10" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            Sign in to unlock explanations
          </span>
          <Button href={SIGNIN_URL} variant="google" small />
        </div>
      </section>
    )
  }

  return null
}

/* ================= 结果屏 ================= */

function ResultsScreen({
  level,
  exam,
  finished,
  session,
  shared,
  onShare,
  onRetry,
}: {
  level: ExamLevel
  exam: ExamSession
  finished: FinishResult
  session: SessionState
  shared: boolean
  onShare: () => void
  onRetry: () => void
}) {
  const def = LEVEL_DEFS[level]
  const isGuest = session.kind !== 'user'
  const sessionLabel = exam.mode === 'exam' ? 'Mock exam' : 'Practice session'

  return (
    <>
      <header className="exam-eyebrow-row" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span className="exam-eyebrow">PRACTICE EXAM</span>
        <span aria-hidden="true">•</span>
        <span style={{ fontSize: '0.875rem', color: 'var(--color-muted)' }}>{def.label}</span>
      </header>

      {!isGuest && session.kind === 'user' ? (
        <ReadinessPanel level={level} plan={session.user.plan} />
      ) : null}

      <div className="res-grid">
        <div className="score-card">
          <div>
            <p className="res-tag">ASSESSMENT RESULT</p>
            <p style={{ margin: 0 }}>
              <span className="big-score">
                {finished.score} / {finished.answered}
              </span>
              <span className="score-card__word">CORRECT</span>
            </p>
          </div>
          <p className="score-card__session">{sessionLabel}</p>
        </div>

        <div className="compare-card">
          <div>
            <p className="res-tag">THE FULL EXAM</p>
            <div className="cmp-row">
              <span className="cmp-row__label">{def.questions} QUESTIONS</span>
              <span className="cmp-row__note">FCC POOL {def.poolRange}</span>
            </div>
            <div className="cmp-row">
              <span className="cmp-row__label">{def.passMark} TO PASS</span>
              <span className="cmp-row__note">MINIMUM THRESHOLD</span>
            </div>
            <div className="cmp-row">
              <span className="cmp-row__label">{def.percentNeeded} NEEDED</span>
              <span className="cmp-row__note">STANDARD BENCHMARK</span>
            </div>
          </div>
          <p className="compare-card__foot">Passing line per FCC rules (47 CFR §97.503).</p>
        </div>
      </div>

      <div id="weak-chapters" />
      <WeakChaptersSlot level={level} finished={finished} isGuest={isGuest} />

      <div className="res-actions">
        <a className="btn exam-btn-quiet" href={`/practice-exam/${level}/review/?exam_id=${exam.id}`}>
          Review wrong answers
        </a>
        <button type="button" className="btn exam-btn-quiet" onClick={onShare}>
          Share result
        </button>
        {shared ? <span className="copied-note">Copied ✓</span> : null}
        <button type="button" className="btn exam-btn-quiet" onClick={onRetry}>
          Back to start
        </button>
      </div>

      {/* R17.6：游客结果页邮箱收集（PRD §2.4 source=exam_result）——一句文案+原位反馈，不弹窗；
          登录用户已有邮箱，不出此条 */}
      {isGuest ? (
        <section className="exam-notify" aria-label="Get notified">
          <NotifyMe
            source="exam_result"
            label="Notify me"
            lead="Leave your email and we'll tell you when the 14-day plan launches."
          />
        </section>
      ) : null}
    </>
  )
}

/* 弱章槽：游客=登录引导（冻结文案）；登录=本场逐章热力（finish.per_sub） */
function WeakChaptersSlot({
  level,
  finished,
  isGuest,
}: {
  level: ExamLevel
  finished: FinishResult
  isGuest: boolean
}) {
  const def = LEVEL_DEFS[level]
  const rows = finished.per_sub
    .map((s) => {
      const ch = findChapter(level, s.sub)
      return {
        sub: s.sub,
        name: ch?.name ?? '',
        accuracy: s.answered ? s.correct / s.answered : 0,
        answered: s.answered,
      }
    })
    .filter((r) => r.answered > 0)
    .sort((a, b) => a.accuracy - b.accuracy)

  if (isGuest) {
    return (
      <section className="weak-slot" aria-label="Weak chapters">
        <div className="weak-slot__head">
          <span className="res-tag" style={{ margin: 0 }}>
            WEAK CHAPTERS
          </span>
        </div>
        <p className="weak-slot__body">
          Sign in to see which of the 10 chapters need work before exam day.
        </p>
        <div className="weak-slot__cta">
          <Button href={SIGNIN_URL} variant="google" />
        </div>
      </section>
    )
  }

  return (
    <section className="weak-slot" aria-label="Chapter breakdown">
      <div className="weak-slot__head">
        <span className="res-tag" style={{ margin: 0 }}>
          CHAPTER BREAKDOWN
        </span>
        <span className="exam-structure">This session · {def.chapters.length} chapters</span>
      </div>
      {rows.length ? (
        <div className="heat-rows">
          {rows.map((r) => {
            const pct = Math.round(r.accuracy * 100)
            const cls = r.accuracy < 0.75 ? 'weak' : r.accuracy >= 0.9 ? 'strong' : 'mid'
            return (
              <div className="heat-row" key={r.sub}>
                <span className="heat-row__code">{r.sub}</span>
                <span className="heat-row__name">{r.name}</span>
                <span className="heat-row__track" aria-hidden="true">
                  <span className={`heat-row__fill heat-row__fill--${cls}`} style={{ width: `${pct}%` }} />
                </span>
                <span className="heat-row__pct">{pct}%</span>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="weak-slot__body">No chapters answered in this session.</p>
      )}
    </section>
  )
}

