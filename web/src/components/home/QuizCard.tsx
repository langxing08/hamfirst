import { useState } from 'react'
import { Card } from '../ui/Card'
import { LEVELS, POOLS, type Level } from '../../data/quiz-sample'

const LETTERS = 'ABCD'

/**
 * 首页快测卡（hero-final-v8 终稿 + 01-home.html 状态机）：
 * - 级别切换登录前可用（切池重开）
 * - 即时判分；答对绿 Correct.、答错红 Not quite — that's what you're here to learn
 * - 答案可见；解析面板=锁定样式（Sign in to unlock explanations，门控前置徽标纪律=锁图标在场）
 * - 额度静默：做题中零计数零进度轨（额度逻辑只在引擎；满额才弹壁态）
 * - 壁态=Free sample complete + 成绩 + 正向收益话术 + Sign in + 整考入口
 */
export function QuizCard() {
  const [level, setLevel] = useState<Level>('technician')
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [right, setRight] = useState(0)
  const [walled, setWalled] = useState(false)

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
          <p className="wall-note">
            That’s the free sample done. Sign in to unlock answer explanations, keep your progress,
            and train the full question pool.
          </p>
          <ul className="wall-benefits">
            <li>
              <Check /> Save your progress
            </li>
            <li>
              <Check /> Continue on any device
            </li>
            <li>
              <Check /> See your weak areas at a glance
            </li>
          </ul>
          <button type="button" className="btn btn--primary" data-signin="">
            Sign in with Google
          </button>
          <a className="wall-continue" href={`/practice-exam/${level}/`}>
            Continue to a full practice exam <i aria-hidden="true">→</i>
          </a>
          <p className="wall-micro">free account · no credit card</p>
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
              <div className="exp-lock">
                <span className="exp-lock__label">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75" />
                    <path d="M6.75 21.75h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25z" />
                  </svg>
                  Sign in to unlock explanations
                </span>
                <button type="button" className="btn btn--signin btn--sm" data-signin="">
                  Sign in with Google
                </button>
              </div>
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

function Check() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  )
}
