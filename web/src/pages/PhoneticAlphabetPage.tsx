import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { SectionHead, GateFlow } from '../components/ui/Tools'
import { useImeInput } from '../lib/ime'
import { cw, MORSE } from '../lib/cw'
import { NATO_LETTERS, NATO_DIGITS, NATO_SCENARIOS, PHONETIC_FOOTNOTE } from '../data/nato'
import { useSEO } from '../seo'

const NATO_MAP: Record<string, string> = {}
for (const l of NATO_LETTERS) NATO_MAP[l.ch] = l.word
for (const d of NATO_DIGITS) NATO_MAP[d.ch] = d.word

type PlaySpeed = 'SLOW' | 'NORMAL' | 'FAST'
const SPEED_WPM: Record<PlaySpeed, number> = { SLOW: 5, NORMAL: 12, FAST: 25 }

export function PhoneticAlphabetPage() {
  useSEO('/phonetic-alphabet/')
  const cs = useImeInput({ clean: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '') })
  const [speed, setSpeed] = useState<PlaySpeed>('NORMAL')
  const [playing, setPlaying] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const [savedOpen] = useState(false)
  const handle = useRef<{ stop(): void } | null>(null)

  useEffect(() => () => handle.current?.stop(), [])

  const chars = useMemo(() => cs.value.split('').filter((c) => NATO_MAP[c]), [cs.value])

  const playChar = (ch: string, idx: number) => {
    handle.current?.stop()
    setActiveIdx(idx)
    handle.current = cw.play({ text: ch, wpm: SPEED_WPM[speed], onDone: () => setActiveIdx(-1) })
  }

  const playAll = () => {
    if (playing) {
      handle.current?.stop()
      setPlaying(false)
      setActiveIdx(-1)
      return
    }
    if (!chars.length) return
    handle.current = cw.play({
      text: chars.join(' '),
      wpm: SPEED_WPM[speed],
      onChar: (_c, i) => setActiveIdx(i),
      onDone: () => {
        setPlaying(false)
        setActiveIdx(-1)
      },
    })
    setPlaying(true)
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">PHONETIC ALPHABET</p>
          <h1 className="tool-h1">Spell any callsign in NATO words</h1>
          <p className="tool-sub">
            Type a call - it converts as you type, plays letter by letter, and shows the Morse underneath.
          </p>
        </header>

        <div className="card card--topbar">
          <div className="card__pad speller-pad">
            <div className="speller-top">
              <div className="speller-input">
                <p className="cq-demo__label mono">
                  CALLSIGN SPELLER <span className="cq-demo__meta">REAL-TIME TRANSLATION</span>
                </p>
                <label className="calc-input-label mono" htmlFor="cs-input">
                  YOUR CALLSIGN
                </label>
                <input
                  id="cs-input"
                  className="input input--mono"
                  autoComplete="off"
                  placeholder="W1ABC"
                  value={cs.value}
                  {...cs.imeProps}
                />
                <p className="input-hint mono">Converts as you type.</p>
                <p className="speller-demo mono">Try W1ABC - Whiskey One Alfa Bravo Charlie</p>
              </div>
              <div className="speller-saved">
                {!savedOpen ? (
                  <GateFlow
                    label="Save your frequent callsigns"
                    tier="BASIC"
                    eyebrow="SAVED CALLSIGNS"
                    title="Saved callsigns take Basic"
                    sentence="Basic keeps the callsigns you spell most - one tap loads them into the speller."
                    cta="See Basic"
                    signin="Have Basic already? Sign in"
                  />
                ) : null}
                <p className="mono speller-slots">0 SLOTS ACTIVE</p>
              </div>
            </div>

            {chars.length ? (
              <div className="cs-result">
                <p className="cs-result__label mono">YOUR CALL SPELLED OUT</p>
                <div className="cs-chips">
                  {chars.map((ch, i) => (
                    <div key={i} className={`cs-chip ${activeIdx === i ? 'cs-chip--on' : ''}`}>
                      <button
                        type="button"
                        className="cs-chip__play mono"
                        aria-label={`Play ${ch}`}
                        onClick={() => playChar(ch, i)}
                      >
                        ▶
                      </button>
                      <p className="cs-chip__ch mono">{ch}</p>
                      <p className="cs-chip__word">{NATO_MAP[ch]}</p>
                      <p className="cs-chip__morse mono">{MORSE[ch] ?? ''}</p>
                    </div>
                  ))}
                </div>
                <div className="cs-actions">
                  <button
                    type="button"
                    className={`btn ${playing ? 'btn--outline' : 'btn--primary'} btn--sm`}
                    onClick={playAll}
                  >
                    ▶ Play the whole call
                  </button>
                  <div className="speed-switch mono">
                    <span className="speed-label">SPEED:</span>
                    {(['SLOW', 'NORMAL', 'FAST'] as PlaySpeed[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`speed-chip ${speed === s ? 'speed-chip--on' : ''}`}
                        onClick={() => setSpeed(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="signin-hint mono">Remember your callsign across devices - Sign in</p>
              </div>
            ) : null}
          </div>
        </div>

        <SectionHead title="THE FULL ALPHABET" />
        <div className="card card--topbar">
          <div className="card__pad">
            <div className="nato-quick">
              {NATO_LETTERS.map((l) => (
                <span key={l.ch} className="nato-quick__row mono">
                  {l.ch} {l.word}
                </span>
              ))}
            </div>
            <p className="chart-group mono">DIGITS</p>
            <div className="nato-quick">
              {NATO_DIGITS.map((d) => (
                <span key={d.ch} className="nato-quick__row mono">
                  {d.ch} {d.word}
                </span>
              ))}
            </div>
            <p className="table-note mono">{PHONETIC_FOOTNOTE}</p>
          </div>
        </div>

        <SectionHead title="WHEN TO SPELL" />
        <div className="spec-grid spec-grid--3">
          {NATO_SCENARIOS.map((s) => (
            <div key={s.title} className="spec-row">
              <p className="spec-row__k mono">{s.title}</p>
              <p className="spec-row__v">{s.body}</p>
            </div>
          ))}
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/chart/" className="tool-foot-link">
            Learn the Morse for each letter{' '}
            <span className="tool-foot-link__label">open the Chart →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Hear your call in Morse{' '}
            <span className="tool-foot-link__label">try the Translator →</span>
          </Link>
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Train the rhythm <span className="tool-foot-link__label">CW Trainer →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
