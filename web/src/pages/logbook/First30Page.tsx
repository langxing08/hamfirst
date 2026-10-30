import { useEffect, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { FIRST30_WEEKS, type First30Week } from '../../data/logbook-demo'
import { useSEO } from '../../seo'

/**
 * First-30-Days 向导（lb2-13/14）：周里程碑列 + 当前周任务清单。
 * 向导本身免费零徽标（设计包 §7）；Week 3 前置行=反付费墙兜底句。
 * 里程碑可切换周面板（Week 1 含 Repeaterbook 深链，跳转注释 §3；
 * Week 3/4 无冻结任务文案，面板仅示标题）。
 */
const TASK_KEY = 'hamfirst.logbook.first30.v1'

function loadTaskState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(TASK_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, boolean>
  } catch {
    return {}
  }
}

export function First30Page() {
  useSEO('/logbook/first-30-days/')
  const [week, setWeek] = useState<First30Week>(FIRST30_WEEKS.find((w) => w.status === 'current')!)
  const [done, setDone] = useState<Record<string, boolean>>(() => {
    const saved = loadTaskState()
    const seed: Record<string, boolean> = {}
    for (const w of FIRST30_WEEKS) {
      w.tasks.forEach((t, i) => {
        seed[`${w.key}-${i}`] = saved[`${w.key}-${i}`] ?? t.defaultDone
      })
    }
    return seed
  })

  useEffect(() => {
    try {
      localStorage.setItem(TASK_KEY, JSON.stringify(done))
    } catch {
      /* 写入失败静默 */
    }
  }, [done])

  return (
    <Layout>
      <WorkbenchShell title="Your first month on the air." current="/logbook/first-30-days/">
        <div className="lb-f30">
          {/* 桌面=左列里程碑；手机=横步进条（同一标记结构，CSS 分流） */}
          <ol className="lb-f30__milestones" aria-label="Milestones">
            {FIRST30_WEEKS.map((w) => (
              <li key={w.key}>
                <button
                  type="button"
                  className={`lb-f30__ms ${w.status} ${week.key === w.key ? 'is-viewing' : ''}`}
                  onClick={() => setWeek(w)}
                >
                  <span className="mono lb-f30__ms-label">
                    {w.label} — {w.title}
                  </span>
                  <span className="lb-f30__ms-state" aria-hidden="true">
                    {w.status === 'done' ? '✓' : w.status === 'current' ? '●' : ''}
                  </span>
                </button>
                {w.key === 'w3' ? (
                  <p className="lb-f30__pre">
                    Your first log entry lands in the local logbook — no subscription needed.
                  </p>
                ) : null}
              </li>
            ))}
          </ol>

          <section className="card card__pad lb-f30__panel" aria-label={`${week.label} ${week.title}`}>
            <h2 className="lb-panel-tag mono">
              {week.label} — {week.title}
            </h2>
            {week.tasks.length ? (
              <ul className="lb-f30__tasks">
                {week.tasks.map((t, i) => {
                  const id = `${week.key}-${i}`
                  return (
                    <li key={id}>
                      <label className="lb-f30__task">
                        <input
                          type="checkbox"
                          checked={done[id] ?? false}
                          onChange={(e) => setDone({ ...done, [id]: e.target.checked })}
                        />
                        <span>
                          {t.link ? (
                            <a href={t.link.href} target="_blank" rel="noopener noreferrer">
                              {t.link.label}
                            </a>
                          ) : (
                            t.text
                          )}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="lb-f30__notyet">Opens when {week.label.toLowerCase()} begins.</p>
            )}

            {week.key === 'w2' ? (
              <div className="lb-f30__side">
                <p className="lb-panel-tag mono">MIC FRIGHT IS NORMAL</p>
                <p>
                  Every new operator's voice shakes the first time. It passes by the third contact.
                </p>
              </div>
            ) : null}
          </section>
        </div>
      </WorkbenchShell>
    </Layout>
  )
}
