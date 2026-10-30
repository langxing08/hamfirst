import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { Button } from '../../components/ui/Button'
import { LEVEL_DEFS, chapterOf, findChapter, isExamLevel, type ExamLevel } from '../../data/exams'
import { useSEO } from '../../seo'
import { SIGNIN_URL } from '../../lib/session'
import { getReview, type ReviewResult } from '../../lib/examApi'

/**
 * 复盘页（R8.10）：/practice-exam/:level/review/?exam_id=…
 * 登录专属（后端 401 LOGIN_REQUIRED → 登录墙）；逐题回放对错+条文出处。
 * 未带 exam_id 的直达访问：不算内容墙（页面能索引），但无内容可放，引导回考试页。
 */

/** 条文出处行：题库 ref 多为空串（1237/1431），空则落到 Part 97 总引 */
function refLine(ref: string | null | undefined): string {
  const r = (ref ?? '').trim()
  return r ? `Per FCC rules (47 CFR §${r})` : 'Per FCC rules (47 CFR Part 97)'
}

export function ExamReviewPage() {
  const { level: levelParam } = useParams()
  const level: ExamLevel = isExamLevel(levelParam) ? levelParam : 'technician'
  const def = LEVEL_DEFS[level]
  const [params] = useSearchParams()
  const examId = params.get('exam_id')
  useSEO('/practice-exam/:level/review/', {
    path: `/practice-exam/${level}/review/`,
    title: `${def.label} Exam Review | HamFirst`,
  })

  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'login' }
    | { kind: 'error'; message: string }
    | { kind: 'ok'; data: ReviewResult }
  >({ kind: 'loading' })

  useEffect(() => {
    if (!examId) {
      setState({ kind: 'error', message: 'No exam selected.' })
      return
    }
    let alive = true
    getReview(examId)
      .then((r) => alive && setState({ kind: 'ok', data: r }))
      .catch((err) => {
        if (!alive) return
        const fail = (err as { fail?: { code?: string; message?: string } }).fail
        if (fail?.code === 'LOGIN_REQUIRED') setState({ kind: 'login' })
        else setState({ kind: 'error', message: fail?.message ?? 'Could not load this exam.' })
      })
    return () => {
      alive = false
    }
  }, [examId])

  return (
    <Layout>
      <div className="page--exam">
        <header>
          <p className="exam-eyebrow" style={{ margin: 0 }}>
            REVIEW · {def.label.toUpperCase()}
          </p>
          <h1 className="exam-h1">Review your answers</h1>
        </header>

        <nav className="exam-tabs" aria-label="License level">
          <Link to={`/practice-exam/${level}/`} className="is-current">
            ← Back to {def.label} practice
          </Link>
        </nav>

        {state.kind === 'loading' ? <p className="exam-loading">Loading…</p> : null}

        {state.kind === 'login' ? (
          <div className="exam-wall" role="dialog" aria-label="Sign in to see your review">
            <span className="exam-wall__tag">REVIEW IS A MEMBER FEATURE</span>
            <h2 className="exam-wall__title">Sign in to see your review</h2>
            <p className="exam-wall__body">
              Your full answer-by-answer review, with the correct answers and FCC rule citations,
              is saved to your free account.
            </p>
            <Button href={SIGNIN_URL} variant="primary">
              Sign in with Google
            </Button>
            <p className="exam-wall__micro">free account · no credit card</p>
          </div>
        ) : null}

        {state.kind === 'error' ? (
          <div className="exam-error" role="alert">
            <p className="exam-error__msg">{state.message}</p>
            <a className="btn btn--sm exam-btn-quiet" href={`/practice-exam/${level}/`}>
              Back to practice
            </a>
          </div>
        ) : null}

        {state.kind === 'ok' ? <ReviewBody level={level} data={state.data} /> : null}
      </div>
    </Layout>
  )
}

function ReviewBody({ level, data }: { level: ExamLevel; data: ReviewResult }) {
  const def = LEVEL_DEFS[level]
  const wrong = data.questions.filter((q) => !q.correct).length
  return (
    <>
      <div className="rv-summary">
        <span className="rv-score">
          {data.score} / {data.total}
        </span>
        <span className={`rv-flag ${wrong ? 'rv-flag--fail' : 'rv-flag--pass'}`}>
          {wrong ? `${wrong} TO REVIEW` : 'ALL CLEAR'}
        </span>
        <span style={{ fontSize: '0.875rem', color: 'var(--color-muted)' }}>
          {data.mode === 'exam' ? 'Mock exam' : 'Practice session'}
        </span>
      </div>

      {data.questions.map((q, i) => {
        const chapter = findChapter(level, chapterOf(q.id))
        return (
          <section className="rv-q" key={q.id} aria-label={`Question ${i + 1}`}>
            <div className="qcard__meta">
              <span className="qchip">{q.id}</span>
              <span className="qcard__chapter">
                CHAPTER {chapterOf(q.id)} — {(chapter?.name ?? '').toUpperCase()}
              </span>
            </div>
            <h2 className="qcard__text" style={{ fontSize: '1.125rem' }}>
              {q.q}
            </h2>
            <div className="qopts rv-q__opts">
              {(['A', 'B', 'C', 'D'] as const).map((k) => {
                const isCorrect = q.correct_option === k
                const isWrongPick = !q.correct && q.selected === k
                const cls = isCorrect
                  ? 'is-correct'
                  : isWrongPick
                    ? 'is-wrong'
                    : ''
                return (
                  <div key={k} className={`qopt ${cls}`.trim()}>
                    <span>
                      {k}.&nbsp;&nbsp;{q.options[k]}
                    </span>
                    {isCorrect ? (
                      <span className="qopt__mark qopt__mark--ok" aria-label="Correct answer">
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
                  </div>
                )
              })}
            </div>
            {q.selected === null ? (
              <p className="q-cite__ref" style={{ margin: 0 }}>
                Not answered
              </p>
            ) : null}
            <div className="q-cite">
              <span className="q-cite__answer">
                Answer: {q.correct_option} — {q.options[q.correct_option]}
              </span>
              <span className="q-cite__ref">{refLine(q.ref)}</span>
            </div>
          </section>
        )
      })}

      <p className="exam-structure">{`Real FCC exam format: ${def.questions} questions, ${def.passMark} to pass`}</p>
    </>
  )
}
