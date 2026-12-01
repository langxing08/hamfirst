import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { JsonLd } from '../../components/JsonLd'
import { cw, MORSE, CHAR_LIST } from '../../lib/cw'
import { CW_ABBREVIATIONS } from '../../data/morse-ref'
import { useSEO } from '../../seo'

/**
 * Alphabet 索引页（36 字符可点读；每字符详情页属 SEO 批次，本页先承担入口，
 * 不虚构详情内容）。/morse-code/alphabet/{ch}/ 详情页待 SEO 批次补齐。
 * 增长批次：首屏直接回答（26 字母完整对照，单源派生自 lib/cw 的 MORSE）、
 * 真实 FAQ（可见问答与 FAQPage JSON-LD 同出一组 FAQS，不手抄两份）、
 * chart/learn/translator 相关词内链；CQ 词条取自 data/morse-ref。
 */

const LETTERS = CHAR_LIST.slice(0, 26)
const DIGITS = CHAR_LIST.slice(26)

/** 直接回答正文：完整 26 字母对照一行文本（精选摘要用），单源派生自 MORSE */
const DIRECT_ANSWER = LETTERS.map((ch) => `${ch} = ${MORSE[ch]}`).join(' · ')

const CQ_ENTRY = CW_ABBREVIATIONS.find((a) => a.word === 'CQ')

interface Faq {
  q: string
  a: string
  /** 可选的相关词内链：渲染在答案末尾 */
  to?: string
  toLabel?: string
}

/** FAQ 单源：可见问答与 FAQPage JSON-LD 都从这里派生 */
const FAQS: Faq[] = [
  {
    q: 'How do I learn the Morse code alphabet?',
    a: 'Learn it as sound, not as a chart: hear each letter’s rhythm at full target speed, and add a new letter only after you copy the old ones at 90% accuracy (the Koch method). Fifteen to twenty minutes a day gets most people through all 26 letters in 4–8 weeks.',
    to: '/morse-code/learn/',
    toLabel: 'Read the full how-to-learn guide',
  },
  {
    q: 'What is SOS in Morse code?',
    a: `SOS is ${MORSE.S} ${MORSE.O} ${MORSE.S} — three dots, three dashes, three dots. It is sent as one unbroken symbol, with no pause between the letters, and it has been the international distress call since 1906.`,
    to: '/morse-code/chart/',
    toLabel: 'See every pattern on the full chart',
  },
  {
    q: 'What does CQ mean in Morse code?',
    a: `CQ (${MORSE.C} ${MORSE.Q}) means “${CQ_ENTRY?.meaning ?? 'Calling any station'}” — a general call to anyone listening on the frequency, usually sent three times in a row (CQ CQ CQ). Any station may answer with K, which means “go ahead”.`,
  },
  {
    q: 'How do I translate text into Morse code?',
    a: 'Type or paste your text and every letter and digit converts to its dot-dash pattern instantly — then play it as sound or copy the code. To read Morse back into English, switch to MORSE TO TEXT and paste the dots and dashes.',
    to: '/morse-code/translator/',
    toLabel: 'Open the translator',
  },
]

/** FAQPage JSON-LD：由同一 FAQS 数组派生（R9.3 单源纪律，不抄两份文案） */
const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
}

export function AlphabetIndexPage() {
  useSEO('/morse-code/alphabet/')
  const handle = useRef<{ stop(): void } | null>(null)
  const play = (ch: string) => {
    handle.current?.stop()
    handle.current = cw.play({ text: ch, wpm: 12 })
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">Morse Code Alphabet</h1>
          <p className="tool-sub">
            A to Z and 0 to 9 — every character with its sound. Click any character to hear it.
          </p>
        </header>

        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">QUICK ANSWER</p>
            <p>
              The Morse code alphabet gives each of the 26 letters a unique pattern of dots and dashes:{' '}
              {DIRECT_ANSWER}. Click any letter below to hear its rhythm.
            </p>
          </div>
        </div>

        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">LETTERS</p>
            <div className="chart-grid">
              {LETTERS.map((ch) => (
                <button key={ch} type="button" className="chart-cell" onClick={() => play(ch)}>
                  <span className="chart-cell__ch mono">{ch}</span>
                  <span className="chart-cell__code mono">{MORSE[ch]}</span>
                  <span className="chart-cell__play" aria-hidden="true">▶</span>
                </button>
              ))}
            </div>
            <p className="chart-group mono">DIGITS</p>
            <div className="chart-grid">
              {DIGITS.map((ch) => (
                <button key={ch} type="button" className="chart-cell" onClick={() => play(ch)}>
                  <span className="chart-cell__ch mono">{ch}</span>
                  <span className="chart-cell__code mono">{MORSE[ch]}</span>
                  <span className="chart-cell__play" aria-hidden="true">▶</span>
                </button>
              ))}
            </div>
            <p className="chart-standard mono">International Morse Code (ITU-R M.1677)</p>
            <p className="chart-ratio mono">Dot = 1 unit, dash = 3 units</p>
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
        <JsonLd id="faq" data={FAQ_JSON_LD} />

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/chart/" className="tool-foot-link">
            Every pattern on one printable page{' '}
            <span className="tool-foot-link__label">Morse Code Chart →</span>
          </Link>
          <Link to="/morse-code/learn/" className="tool-foot-link">
            The method that works <span className="tool-foot-link__label">How to Learn Morse Code →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Turn any text into dots and dashes{' '}
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Practice by ear <span className="tool-foot-link__label">CW Trainer →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
