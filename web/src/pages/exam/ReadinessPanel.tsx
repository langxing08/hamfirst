import { useEffect, useState } from 'react'
import { LEVEL_DEFS, type ExamLevel, findChapter } from '../../data/exams'
import { getReadiness, type Readiness } from '../../lib/examApi'
import { TierBadge } from '../../components/ui/Tools'
import type { Plan } from '../../lib/session'

/**
 * 就绪度仪表（R8.10，冻结件 readiness 三态：仪表/锁定/Basic 引导卡）。
 * 白话结论 + 弱章跳转；<3 场完卷=锁定态不虚标（PRD §2.5）；
 * SCORE HISTORY / CHAPTER DETAIL 前置 BASIC 徽标（门控前置纪律）：
 * free 点击=引导卡（升级不暗门）；basic/pro 点击=就地展开（数据 API 已含）。
 */

const VERDICT_SENTENCE: Record<string, string> = {
  ready: 'You’re passing consistently — you’re ready for exam day.',
  almost: 'You’re scoring above the passing line — keep the pace.',
  keep_practicing: 'You’re below the passing line — focus on your weak chapters.',
}

function fmtDate(iso: string): string {
  const d = new Date(iso.endsWith('Z') || iso.includes('T') ? iso : `${iso}Z`)
  const m = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return m
}

export function ReadinessPanel({ level, plan }: { level: ExamLevel; plan: Plan }) {
  const [data, setData] = useState<Readiness | null>(null)
  const [openPanel, setOpenPanel] = useState<'none' | 'history' | 'chapters'>('none')

  useEffect(() => {
    let alive = true
    getReadiness()
      .then((r) => alive && setData(r))
      .catch(() => alive && setData(null))
    return () => {
      alive = false
    }
  }, [])

  if (!data) return null

  const def = LEVEL_DEFS[level]

  return (
    <section className="rd-card" aria-label="Exam readiness">
      {data.status === 'locked' ? (
        <>
          <div className="rd-head">
            <span className="rd-title">EXAM READINESS</span>
          </div>
          <div className="rd-locked-bar" aria-hidden="true" />
          <div className="rd-foot">
            <p className="rd-verdict">
              Practice {data.remaining_exams} more{' '}
              {data.remaining_exams === 1 ? 'exam' : 'exams'} to unlock your readiness score.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="rd-head">
            <span className="rd-title">EXAM READINESS</span>
            <div className="rd-links">
              <button
                type="button"
                className={`rd-link${openPanel === 'history' ? ' is-open' : ''}`}
                onClick={() => setOpenPanel(openPanel === 'history' ? 'none' : 'history')}
              >
                Score history <TierBadge tier="BASIC" />
              </button>
              <button
                type="button"
                className={`rd-link${openPanel === 'chapters' ? ' is-open' : ''}`}
                onClick={() => setOpenPanel(openPanel === 'chapters' ? 'none' : 'chapters')}
              >
                Chapter detail <TierBadge tier="BASIC" />
              </button>
            </div>
          </div>

          {openPanel !== 'none' && plan === 'free' ? (
            <div className="rd-guide">
              <p className="rd-guide__tag">BASIC FEATURE</p>
              <p className="rd-guide__body">
                See your score curve and exactly which chapters still cost you points.
              </p>
              <a className="rd-guide__cta" href="/pricing/">
                Upgrade to Basic →
              </a>
              <p className="rd-guide__micro">
                Your latest score and the passing line remain visible on every plan.
              </p>
            </div>
          ) : null}

          {openPanel === 'history' && plan !== 'free' ? (
            <div className="recent-rows" style={{ marginBottom: '1rem' }}>
              {data.recent_exams.map((e) => (
                <div className="recent-row" key={e.id}>
                  <span className="recent-row__date">{fmtDate(e.finished_at)}</span>
                  <span className="recent-row__score">
                    {e.score} / {e.total}
                  </span>
                  <span className={`recent-row__flag ${e.passed ? 'recent-row__flag--pass' : 'recent-row__flag--fail'}`}>
                    {e.passed ? 'PASS' : 'BELOW LINE'}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {openPanel === 'chapters' && plan !== 'free' ? (
            <div className="heat-rows" style={{ marginBottom: '1rem' }}>
              {data.subelement_stats.map((s) => (
                <HeatRow key={s.sub} sub={s.sub} level={level} accuracy={s.accuracy} />
              ))}
            </div>
          ) : null}

          <Gauge
            youRatio={data.avg_score_ratio}
            passRatio={def.passMark / def.questions}
            total={def.questions}
            passMark={def.passMark}
          />

          <div className="rd-foot">
            <p className="rd-verdict">
              {VERDICT_SENTENCE[data.verdict]}{' '}
              <a href="#weak-chapters">Weak chapters ↓</a>
            </p>
            <span className="rd-meta">
              {data.exams_completed} MOCK {data.exams_completed === 1 ? 'EXAM' : 'EXAMS'} ·
              AVERAGE {Math.round(data.avg_score_ratio * def.questions)}/{def.questions}
            </span>
          </div>
        </>
      )}
    </section>
  )
}

function Gauge({
  youRatio,
  passRatio,
  total,
  passMark,
}: {
  youRatio: number
  passRatio: number
  total: number
  passMark: number
}) {
  const passPct = Math.min(100, Math.max(0, passRatio * 100))
  const youPct = Math.min(100, Math.max(0, youRatio * 100))
  return (
    <div className="rd-gauge" role="img" aria-label={`Average score ${Math.round(youRatio * 100)} percent, passing line ${passMark} of ${total}`}>
      <div className="rd-bar">
        <div className="rd-bar__under" style={{ width: `${passPct}%` }} />
        <div className="rd-bar__steady" style={{ width: `${100 - passPct}%` }} />
      </div>
      <div className="rd-bar__passline" style={{ left: `${passPct}%` }} aria-hidden="true" />
      <div className="rd-bar__you" style={{ left: `calc(${youPct}% - 1px)` }} aria-hidden="true" />
      <div className="rd-you-tag" style={{ left: `${youPct}%` }} aria-hidden="true">
        YOU
      </div>
      <div className="rd-labels" aria-hidden="true">
        <span>0 · NOT PASSING</span>
        <span className="rd-labels__pass" style={{ left: `${passPct}%` }}>
          {passMark} TO PASS
        </span>
        <span className="rd-labels__steady">STEADY · {total}</span>
      </div>
    </div>
  )
}

function HeatRow({ sub, level, accuracy }: { sub: string; level: ExamLevel; accuracy: number }) {
  const ch = findChapter(level, sub)
  const pct = Math.round(accuracy * 100)
  const cls = accuracy < 0.75 ? 'weak' : accuracy >= 0.9 ? 'strong' : 'mid'
  return (
    <div className="heat-row">
      <span className="heat-row__code">{sub}</span>
      <span className="heat-row__name">{ch ? ch.name : ''}</span>
      <span className="heat-row__track" aria-hidden="true">
        <span
          className={`heat-row__fill heat-row__fill--${cls}`}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="heat-row__pct">{pct}%</span>
    </div>
  )
}
