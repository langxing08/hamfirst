import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { MonoTabs, SectionHead, TierBadge } from '../../components/ui/Tools'
import { cw, MORSE, CHAR_LIST } from '../../lib/cw'
import { useSEO } from '../../seo'

const CONFUSABLES: Record<string, string[]> = {
  V: ['S', 'H', 'U'],
  B: ['Y', 'X', 'V'],
}

function pickQuiz(): string {
  const keys = Object.keys(CONFUSABLES)
  return keys[Math.floor(Math.random() * keys.length)]
}

function ChartGrid({ onPlay }: { onPlay: (ch: string) => void }) {
  const letters = CHAR_LIST.slice(0, 26)
  const digits = CHAR_LIST.slice(26)
  const cell = (ch: string) => (
    <button key={ch} type="button" className="chart-cell" onClick={() => onPlay(ch)}>
      <span className="chart-cell__ch mono">{ch}</span>
      <span className="chart-cell__code mono">{MORSE[ch]}</span>
      <span className="chart-cell__play" aria-hidden="true">▶</span>
    </button>
  )
  return (
    <div className="chart-table">
      <p className="chart-group mono">LETTERS</p>
      <div className="chart-grid">{letters.map(cell)}</div>
      <p className="chart-group mono">DIGITS</p>
      <div className="chart-grid">{digits.map(cell)}</div>
    </div>
  )
}

export function ChartPage() {
  useSEO('/morse-code/chart/')
  const [tab, setTab] = useState<'READ' | 'EAR'>('READ')
  const [wpm] = useState(12)
  const [farnsworth] = useState(true)
  const [quizCh, setQuizCh] = useState('V')
  const [picked, setPicked] = useState<string | null>(null)
  const [roundTotal, setRoundTotal] = useState(0)
  const [roundOk, setRoundOk] = useState(0)
  const handle = useRef<{ stop(): void } | null>(null)

  useEffect(() => () => handle.current?.stop(), [])

  const play = (text: string) => {
    handle.current?.stop()
    handle.current = cw.play({ text, wpm, farnsworth })
  }

  const quizOptions = useMemo(() => {
    const pool = CONFUSABLES[quizCh] ?? ['S', 'H', 'U']
    return [quizCh, ...pool].sort()
  }, [quizCh])

  const nextQuiz = () => {
    setQuizCh(pickQuiz())
    setPicked(null)
  }

  const chooseQuiz = (o: string) => {
    if (picked !== null) return
    setPicked(o)
    setRoundTotal((t) => t + 1)
    if (o === quizCh) setRoundOk((k) => k + 1)
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">Morse Code Chart</h1>
          <p className="tool-sub">
            Every letter and digit in International Morse. Click any character to hear it.
          </p>
        </header>

        <div className="chart-controls">
          <MonoTabs
            ariaLabel="Chart mode"
            tabs={[
              { key: 'READ', label: 'READ THE CHART' },
              { key: 'EAR', label: 'TEST YOURSELF BY EAR' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>

        {tab === 'READ' ? (
          <>
            <div className="chart-print-row">
              <button type="button" className="btn btn--outline btn--sm" onClick={() => window.print()}>
                ⎙ Print the full chart
              </button>
              <p className="chart-print-note mono">Prints the complete table — nothing filtered, nothing cut.</p>
            </div>
            <div className="card card--topbar">
              <div className="card__pad chart-print-area">
                <ChartGrid onPlay={play} />
                <p className="chart-standard mono">International Morse Code (ITU-R M.1677)</p>
                <p className="chart-ratio mono">Dot = 1 unit, dash = 3 units</p>
              </div>
            </div>
          </>
        ) : (
          <div className="card card--topbar">
            <div className="card__pad">
              <div className="quiz-listen">
                <p className="quiz-listen__label mono">LISTEN</p>
                <button type="button" className="quiz-play" onClick={() => play(quizCh)} aria-label="Play">
                  ▶
                </button>
                <span className="mono">Play</span>
              </div>
              <p className="drill-q">Which character is this?</p>
              <div className="drill-opts">
                {quizOptions.map((o) => {
                  const isAnswer = o === quizCh
                  const chosen = picked === o
                  const done = picked !== null
                  return (
                    <button
                      key={o}
                      type="button"
                      className={`drill-opt mono ${done && isAnswer ? 'drill-opt--ok' : ''} ${
                        chosen && !isAnswer ? 'drill-opt--no' : ''
                      } ${chosen && isAnswer ? 'drill-opt--sel' : ''}`}
                      onClick={() => chooseQuiz(o)}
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
                  <p className={`drill-feedback__line ${picked === quizCh ? 'ok' : 'no'}`}>
                    {picked === quizCh
                      ? `Correct. ${quizCh} = ${MORSE[quizCh]}`
                      : `${picked} — it was ${quizCh} (${MORSE[quizCh]})`}
                  </p>
                  <button type="button" className="btn btn--primary btn--sm" onClick={nextQuiz}>
                    Next character
                  </button>
                </div>
              ) : null}
              <p className="quiz-count mono">THIS ROUND — {roundOk} OF {roundTotal}</p>
            </div>
          </div>
        )}

        <SectionHead title="POSTER" />
        <div className="card card--topbar poster-card">
          <div className="card__pad">
            <p className="poster-card__k mono">
              POSTER <TierBadge tier="PRO" />
            </p>
            <h2 className="poster-card__title">Morse Code Poster — high-res PDF</h2>
            <p className="poster-card__body">
              A print-ready, high-resolution poster of the full International Morse alphabet. Instant PDF download.
              US Letter + A4 sizes included.
            </p>
            <div className="poster-card__cta">
              <Link to="/pricing/" className="btn btn--primary btn--sm">
                Included with Pro
              </Link>
            </div>
          </div>
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Practice what you see <span className="tool-foot-link__label">open the CW Trainer →</span>
          </Link>
          <Link to="/morse-code/alphabet/" className="tool-foot-link">
            Every character, one page each{' '}
            <span className="tool-foot-link__label">browse the Alphabet →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Turn any text into these patterns{' '}
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
