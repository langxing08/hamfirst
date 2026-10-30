import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, textToMorse } from '../../lib/cw'
import { CW_ABBREVIATIONS, Q_SIGNALS, Q_NOTE, PROSIGNS, PROSIGN_NOTE, CQ_TABLE } from '../../data/morse-ref'
import { useSEO } from '../../seo'

const EAR_POOL = [
  { code: 'QTH', morse: '--.- - ....' },
  { code: 'QRA', morse: '--.- .-. .' },
  { code: 'QSL', morse: '--.- ... .-..' },
  { code: 'QRL', morse: '--.- .-. .-..' },
]

const EAR_OPTIONS = [
  'My location is …',
  'My name is …',
  'I acknowledge receipt',
  'Is this frequency busy?',
]

function playRow(e: React.MouseEvent, text: string, wpm: number, farnsworth: boolean) {
  e.preventDefault()
  void cw.play({ text, wpm, farnsworth })
}

export function AbbreviationsPage() {
  useSEO('/morse-code/abbreviations/')
  const [callsign, setCallsign] = useState('')
  const [wpm, setWpm] = useState(12)
  const [built, setBuilt] = useState(false)
  const [playingAll, setPlayingAll] = useState(false)
  const [activeChip, setActiveChip] = useState(-1)
  const [earStarted, setEarStarted] = useState(false)
  const [earPick, setEarPick] = useState<number | null>(null)
  const [roundOk, setRoundOk] = useState(0)
  const [roundTotal, setRoundTotal] = useState(0)
  const handle = useRef<{ stop(): void } | null>(null)

  const cs = useImeInput({ clean: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '') })

  useEffect(() => () => handle.current?.stop(), [])

  const call = callsign || 'K2XYZ'
  const seq = ['CQ', 'CQ', 'CQ', 'DE', call, call, 'K']

  const playAll = () => {
    if (playingAll) {
      handle.current?.stop()
      setPlayingAll(false)
      setActiveChip(-1)
      return
    }
    handle.current = cw.play({
      text: seq.join(' '),
      wpm,
      onChar: (_c, i) => setActiveChip(i),
      onDone: () => {
        setPlayingAll(false)
        setActiveChip(-1)
      },
    })
    setPlayingAll(true)
  }

  const build = () => {
    setBuilt(true)
    setCallsign(cs.value || 'K2XYZ')
  }

  const earAnswer = 0 // QTH 固定首题组（混淆项近义）
  const chooseEar = (i: number) => {
    if (earPick !== null) return
    setEarPick(i)
    setRoundTotal((t) => t + 1)
    if (i === earAnswer) setRoundOk((k) => k + 1)
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">CW Abbreviations</h1>
          <p className="tool-sub">
            Type your callsign, build your first CQ, and train your ear — the full shorthand reference is below.
          </p>
        </header>

        {/* ============ YOUR FIRST CQ GENERATOR ============ */}
        <div className="card card--topbar">
          <div className="card__pad">
            <h2 className="cqgen__title">Build the call you&rsquo;ll send first</h2>
            <div className="cqgen__controls">
              <div className="cqgen__field">
                <label className="calc-input-label mono" htmlFor="cq-callsign">
                  YOUR CALLSIGN
                </label>
                <input
                  id="cq-callsign"
                  className="input input--mono"
                  autoComplete="off"
                  placeholder="e.g. W1ABC"
                  value={cs.value}
                  {...cs.imeProps}
                />
              </div>
              <div className="cqgen__field">
                <p className="calc-input-label mono">SPEED</p>
                <div className="speed-slider speed-slider--inline">
                  <span className="mono speed-value">{wpm} WPM</span>
                  <input
                    type="range"
                    min={5}
                    max={25}
                    step={1}
                    value={wpm}
                    aria-label="Speed in words per minute"
                    onChange={(e) => setWpm(Number(e.target.value))}
                  />
                </div>
              </div>
              <button type="button" className="btn btn--primary cqgen__build" onClick={build}>
                Build my first CQ
              </button>
            </div>
            {!built ? (
              <p className="cqgen__hint mono">
                Every CW contact starts the same way — build yours once, send it from memory.
              </p>
            ) : null}
          </div>
        </div>

        {built ? (
          <div className="card card--topbar cq-result">
            <div className="card__pad">
              <div className="cq-result__head mono">
                <span>YOUR FIRST CQ</span>
                {playingAll ? <span className="cq-result__playing">PLAYING</span> : null}
              </div>
              <div className="cq-result__chips">
                {seq.map((w, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`cq-chip mono ${activeChip === i ? 'cq-chip--on' : ''}`}
                    onClick={(e) => playRow(e, w, wpm, true)}
                  >
                    {w} <span aria-hidden="true">▶</span>
                  </button>
                ))}
              </div>
              <div className="cq-result__actions">
                <button
                  type="button"
                  className={`btn ${playingAll ? 'btn--outline' : 'btn--primary'} btn--sm`}
                  onClick={playAll}
                >
                  {playingAll ? '■ Stop the call' : '▶ Play the whole call'}
                </button>
                <div className="speed-slider speed-slider--inline">
                  <span className="mono speed-value">{wpm} WPM</span>
                  <input
                    type="range"
                    min={5}
                    max={25}
                    step={1}
                    value={wpm}
                    aria-label="Speed in words per minute"
                    onChange={(e) => setWpm(Number(e.target.value))}
                  />
                </div>
              </div>
              <table className="spec-table cq-table">
                <thead>
                  <tr>
                    <th>WORD</th>
                    <th>MORSE</th>
                    <th>MEANING</th>
                    <th aria-label="Play" />
                  </tr>
                </thead>
                <tbody>
                  {CQ_TABLE.map((r) => (
                    <tr key={r.word}>
                      <td className="mono">{r.word === '{CALL}' ? call : r.word}</td>
                      <td className="mono">{textToMorse(r.word === '{CALL}' ? call : r.word)}</td>
                      <td>{r.meaning}</td>
                      <td>
                        <button
                          type="button"
                          className="row-play mono"
                          aria-label={`Play ${r.word}`}
                          onClick={(e) => playRow(e, r.word === '{CALL}' ? call : r.word, wpm, true)}
                        >
                          ▶
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="table-note mono">{call} is an example callsign — send your own.</p>
            </div>
          </div>
        ) : null}

        {/* ============ EAR CHECK ============ */}
        <SectionHead title="EAR CHECK" />
        <div className="card card--topbar">
          <div className="card__pad">
            {!earStarted ? (
              <div className="ear-idle">
                <p>Play one abbreviation by ear, then pick what it means.</p>
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setEarStarted(true)}>
                  Start the ear check
                </button>
              </div>
            ) : (
              <div>
                <div className="quiz-listen">
                  <p className="quiz-listen__label mono">LISTEN</p>
                  <button
                    type="button"
                    className="quiz-play"
                    onClick={() => cw.play({ text: 'QTH', wpm, farnsworth: true })}
                    aria-label="Play"
                  >
                    ▶
                  </button>
                  <span className="mono">{earPick !== null ? 'Play again' : 'Play'}</span>
                </div>
                <p className="drill-q">You heard one abbreviation — what does it mean?</p>
                <div className="ear-opts">
                  {EAR_OPTIONS.map((o, i) => {
                    const chosen = earPick === i
                    const done = earPick !== null
                    const isAnswer = i === earAnswer
                    return (
                      <button
                        key={o}
                        type="button"
                        className={`ear-opt ${done && isAnswer ? 'ear-opt--ok' : ''} ${chosen && !isAnswer ? 'ear-opt--no' : ''}`}
                        onClick={() => chooseEar(i)}
                        disabled={done}
                      >
                        {o}
                        {done && isAnswer ? <span className="ear-opt__mark">✓</span> : null}
                        {chosen && !isAnswer ? <span className="ear-opt__mark">✕</span> : null}
                      </button>
                    )
                  })}
                </div>
                {earPick !== null ? (
                  <div className="drill-feedback">
                    <p className={`drill-feedback__line ${earPick === earAnswer ? 'ok' : 'no'}`}>
                      Correct. QTH = {EAR_POOL[0].morse}
                    </p>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => {
                        setEarPick(null)
                      }}
                    >
                      Next abbreviation
                    </button>
                    <p className="ear-count mono">THIS ROUND — {roundOk} OF {roundTotal}</p>
                  </div>
                ) : null}
                <p className="ear-hint mono">The wrong picks are near-twin codes — that&rsquo;s the drill.</p>
              </div>
            )}
          </div>
        </div>

        {/* ============ 速查层 ============ */}
        <SectionHead title="CW ABBREVIATIONS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <div className="abbrev-cols">
              {[CW_ABBREVIATIONS.slice(0, 14), CW_ABBREVIATIONS.slice(14)].map((half, h) => (
                <table key={h} className="spec-table">
                  <thead>
                    <tr>
                      <th>CODE</th>
                      <th>MEANING</th>
                      <th aria-label="Play" />
                    </tr>
                  </thead>
                  <tbody>
                    {half.map((r) => (
                      <tr key={r.word}>
                        <td className="mono">{r.word}</td>
                        <td>{r.meaning}</td>
                        <td>
                          <button
                            type="button"
                            className="row-play mono"
                            aria-label={`Play ${r.word}`}
                            onClick={(e) => playRow(e, r.word, wpm, true)}
                          >
                            ▶
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          </div>
        </div>

        <SectionHead title="Q SIGNALS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>CODE</th>
                  <th>MEANING</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {Q_SIGNALS.map((r) => (
                  <tr key={r.word}>
                    <td className="mono">{r.word}</td>
                    <td>{r.meaning}</td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${r.word}`}
                        onClick={(e) => playRow(e, r.word, wpm, true)}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">{Q_NOTE}</p>
          </div>
        </div>

        <SectionHead title="PROSIGNS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="prosign-note mono">{PROSIGN_NOTE}</p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>SIGN</th>
                  <th>MORSE</th>
                  <th>MEANING</th>
                  <th>USE</th>
                </tr>
              </thead>
              <tbody>
                {PROSIGNS.map((r) => (
                  <tr key={r.sign}>
                    <td className="mono">
                      <span className="prosign-over">{r.sign}</span>
                    </td>
                    <td className="mono">{r.morse}</td>
                    <td>{r.meaning}</td>
                    <td>{r.use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Drill it by ear <span className="tool-foot-link__label">CW Trainer →</span>
          </Link>
          <Link to="/morse-code/chart/" className="tool-foot-link">
            Every character <span className="tool-foot-link__label">Morse Code Chart →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
