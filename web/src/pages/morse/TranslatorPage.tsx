import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { MonoTabs, SectionHead } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, textToMorse, morseToText } from '../../lib/cw'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO, faqJsonLd } from '../../seo'

/** 默认示例输入（task_start 判定基准：输入偏离默认值即视为用户开始用工具） */
const DEFAULT_TEXT = 'HELLO FROM K1ABC'
const DEFAULT_MORSE = '.... . .-.. .-.. ---'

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
    q: 'What is a Morse code translator?',
    a: 'A Morse code translator converts plain text into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse code back into readable text. This page does both: switch between the TEXT TO MORSE and MORSE TO TEXT tabs.',
    to: '/morse-code/alphabet/',
    toLabel: 'Browse every letter and its pattern',
  },
  {
    q: 'Is this Morse code translator free?',
    a: 'Yes. Translating text, hearing it played as audio, copying the code and making a share link all work free with no account. When you want structured ear drills instead of one-off translations, the CW Trainer is the next step.',
    to: '/morse-code/trainer/',
    toLabel: 'Open the CW Trainer',
  },
  {
    q: 'How do I convert text to Morse code?',
    a: 'Type or paste your message in the TEXT TO MORSE tab. Every letter, digit and basic punctuation mark converts instantly to its dot-dash pattern, with word breaks shown as a slash. Press Play to hear it at your chosen speed, or Copy to grab the code.',
    to: '/morse-code/chart/',
    toLabel: 'See the full pattern chart',
  },
  {
    q: 'How do I translate Morse code back to English?',
    a: 'Switch to the MORSE TO TEXT tab and paste the dots and dashes — separate letters with a space and words with a slash (/). The English text appears instantly, and the built-in screen key lets you tap new code in by hand.',
  },
  {
    q: 'How do I learn Morse code?',
    a: 'Learn it as sound, not as a table of dots and dashes: hear each character at full target speed, and add a new letter only after you copy the old ones cleanly — the Koch method. Fifteen to twenty minutes a day gets most people through the alphabet in 4–8 weeks.',
    to: '/morse-code/learn/',
    toLabel: 'Read the full how-to-learn guide',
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
            Type any text and hear it as Morse. Or paste dots and dashes and read them back as text.
          </p>
        </header>

        <section className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">QUICK ANSWER</p>
            <p>
              A <b>morse code translator</b> converts plain English into Morse code — every letter and digit
              becomes its dot-and-dash pattern — and turns Morse back into readable text. This free translator
              works both ways: type text to see and hear it in Morse at any speed, or paste dots and dashes to
              read the message as English.
            </p>
          </div>
        </section>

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
            <div className="trans-grid">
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
            <div className="trans-grid">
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

        <SectionHead title="FAQ" />
        <div className="card card--topbar">
          <div className="card__pad">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3>{f.q}</h3>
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

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            <span className="tool-foot-link__label">Practice this in the Trainer →</span>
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
          <Link to="/ham-radio/band-plan/" className="tool-foot-link">
            Where CW lives on the bands{' '}
            <span className="tool-foot-link__label">US Ham Radio Band Plan →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
