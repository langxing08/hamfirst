import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, TierBadge } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, MORSE } from '../../lib/cw'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

type DrillMode = 'LETTERS' | 'WORDS' | 'QSO' | 'CUSTOM'

const WORDS = ['CQ', 'DE', 'TNX', '73', 'RIG', 'WX', 'OM', 'YL']
const QSO_PHRASES = ['CQ CQ CQ DE', 'QTH', 'RST 599', 'TU 73', 'SK']

/** 相近码混淆项组：正确答案 + 3 个近码 */
const CONFUSABLES: Record<string, string[]> = {
  H: ['S', 'U', 'V'],
  S: ['H', 'U', 'V'],
  U: ['V', 'H', 'S'],
  V: ['U', 'S', 'H'],
  A: ['N', 'W', 'R'],
  D: ['B', 'G', 'X'],
  B: ['D', 'G', 'X'],
  K: ['R', 'N', 'M'],
  M: ['N', 'T', 'W'],
  O: ['T', 'M', 'K'],
}

function optionsFor(answer: string): string[] {
  const pool = CONFUSABLES[answer] ?? ['E', 'T', 'A', 'N']
  return [answer, ...pool].sort()
}

function pickAnswer(mode: DrillMode, custom: string): string {
  if (mode === 'LETTERS') {
    const letters = Object.keys(CONFUSABLES)
    return letters[Math.floor(Math.random() * letters.length)]
  }
  if (mode === 'WORDS') return WORDS[Math.floor(Math.random() * WORDS.length)]
  if (mode === 'QSO') return QSO_PHRASES[Math.floor(Math.random() * QSO_PHRASES.length)]
  const chars = custom.toUpperCase().replace(/[^A-Z0-9]/g, '').split('')
  if (!chars.length) return 'H'
  return chars[Math.floor(Math.random() * chars.length)]
}

interface HistoryRow {
  ch: string
  ok: boolean
  picked: string
}

export function TrainerPage() {
  useSEO('/morse-code/trainer/')
  const [mode, setMode] = useState<DrillMode>('LETTERS')
  const [wpm, setWpm] = useState(12)
  const [farnsworth, setFarnsworth] = useState(true)
  const [started, setStarted] = useState(false)
  const [answer, setAnswer] = useState('H')
  const [picked, setPicked] = useState<string | null>(null)
  const [heard, setHeard] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [nowPlaying, setNowPlaying] = useState(false)
  const handle = useRef<{ stop(): void } | null>(null)

  const custom = useImeInput({
    clean: (v) => v.toUpperCase().replace(/[^A-Z0-9 ]/g, ''),
    initialValue: 'HELLO',
  })

  useEffect(() => () => handle.current?.stop(), [])

  const morse = MORSE[answer] ?? ''

  const play = (ch: string) => {
    handle.current?.stop()
    setNowPlaying(true)
    handle.current = cw.play({
      text: ch,
      wpm,
      farnsworth,
      onDone: () => setNowPlaying(false),
    })
  }

  const next = (resetPicked = true) => {
    const a = pickAnswer(mode, custom.value)
    setAnswer(a)
    if (resetPicked) setPicked(null)
    setTimeout(() => play(a), 120)
  }

  const start = () => {
    // 漏斗埋点：开始训练 = task_start
    trackToolEvent('task_start', 'morse_trainer')
    setStarted(true)
    setHeard(0)
    setCorrect(0)
    setHistory([])
    next()
  }

  const choose = (opt: string) => {
    if (picked !== null) return
    setPicked(opt)
    const ok = opt === answer
    // 漏斗埋点：每题判完出成绩 = task_complete
    trackToolEvent('task_complete', 'morse_trainer')
    setHeard((h) => h + 1)
    if (ok) setCorrect((c) => c + 1)
    setHistory((h) => [{ ch: answer, ok, picked: opt }, ...h].slice(0, 8))
  }

  const opts = useMemo(() => optionsFor(answer), [answer])

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">Morse Code Trainer</h1>
          <p className="tool-sub">
            Hear a character, pick what you heard, know instantly. Your first drill starts right here.
          </p>
        </header>

        <div className="trainer-grid">
          <div className="trainer-main">
            <div className="card card--topbar">
              <div className="card__pad">
                <ChipGroup
                  ariaLabel="Drill mode"
                  options={[
                    { key: 'LETTERS', label: 'SINGLE LETTERS' },
                    { key: 'WORDS', label: 'WORDS' },
                    { key: 'QSO', label: 'QSO PHRASES' },
                    { key: 'CUSTOM', label: 'CUSTOM', badge: 'BASIC' },
                  ]}
                  value={mode}
                  onChange={(m) => {
                    setMode(m)
                    setStarted(false)
                    setPicked(null)
                  }}
                />
                <p className="chips-note mono">QSO = a ham radio contact.</p>

                {mode === 'CUSTOM' ? (
                  <div className="custom-string">
                    <label className="calc-input-label mono" htmlFor="trainer-custom">
                      YOUR STRING
                    </label>
                    <input
                      id="trainer-custom"
                      className="input input--mono"
                      autoComplete="off"
                      placeholder="HELLO"
                      value={custom.value}
                      {...custom.imeProps}
                    />
                    <p className="input-hint mono">
                      Paste or type any string — practice it one character at a time.
                    </p>
                  </div>
                ) : null}

                {!started ? (
                  <div className="trainer-idle">
                    <p className="session-count mono">
                      THIS SESSION <TierBadge tier="BASIC" />
                    </p>
                    <p className="session-nums mono">
                      {heard} HEARD · {correct} CORRECT
                    </p>
                    <button type="button" className="btn btn--primary" onClick={start}>
                      Start listening
                    </button>
                  </div>
                ) : (
                  <div className="trainer-drill">
                    <div className="drill-playing">
                      <p className="drill-playing__label mono">NOW PLAYING</p>
                      <p className="drill-playing__morse mono">{picked !== null ? morse : '· · ·'}</p>
                      <button type="button" className="btn btn--outline btn--sm" onClick={() => play(answer)}>
                        ↻ Replay
                      </button>
                    </div>
                    <p className="drill-q">What did you hear?</p>
                    <div className="drill-opts">
                      {opts.map((o) => {
                        const isAnswer = o === answer
                        const chosen = picked === o
                        const done = picked !== null
                        return (
                          <button
                            key={o}
                            type="button"
                            className={`drill-opt mono ${done && isAnswer ? 'drill-opt--ok' : ''} ${
                              chosen && !isAnswer ? 'drill-opt--no' : ''
                            } ${chosen && isAnswer ? 'drill-opt--sel' : ''}`}
                            onClick={() => choose(o)}
                            disabled={done}
                          >
                            <span className="drill-opt__ch">{o}</span>
                            {chosen ? <span className="drill-opt__mark">{isAnswer ? '✓' : '✕'}</span> : null}
                            {done && isAnswer && !chosen ? (
                              <span className="drill-opt__mark">✓</span>
                            ) : null}
                            {done ? <span className="drill-opt__code">{MORSE[o] ?? ''}</span> : null}
                          </button>
                        )
                      })}
                    </div>
                    {picked !== null ? (
                      <div className="drill-feedback">
                        <p className={`drill-feedback__line ${picked === answer ? 'ok' : 'no'}`}>
                          {picked === answer
                            ? `Correct. ${answer} = ${morse}`
                            : `${picked} — not quite, it was ${answer}`}
                        </p>
                        <button type="button" className="btn btn--primary btn--sm" onClick={() => next()}>
                          Next character
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="trainer-side">
            <div className="card">
              <div className="card__pad">
                <p className="session-count mono">
                  THIS SESSION <TierBadge tier="BASIC" />
                </p>
                <p className="session-nums mono">
                  {heard} HEARD · {correct} CORRECT
                </p>
                {history.length ? (
                  <ul className="session-history">
                    {history.map((h, i) => (
                      <li key={i} className={`mono ${h.ok ? 'ok' : 'no'}`}>
                        {h.ok ? `✓ ${h.ch}` : `${h.picked} — not quite, it was ${h.ch}`}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <div className="card">
              <div className="card__pad">
                <p className="calc-input-label mono">SPEED</p>
                <p className="speed-value mono">{wpm} WPM</p>
                <div className="speed-slider">
                  <input
                    type="range"
                    min={5}
                    max={25}
                    step={1}
                    value={wpm}
                    aria-label="Speed in words per minute"
                    onChange={(e) => setWpm(Number(e.target.value))}
                  />
                  <span className="mono speed-end">5 WPM</span>
                  <span className="mono speed-end">25 WPM</span>
                </div>
                <label className="switch-row">
                  <span className="calc-input-label mono">FARNSWORTH SPACING</span>
                  <input
                    type="checkbox"
                    checked={farnsworth}
                    onChange={(e) => setFarnsworth(e.target.checked)}
                  />
                </label>
                <p className="farns-note">
                  Farnsworth spacing: each letter plays at full speed, with a longer pause between letters — you
                  learn the real sound first, not slowed-down characters.
                </p>
              </div>
            </div>
          </div>
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/chart/" className="tool-foot-link">
            Need the chart beside you? <span className="tool-foot-link__label">Open the Morse Code Chart →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Encode or decode any message{' '}
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
        </footer>
        {nowPlaying ? <span className="visually-hidden" aria-live="polite">Playing</span> : null}
      </div>
    </Layout>
  )
}
