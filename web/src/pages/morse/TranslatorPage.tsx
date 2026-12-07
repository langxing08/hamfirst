import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { MonoTabs, SectionHead } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import { cw, textToMorse, morseToText } from '../../lib/cw'
import { trackToolEvent } from '../../lib/analytics'
import { useSEO } from '../../seo'

/** 默认示例输入（task_start 判定基准：输入偏离默认值即视为用户开始用工具） */
const DEFAULT_TEXT = 'HELLO FROM K1ABC'
const DEFAULT_MORSE = '.... . .-.. .-.. ---'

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

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            <span className="tool-foot-link__label">Practice this in the Trainer →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
