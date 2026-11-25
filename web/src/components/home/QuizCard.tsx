import { useEffect, useState } from 'react'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { fetchSessionState, SIGNIN_URL } from '../../lib/session'
import { LEVELS, POOLS, type Level } from '../../data/quiz-sample'

const LETTERS = 'ABCD'

/**
 * 首页快测卡（hero-final-v8 终稿 + 01-home.html 状态机）：
 * - 级别切换登录前可用（切池重开）
 * - 即时判分；答对绿 Correct.、答错红 Not quite — that's what you're here to learn
 * - 答案可见；解析面板=锁定样式（Sign in to unlock explanations，门控前置徽标纪律=锁图标在场）
 * - 额度静默：做题中零计数零进度轨（额度逻辑只在引擎；满额才弹壁态）
 * - 壁态=Free sample complete + 成绩 + 一句说明 + Sign in with Google + 整考入口（R18.2：权益三条删；已登录用户不出登录钮）
 */
export function QuizCard() {
  const [level, setLevel] = useState<Level>('technician')
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [walled, setWalled] = useState(false)
  // R18.2 P0-8：已登录用户答完样题不出登录墙（只留分数 + 整卷入口）
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSignedIn(s.kind === 'user'))
    return () => {
      alive = false
    }
  }, [])

  const pool = POOLS[level]
  const q = pool[idx]
  const answered = picked !== null
  const last = idx === pool.length - 1

  function pick(k: number) {
    if (answered) return
    setPicked(k)
    if (k === q.a) setRight((r) => r + 1)
  }

  function next() {
    if (last) {
      setWalled(true)
      return
    }
    setIdx((i) => i + 1)
    setPicked(null)
  }

  function switchLevel(lv: Level) {
    if (lv === level) return
    setLevel(lv)
    setIdx(0)
    setPicked(null)
    setRight(0)
    setWalled(false)
  }

  return (
    <Card topBar className="quiz-card" aria-label="Free sample quiz">
      <div className="quiz-top">
        <div className="quiz-levels" role="group" aria-label="Question pool level">
          {LEVELS.map((lv) => (
            <button
              key={lv.id}
              type="button"
              className={lv.id === level ? 'on' : ''}
              aria-pressed={lv.id === level}
              onClick={() => switchLevel(lv.id)}
            >
              {lv.label}
            </button>
          ))}
        </div>
        <span className="quiz-pool">Current NCVEC question pools</span>
      </div>

      {walled ? (
        <div className="quiz-wall">
          <span className="tag">Free sample complete</span>
          <p className="wall-score">
            {right} <small>/ {pool.length}</small>
          </p>
          {/* 文案 = 老板 11-26 放行令：直接复用考试页门控卡说明句（墨策稿 §2.2 那句含「unlock answer
              explanations」不用——生产题库解析为 0，不新增解析承诺）；三条权益全删（Free 卡零对应行） */}
          {!signedIn ? (
            <p className="wall-note">That’s the trial run done. Sign in for the full question pool.</p>
          ) : null}
          {!signedIn ? (
            <Button variant="google" block data-signin="" href={SIGNIN_URL} />
          ) : null}
          <a className="wall-continue" href={`/practice-exam/${level}/`}>
            Continue to a full practice exam <i aria-hidden="true">→</i>
          </a>
          {!signedIn ? <p className="wall-micro">free account · no credit card</p> : null}
        </div>
      ) : (
        <>
          <div className="quiz-body">
            <p className="quiz-q">{q.q}</p>
            <div className="quiz-opts">
              {q.o.map((text, k) => {
                const state = !answered ? '' : k === q.a ? 'ok' : k === picked ? 'no' : 'dim'
                return (
                  <button
                    key={k}
                    type="button"
                    className={`qopt ${state}`.trim()}
                    disabled={answered}
                    onClick={() => pick(k)}
                  >
                    <span className="ol">{LETTERS[k]}.</span>
                    <span>{text}</span>
                    {state === 'ok' && (
                      <span className="check" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                      </span>
                    )}
                    {state === 'no' && (
                      <span className="cross" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="quiz-fb" hidden={!answered}>
              <p className={`verdict ${picked === q.a ? 'verdict--ok' : 'verdict--no'}`}>
                {picked === q.a ? 'Correct.' : 'Not quite — that’s what you’re here to learn'}
              </p>
              {/* 解析锁只对游客显示（样题数据无解析字段；已登录用户不出登录引导） */}
              {!signedIn ? (
                <div className="exp-lock">
                  <span className="exp-lock__label">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75" />
                      <path d="M6.75 21.75h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25z" />
                    </svg>
                    Sign in to unlock explanations
                  </span>
                  <Button variant="google" small href={SIGNIN_URL} data-signin="" />
                </div>
              ) : null}
              <button type="button" className="btn btn--primary btn--sm" onClick={next}>
                {last ? 'See my result' : 'Next question'}
              </button>
            </div>
          </div>

          <div className="quiz-full">
            <a href={`/practice-exam/${level}/`}>
              Full practice exam <i aria-hidden="true">→</i>
            </a>
          </div>
        </>
      )}
    </Card>
  )
}

