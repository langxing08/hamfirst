import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { MonoTabs } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, textToMorse, morseToText, MORSE, CHAR_LIST } from '../../lib/cw'
import { CW_ABBREVIATIONS, PROSIGNS } from '../../data/morse-ref'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO, faqJsonLd } from '../../seo'

/** 默认示例输入（task_start 判定基准：输入偏离默认值即视为用户开始用工具） */
const DEFAULT_TEXT = 'HELLO FROM K1ABC'
const DEFAULT_MORSE = '.... . .-.. .-.. ---'

/** 字母数字对照表：单源派生自 lib/cw 的 MORSE（页面不抄第二份码表） */
const LETTERS = CHAR_LIST.slice(0, 26)
const DIGITS = CHAR_LIST.slice(26)

/**
 * 常用短语对照（SOS / CQ / 73 等）：含义复用 data/morse-ref 冻结文案（单源纪律），
 * MORSE 列一律由 textToMorse 派生；SOS / SK 连发符号在 note 单独标注。
 */
interface Phrase {
  text: string
  meaning: string
  /** 连发符号（字母间不留间隔）补充说明 */
  note?: string
}

const abbrevMeaning = (word: string): string =>
  CW_ABBREVIATIONS.find((a) => a.word === word)?.meaning ?? word
const SK_SIGN = PROSIGNS.find((p) => p.sign === 'SK (VA)')

const PHRASES: Phrase[] = [
  { text: 'SOS', meaning: 'International distress call', note: 'sent as one unbroken symbol: ...---...' },
  { text: 'CQ', meaning: abbrevMeaning('CQ') },
  { text: '73', meaning: abbrevMeaning('73') },
  { text: 'TNX', meaning: abbrevMeaning('TNX') },
  { text: 'QTH', meaning: abbrevMeaning('QTH') },
  { text: 'RST 599', meaning: 'A perfect-signal report — Readability 5, Strength 9, Tone 9' },
  { text: 'TU', meaning: abbrevMeaning('TU') },
  {
    text: 'SK',
    meaning: SK_SIGN?.meaning ?? 'End of contact',
    note: SK_SIGN ? `sent as one unbroken symbol: ${SK_SIGN.morse}` : 'sent as one unbroken symbol',
  },
]

/** 听音练习池：与短语表同一组词（听声辨词） */
const EAR_POOL = PHRASES.map((p) => p.text)

/** FAQ 单源：可见问答与 FAQPage JSON-LD 同出一组（R9.3 纪律，不抄两份文案） */
interface Faq {
  q: string
  a: string
  /** 答案末尾的相关词内链 */
  to?: string
  toLabel?: string
}

const FAQS: Faq[] = [
  {
    q: 'What is a morse code translator?',
    a: 'A morse code translator converts plain text into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse code back into readable text. This page is that translator: type English in the TEXT TO MORSE tab to see and hear it, or paste dots and dashes in the MORSE TO TEXT tab to read the message.',
  },
  {
    q: 'How do I convert English text to Morse code?',
    a: 'Type or paste your message in the TEXT TO MORSE tab and the morse code translator converts every letter, digit and basic punctuation mark instantly as you type, with word breaks shown as a slash. Press Play to hear it at your chosen speed, or Copy to grab the code.',
    to: '/morse-code/chart/',
    toLabel: 'See every pattern on the printable chart',
  },
  {
    q: 'How do I translate Morse code back to English?',
    a: 'Switch to the MORSE TO TEXT tab and paste the dots and dashes — separate letters with a space and words with a slash (/). The translator turns them back into English instantly, and the built-in screen key lets you tap new code in by hand: a short tap sends a dot, a long hold sends a dash.',
  },
  {
    q: 'Which characters does the morse code translator recognize?',
    a: `The 26 letters, the digits 0–9 and the punctuation marks . , ? / =. Anything else is skipped, so a stray symbol never breaks the translation. SOS and SK are ordinary letters here — what makes them special on the air is that operators send each as one unbroken symbol; type SOS and press Play to hear the ${MORSE.S} ${MORSE.O} ${MORSE.S} run with no gap between letters.`,
  },
  {
    q: 'Is this morse code translator free?',
    a: 'Yes — this morse code translator is free: both translation directions, audio playback from 5 to 25 WPM, the click-to-hear character table, copying and the share link all work with no account needed.',
  },
  {
    q: 'How do I copy or share a translation?',
    a: 'Use the Copy button under the converter to grab the Morse (or the English, in MORSE TO TEXT mode), or Share link on the TEXT TO MORSE tab to copy a URL that reopens this page with your text already translated.',
  },
  {
    q: 'Where do I learn the alphabet itself?',
    a: 'That is what the alphabet page is for: every letter and digit with its pattern, the confusable pairs and the digit rhythms laid out for learning. This page is for translating a message, not studying the characters.',
    to: '/morse-code/alphabet/',
    toLabel: 'Browse the alphabet, one character at a time',
  },
]

/** FAQPage 结构化数据：由同一 FAQS 数组派生，不手抄第二份 */
const FAQ_JSON_LD = faqJsonLd([{ items: FAQS }])

export function TranslatorPage() {
  useSEO('/morse-code/translator/')
  const [tab, setTab] = useState<'T2M' | 'M2T'>('T2M')
  const [wpm, setWpm] = useState(12)
  const [farnsworth, setFarnsworth] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const handle = useRef<{ stop(): void } | null>(null)

  // 听音练习（听声辨词）：与短语表同一池
  const [earAnswer, setEarAnswer] = useState<string | null>(null)
  const [earPicked, setEarPicked] = useState<string | null>(null)
  const [earOk, setEarOk] = useState(0)
  const [earTotal, setEarTotal] = useState(0)

  useEffect(() => () => handle.current?.stop(), [])

  const text = useImeInput({
    clean: (v) => v.toUpperCase(),
    initialValue: DEFAULT_TEXT,
  })
  const morseIn = useImeInput({
    clean: (v) => v.replace(/[^.\-/ ]/g, ''),
    initialValue: DEFAULT_MORSE,
  })

  const outMorse = useMemo(() => textToMorse(text.value), [text.value])
  const outText = useMemo(() => morseToText(morseIn.value), [morseIn.value])

  const playTarget = tab === 'T2M' ? text.value : outText
  const copyTarget = tab === 'T2M' ? outMorse : outText

  // 漏斗埋点：首次改动输入 = task_start；改动后首次出非空结果 = task_complete（各至多一次）
  const startedRef = useRef(false)
  const completedRef = useRef(false)
  useEffect(() => {
    if (!startedRef.current && (text.value !== DEFAULT_TEXT || morseIn.value !== DEFAULT_MORSE)) {
      startedRef.current = true
      trackToolEvent('task_start', 'morse_translator')
    }
  }, [text.value, morseIn.value])
  useEffect(() => {
    if (startedRef.current && !completedRef.current && copyTarget) {
      completedRef.current = true
      trackToolEvent('task_complete', 'morse_translator')
    }
  }, [copyTarget])

  const play = () => {
    if (playing) {
      handle.current?.stop()
      setPlaying(false)
      return
    }
    if (!playTarget) return
    handle.current = cw.play({
      text: playTarget,
      wpm,
      farnsworth,
      onDone: () => setPlaying(false),
    })
    setPlaying(true)
  }

  const copy = async () => {
    // 漏斗埋点：复制翻译产物 = export
    trackToolEvent('export', 'morse_translator')
    try {
      await navigator.clipboard.writeText(copyTarget)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* 剪贴板不可用（http 环境）时静默 */
    }
  }

  /** 播放任一字符/短语（对照表、短语表、听音练习共用一个播放句柄） */
  const playPhrase = (t: string) => {
    handle.current?.stop()
    handle.current = cw.play({ text: t, wpm, farnsworth })
  }

  const nextEar = () => {
    const a = EAR_POOL[Math.floor(Math.random() * EAR_POOL.length)] ?? 'CQ'
    setEarAnswer(a)
    setEarPicked(null)
    playPhrase(a)
  }

  const chooseEar = (o: string) => {
    if (!earAnswer || earPicked !== null) return
    setEarPicked(o)
    setEarTotal((t) => t + 1)
    if (o === earAnswer) setEarOk((k) => k + 1)
  }

  /** 干扰项：答案 + 3 个同池短语，乱序出题 */
  const earOptions = useMemo(() => {
    if (!earAnswer) return []
    const pool = EAR_POOL.filter((p) => p !== earAnswer)
    const picks: string[] = []
    while (picks.length < 3 && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length)
      const [picked] = pool.splice(i, 1)
      if (picked) picks.push(picked)
    }
    return [earAnswer, ...picks].sort()
  }, [earAnswer])

  /** 屏幕电键：短按=点，长按(>250ms)=划 */
  const keyDownAt = useRef(0)
  const keySeq = useRef('')
  const [keyDisplay, setKeyDisplay] = useState('')
  const onKeyDown = () => {
    keyDownAt.current = Date.now()
  }
  const onKeyUp = () => {
    const dash = Date.now() - keyDownAt.current > 250
    keySeq.current += dash ? '-' : '.'
    setKeyDisplay(keySeq.current)
  }
  const commitKey = () => {
    const code = keySeq.current
    keySeq.current = ''
    setKeyDisplay('')
    if (!code) return
    const next = (morseIn.value ? morseIn.value.trim() + ' ' : '') + code
    morseIn.setValue(next)
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">Morse Code Translator</h1>
          <p className="tool-sub">
            Text ⇄ Morse instant conversion — play your translation at 12 WPM, click any letter to hear its
            pattern, then copy the code or share it as a link. Free, no account.
          </p>
        </header>

        <div className="chart-controls">
          <MonoTabs
            ariaLabel="Translator direction"
            tabs={[
              { key: 'T2M', label: 'TEXT TO MORSE' },
              { key: 'M2T', label: 'MORSE TO TEXT' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>

        {tab === 'T2M' ? (
          <>
            <div className="calc-grid">
              <div className="card card--topbar">
                <div className="card__pad">
                  <label className="calc-input-label mono" htmlFor="trans-text">
                    YOUR TEXT
                  </label>
                  <input
                    id="trans-text"
                    className="input input--mono"
                    autoComplete="off"
                    value={text.value}
                    {...text.imeProps}
                  />
                  <p className="input-error mono">Letters, digits and basic punctuation only.</p>
                </div>
              </div>
              <div className="card card--topbar">
                <div className="card__pad">
                  <p className="calc-input-label mono">MORSE CODE</p>
                  <p className="trans-out mono">{outMorse || '—'}</p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="calc-grid">
              <div className="card card--topbar">
                <div className="card__pad">
                  <label className="calc-input-label mono" htmlFor="trans-morse">
                    YOUR MORSE
                  </label>
                  <input
                    id="trans-morse"
                    className="input input--mono"
                    autoComplete="off"
                    value={morseIn.value}
                    {...morseIn.imeProps}
                  />
                  <div className="screen-key">
                    <p className="calc-input-label mono">SCREEN KEY</p>
                    <button
                      type="button"
                      className="screen-key__pad"
                      aria-label="Screen key: short tap dot, long hold dash"
                      onMouseDown={onKeyDown}
                      onMouseUp={() => {
                        onKeyUp()
                        commitKey()
                      }}
                      onTouchStart={onKeyDown}
                      onTouchEnd={() => {
                        onKeyUp()
                        commitKey()
                      }}
                    >
                      <span className="screen-key__dot" aria-hidden="true" />
                    </button>
                    <p className="mono screen-key__hint">Short tap = dot · long hold = dash</p>
                    {keyDisplay ? <p className="mono screen-key__live">{keyDisplay}</p> : null}
                  </div>
                </div>
              </div>
              <div className="card card--topbar">
                <div className="card__pad">
                  <p className="calc-input-label mono">TEXT</p>
                  <p className="trans-out trans-out--big mono">{outText || '—'}</p>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="trans-actions">
          <button type="button" className={`btn ${playing ? 'btn--outline' : 'btn--primary'}`} onClick={play}>
            {playing ? '■ Stop' : '▶ Play'}
          </button>
          <div className="speed-slider speed-slider--inline">
            <span className="mono speed-label">SPEED</span>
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
          <label className="switch-row switch-row--inline">
            <span className="calc-input-label mono">FARNSWORTH SPACING</span>
            <input type="checkbox" checked={farnsworth} onChange={(e) => setFarnsworth(e.target.checked)} />
          </label>
          <div className="trans-tools">
            <button type="button" className="btn btn--outline btn--sm" onClick={copy}>
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
            {tab === 'T2M' ? (
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  // 漏斗埋点：分享链接 = export
                  trackToolEvent('export', 'morse_translator')
                  const url = new URL(window.location.href)
                  url.searchParams.set('text', text.value)
                  void navigator.clipboard?.writeText(url.toString())
                }}
              >
                Share link
              </button>
            ) : null}
          </div>
        </div>

        <section className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">QUICK ANSWER</p>
            <p>
              A <b>morse code translator</b> converts text to Morse code and Morse code back to text in both
              directions as you type. This one plays your message at 12 WPM — with Farnsworth spacing if you
              want extra time between letters — lets you click any character in the chart to hear its
              dot-and-dash pattern on its own, and copies the result or shares it as a link in one tap. Free,
              no account.
            </p>
          </div>
        </section>

        <div className="sec-head">
          <h2 id="translator-overview" className="sec-head__title">
            Morse code translator: from text to dots and dashes
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              A morse code translator turns plain English into Morse code — every letter and digit becomes
              its own dot-and-dash pattern — and turns dots and dashes back into readable English. This page
              does both directions at once: the TEXT TO MORSE tab encodes what you type, and the MORSE TO
              TEXT tab decodes any code you paste, marking anything it cannot recognize so typos are easy to
              spot.
            </p>
            <p>
              Everything runs free in the browser, no account: the conversion is instant, playback is one
              button, and the result is one Copy or Share link away. Below the converter: which characters
              the tool recognizes, how dot-and-dash timing works (with HELLO as the worked example), how to
              read Morse back into English, and the questions people ask most.
            </p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-characters" className="sec-head__title">
            What the translator converts — letters, digits, punctuation
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The morse code translator accepts the 26 letters, the digits 0–9 and the punctuation marks
              period, comma, question mark, slash and equals (=, the BT break when sent alone). Anything
              else in your text is skipped, so a stray symbol never breaks the conversion. SOS and SK are
              ordinary letters here — what makes them distinctive on the air is rhythm, because operators
              send each as one unbroken symbol. Type SOS above and press Play to hear the three-dots,
              three-dashes run with no gap between letters.
            </p>
            <p>
              Every pattern below is exactly what this translator uses under the hood — click any character
              to hear it on its own.
            </p>
            <p className="chart-group mono">LETTERS</p>
            <div className="chart-grid">
              {LETTERS.map((ch) => (
                <button key={ch} type="button" className="chart-cell" onClick={() => playPhrase(ch)}>
                  <span className="chart-cell__ch mono">{ch}</span>
                  <span className="chart-cell__code mono">{MORSE[ch]}</span>
                  <span className="chart-cell__play" aria-hidden="true">▶</span>
                </button>
              ))}
            </div>
            <p className="chart-group mono">DIGITS</p>
            <div className="chart-grid">
              {DIGITS.map((ch) => (
                <button key={ch} type="button" className="chart-cell" onClick={() => playPhrase(ch)}>
                  <span className="chart-cell__ch mono">{ch}</span>
                  <span className="chart-cell__code mono">{MORSE[ch]}</span>
                  <span className="chart-cell__play" aria-hidden="true">▶</span>
                </button>
              ))}
            </div>
            <p className="chart-standard mono">International Morse Code (ITU-R M.1677)</p>
            <p className="chart-ratio mono">
              Dot = 1 unit · dash = 3 units · letters separated by a space · words by a slash
            </p>
            <p className="table-note">
              Need it on paper?{' '}
              <Link to="/morse-code/chart/">Every pattern the morse code translator uses</Link> is on the
              printable chart — sized for the shack wall.
            </p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-rhythm" className="sec-head__title">
            The rhythm of a message: dots, dashes and gaps
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Morse timing is all ratios of one unit — the length of a dot. A dash is 3 units, the gap
              between the dots and dashes inside one letter is 1 unit, the gap between letters is 3 units,
              and the gap between words is 7 units — which written Morse shows as a slash (/).
            </p>
            <p>
              Take HELLO: the translator renders it as{' '}
              <span className="mono">{textToMorse('HELLO')}</span>. H is four dots, E is a single dot — the
              shortest letter in the alphabet — L is dit-dah-dit-dit, twice over, and O is three dashes.
              Press Play with Farnsworth spacing on: every letter keeps its full-speed rhythm while the gaps
              between letters stretch, and that stretched gap is what your ear eventually uses to hear where
              one letter ends and the next begins.
            </p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-playback" className="sec-head__title">
            Play it back: 12 WPM, Farnsworth spacing and per-letter audio
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Playback is where a translation becomes Morse you can send. The speed slider above the tool
              sits at 12 WPM — the standard comfortable pace — and the Farnsworth switch stretches the gaps
              between letters while every character keeps its full-speed rhythm; per-letter audio is one tap
              away on any ▶ button in the chart or this table. Real on-air traffic is full of shorthand: CQ,
              73, QTH and RST 599 go out as tight, run-together strings because both sides already know what
              is coming, and every saved unit is time off the contact. Translate any phrase above, then
              press ▶ here to hear it at your current speed ({wpm} WPM) and notice how a phrase you have
              heard before snaps into place even at plain spacing.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>PHRASE</th>
                  <th>MORSE</th>
                  <th>MEANING</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {PHRASES.map((p) => (
                  <tr key={p.text}>
                    <td className="mono">{p.text}</td>
                    <td className="mono">{textToMorse(p.text)}</td>
                    <td>
                      {p.meaning}
                      {p.note ? <span className="table-note"> — {p.note}</span> : null}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${p.text}`}
                        onClick={(e) => {
                          e.preventDefault()
                          playPhrase(p.text)
                        }}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note">
              The full shorthand — all 28 abbreviations and 16 Q-codes — lives on the{' '}
              <Link to="/morse-code/abbreviations/">CW abbreviations &amp; Q-codes page</Link>.
            </p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-reading-back" className="sec-head__title">
            Reading Morse back into English: slashes, spacing and word breaks
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Reading Morse back into English runs the same converter in reverse: paste dots and dashes into
              the MORSE TO TEXT tab, separating letters with a single space and words with a slash (/) — the
              slash is how written Morse marks the seven-unit word break. The English appears instantly, and
              any pattern the translator does not recognize shows as # so a typo is easy to spot.
            </p>
            <p>
              No code to paste? Tap the built-in screen key in that tab: a short tap sends a dot, a long hold
              sends a dash, and each group you key is appended to the input and translated as you go.
            </p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-faq" className="sec-head__title">
            Morse code translator FAQ
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            {FAQS.map((f, i) => (
              <div key={f.q}>
                <h3 id={`translator-faq-${i + 1}`}>{f.q}</h3>
                <p>
                  {f.a}
                  {f.to && f.toLabel ? (
                    <>
                      {' '}
                      <Link to={f.to}>{f.toLabel}</Link>.
                    </>
                  ) : null}
                </p>
              </div>
            ))}
          </div>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }} />

        <div className="sec-head">
          <h2 id="translator-first-contact" className="sec-head__title">
            From first translation to first contact
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Morse hasn&apos;t been tested since 2007 — the license exam is written multiple-choice, built
              from the published NCVEC question pools. Translating here is a head start on the CW segments
              of the bands; the exam itself is three steps: pick your level, study the pool, pass. Warm up
              with free practice questions — no account needed.
            </p>
            <div className="trans-actions">
              <Link to="/practice-exam/technician/" className="btn btn--primary btn--sm">
                Technician practice exam
              </Link>
              <Link to="/practice-exam/general/" className="btn btn--outline btn--sm">
                General practice exam
              </Link>
              <Link to="/practice-exam/extra/" className="btn btn--outline btn--sm">
                Extra practice exam
              </Link>
            </div>
            <p className="gate-note mono">FREE PRACTICE QUESTIONS · NO ACCOUNT NEEDED</p>
          </div>
        </div>

        <div className="sec-head">
          <h2 id="translator-trainer" className="sec-head__title">
            Try the morse code trainer next
          </h2>
          <span className="sec-head__rule" aria-hidden="true" />
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The morse code translator shows you the code and plays it; the morse code trainer teaches your
              ear to copy it without looking at the screen. Try the drill below — one hidden phrase plays and
              your only job is to say what you heard — then keep going with Koch-method pacing, from single
              letters to whole QSO phrases.
            </p>
            <p>One hidden phrase per round — listen, then pick what you heard.</p>
            {!earAnswer ? (
              <div className="trainer-idle">
                <p>Every phrase from the shorthand table is fair game.</p>
                <button type="button" className="btn btn--primary btn--sm" onClick={nextEar}>
                  Start ear practice
                </button>
              </div>
            ) : (
              <>
                <div className="quiz-listen">
                  <p className="quiz-listen__label mono">LISTEN</p>
                  <button
                    type="button"
                    className="quiz-play"
                    onClick={() => {
                      if (earAnswer) playPhrase(earAnswer)
                    }}
                    aria-label="Play"
                  >
                    ▶
                  </button>
                  <span className="mono">{earPicked !== null ? 'Play again' : 'Play'}</span>
                </div>
                <p className="drill-q">What did you hear?</p>
                <div className="ear-opts">
                  {earOptions.map((o) => {
                    const isAnswer = o === earAnswer
                    const chosen = earPicked === o
                    const done = earPicked !== null
                    return (
                      <button
                        key={o}
                        type="button"
                        className={`ear-opt ${done && isAnswer ? 'ear-opt--ok' : ''} ${
                          chosen && !isAnswer ? 'ear-opt--no' : ''
                        }`}
                        onClick={() => chooseEar(o)}
                        disabled={done}
                      >
                        {o}
                        {done && isAnswer ? <span className="ear-opt__mark">✓</span> : null}
                        {chosen && !isAnswer ? <span className="ear-opt__mark">✕</span> : null}
                      </button>
                    )
                  })}
                </div>
                {earPicked !== null && earAnswer ? (
                  <div className="drill-feedback">
                    <p className={`drill-feedback__line ${earPicked === earAnswer ? 'ok' : 'no'}`}>
                      {earPicked === earAnswer
                        ? `Correct. ${earAnswer} = ${textToMorse(earAnswer)}`
                        : `${earPicked} — it was ${earAnswer} (${textToMorse(earAnswer)})`}
                    </p>
                    <button type="button" className="btn btn--primary btn--sm" onClick={nextEar}>
                      Next phrase
                    </button>
                    <p className="ear-count mono">
                      THIS ROUND — {earOk} OF {earTotal}
                    </p>
                  </div>
                ) : null}
                <p className="table-note">
                  Want the structured version? The <Link to="/morse-code/trainer/">morse code trainer</Link>{' '}
                  runs the same drill character by character with Koch-method pacing.
                </p>
              </>
            )}
          </div>
        </div>
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Practice by ear in the morse code trainer{' '}
            <span className="tool-foot-link__label">Morse code trainer →</span>
          </Link>
          <Link to="/morse-code/learn/" className="tool-foot-link">
            The method that works <span className="tool-foot-link__label">How to Learn Morse Code →</span>
          </Link>
          <Link to="/morse-code/alphabet/" className="tool-foot-link">
            Every character, one page each{' '}
            <span className="tool-foot-link__label">Morse Code Alphabet →</span>
          </Link>
          <Link to="/morse-code/chart/" className="tool-foot-link">
            Every pattern on a printable page{' '}
            <span className="tool-foot-link__label">Morse Code Chart →</span>
          </Link>
          <Link to="/morse-code/abbreviations/" className="tool-foot-link">
            CQ, QTH, 73 — the full shorthand{' '}
            <span className="tool-foot-link__label">CW Abbreviations →</span>
          </Link>
          <Link to="/ham-radio/band-plan/" className="tool-foot-link">
            Where CW lives on the bands{' '}
            <span className="tool-foot-link__label">US Ham Radio Band Plan →</span>
          </Link>
          <Link to="/study/how-to-get-a-ham-radio-license/" className="tool-foot-link">
            From tools to a callsign{' '}
            <span className="tool-foot-link__label">How to Get a Ham Radio License →</span>
          </Link>
          <Link to="/study/ham-radio-hobby/" className="tool-foot-link">
            Curious what the hobby is? Start at the beginning{' '}
            <span className="tool-foot-link__label">Ham Radio Hobby Guide →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
