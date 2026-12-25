import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, TierBadge } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, MORSE } from '../../lib/cw'
import { trackToolEvent } from '../../lib/analytics'
import { faqJsonLd, useSEO } from '../../seo'
import { JsonLd } from '../../components/JsonLd'

type DrillMode = 'LETTERS' | 'WORDS' | 'QSO' | 'CUSTOM'

const WORDS = ['CQ', 'DE', 'TNX', '73', 'RIG', 'WX', 'OM', 'YL']
const QSO_PHRASES = ['CQ CQ CQ DE', 'QTH', 'RST 599', 'TU 73', 'SK']

/**
 * FAQ 单源（Trainer 页重对准 morse code practice）：可见 FAQ 区块与 FAQPage
 * JSON-LD 共用此数组（经 seo.ts faqJsonLd() 派生），不手抄两份文案。
 */
const FAQS: { q: string; a: string }[] = [
  {
    q: 'How do I start morse code practice?',
    a: 'Set the trainer to SINGLE LETTERS at 12–15 WPM character speed with Farnsworth spacing on, run 15 focused minutes, and add the WORDS and QSO PHRASES modes once single characters feel instant. Every pick is graded on the spot, so you always know whether a character is truly learned or needs one more day.',
  },
  {
    q: 'What is the best way to practice Morse code?',
    a: 'Listen-and-answer drills: play a character at full speed, pick or write what you heard, and check yourself instantly — exactly how this trainer runs. Copying by ear from day one builds real receiving speed far faster than re-reading a code chart, and mixing letters with words and QSO phrases keeps practice honest.',
  },
  {
    q: 'How long does it take to learn Morse code?',
    a: 'With about 15 minutes of daily morse code practice, most learners recognize every letter within a few weeks and copy plain-language words within a few months. Steady short sessions beat long cramming, and speed keeps climbing for years after that.',
  },
  {
    q: 'What WPM should I start morse code practice at?',
    a: 'Around 12–15 WPM character speed with Farnsworth spacing on. Each letter plays at full speed so you learn its true sound, while the stretched pauses leave you time to think. Drop the pause as your reflexes catch up, then raise the character speed.',
  },
  {
    q: 'Do I still need Morse code for a ham radio license?',
    a: 'No US license exam tests it anymore, but CW stays a working mode on every HF band. If your goal is ham radio, learn morse code online with a listen-and-answer trainer like this one before your first contact — the QSO PHRASES mode drills the fragments you’ll actually send on air, from your first CQ to the closing 73.',
  },
  {
    q: 'Is this morse code trainer free?',
    a: 'Yes. Single letters, words, QSO phrases and custom strings all run free on this page, including the speed and Farnsworth controls — no account or download needed to start your first drill.',
  },
]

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
  // 重对准「morse code practice」：覆盖 SEO_ROUTES 默认 title/description（本页文案唯一出处）
  useSEO('/morse-code/trainer/', {
    title: 'Morse Code Practice — Free Online CW Trainer | HamFirst',
    description:
      'Morse code practice that builds real copy speed — hear a character, pick what you heard, know instantly. Free online trainer with Farnsworth spacing, 5–25 WPM.',
  })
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
          <h1 className="tool-h1">Morse Code Practice</h1>
          <p className="tool-sub">
            Hear a sound, pick what you heard, know instantly — morse code practice online at 5–25 WPM with
            Farnsworth spacing, starting right below.
          </p>
        </header>

        <div className="trainer-grid" id="trainer">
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

        <SectionHead title="THE TRAINER AT THE TOP: THREE MODES" />
        <section className="card">
          <div className="card__pad">
            <h2>The morse code trainer at the top of this page: single characters, words and QSO phrases</h2>
            <p className="farns-note">
              Everything on this page hangs off one tool. The morse code trainer pinned above runs three drill
              modes: SINGLE LETTERS plays one hidden character at a time, WORDS plays short ham words like CQ
              and TNX, and QSO PHRASES plays the real fragments a CW contact is built from. All three run the
              same loop — hear the audio, pick what you heard, get graded instantly — with your session score
              and last eight answers kept beside the drill. A CUSTOM chip adds any string you paste, one
              character at a time. Speed is a 5–25 WPM slider and Farnsworth spacing is one switch: each letter
              plays at full character speed while the pauses stretch. It all runs in your browser — morse code
              practice online, nothing to install and no account to make.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => document.getElementById('trainer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              ↑ Open the trainer — start a drill
            </button>
          </div>
        </section>
        <SectionHead title="HOW TO PRACTICE MORSE CODE" />
        <section className="card">
          <div className="card__pad">
            <h2>How to practice morse code in 15 minutes a day</h2>
            <p className="farns-note">
              A daily 15-minute block beats an occasional hour. Split it: five minutes reviewing characters you
              already know at full speed, five minutes on the one or two new characters you&rsquo;re adding, and
              five minutes copying words or QSO phrases. Run the whole block in the trainer on this page with
              Farnsworth spacing on, and protect the streak — the consolidation happens between sessions, not
              during them.
            </p>
          </div>
        </section>
        <section className="card">
          <div className="card__pad">
            <h2>Character speed and Farnsworth spacing: how to pair them</h2>
            <p className="farns-note">
              Set character speed to 12–15 WPM and leave Farnsworth spacing on. Every letter then plays at its
              true rhythm while the stretched pauses leave you time to think. Once your accuracy climbs past
              90%, shrink the pause first; raise the character speed only after normal spacing feels
              comfortable. The WPM slider and Farnsworth switch beside the drill control exactly these two
              numbers.
            </p>
          </div>
        </section>
        <section className="card">
          <div className="card__pad">
            <h2>The order that works: single characters, then words, then QSO phrases</h2>
            <p className="farns-note">
              Drill in three stages. First, single characters in confusable clusters — H/S/U/V, B/D, K/M — until
              each is an instant reflex. Second, short words like CQ, TNX and RIG, where letters run together
              and you learn to hear shapes instead of spellings. Third, QSO phrases — &ldquo;CQ CQ CQ DE&rdquo;,
              RST 599, TU 73 — the actual building blocks of a contact. Switch between the SINGLE LETTERS, WORDS
              and QSO PHRASES modes at the top of this page as you advance.
            </p>
          </div>
        </section>
        <section className="card">
          <div className="card__pad">
            <h2>Head copy: morse code listening practice without pen and paper</h2>
            <p className="farns-note">
              Resist writing. Copying by hand caps your speed at whatever you can scribble and keeps you
              translating letter by letter. Head copy — hearing a character or word and knowing it instantly,
              no pencil — is the skill that scales. The listen-and-answer drills here are morse code listening
              practice in exactly that form: hear it, pick what you heard, get instant feedback, and nothing
              ever leaves your head.
            </p>
          </div>
        </section>
        <section className="card">
          <div className="card__pad">
            <h2>Stuck? Common mistakes and how to fix them</h2>
            <p className="farns-note">
              Four habits stall most learners: counting dots and dashes instead of hearing the rhythm (drill at
              full character speed until each sound is one shape); peeking at the chart mid-drill (hide it);
              adding new letters before the old ones are at 90% (stay one extra week); and practicing
              slowed-down characters (use Farnsworth spacing instead). Hit a plateau for days? That&rsquo;s
              normal — keep the daily morse practice going and accuracy jumps on its own.
            </p>
          </div>
        </section>
        <section className="card">
          <div className="card__pad">
            <h2>How good is good enough for on-air and the exam?</h2>
            <p className="farns-note">
              Give yourself a morse code practice test: run a five-minute session of mixed words and QSO phrases
              at your target speed. If you&rsquo;re above 90% correct and the misses are near-misses rather than
              blanks, you&rsquo;re ready to copy real signals on the air. US license exams have no Morse
              requirement anymore — but the skill is what makes CW contacts fun, so most operators keep an
              occasional practice test as a benchmark long after licensing.
            </p>
          </div>
        </section>


        <SectionHead title="MORSE CODE PRACTICE FAQ" />
        <div className="card">
          <div className="card__pad">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="drill-q">{f.q}</h3>
                <p className="farns-note">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
        <JsonLd id="trainer-faq" data={faqJsonLd([{ items: FAQS }])} />

        <SectionHead title="KEEP DRILLING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/learn/" className="tool-foot-link">
            New to the characters? <span className="tool-foot-link__label">Learn Morse Code Step by Step →</span>
          </Link>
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
