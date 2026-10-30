import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { cw, MORSE, CHAR_LIST } from '../../lib/cw'
import { useSEO } from '../../seo'

/**
 * Alphabet 索引页（36 字符可点读；每字符详情页属 SEO 批次，本页先承担入口，
 * 不虚构详情内容）。/morse-code/alphabet/{ch}/ 详情页待 SEO 批次补齐。
 */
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
            <p className="chart-group mono">LETTERS</p>
            <div className="chart-grid">
              {CHAR_LIST.slice(0, 26).map((ch) => (
                <button key={ch} type="button" className="chart-cell" onClick={() => play(ch)}>
                  <span className="chart-cell__ch mono">{ch}</span>
                  <span className="chart-cell__code mono">{MORSE[ch]}</span>
                  <span className="chart-cell__play" aria-hidden="true">▶</span>
                </button>
              ))}
            </div>
            <p className="chart-group mono">DIGITS</p>
            <div className="chart-grid">
              {CHAR_LIST.slice(26).map((ch) => (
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

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/chart/" className="tool-foot-link">
            The full wall chart <span className="tool-foot-link__label">Morse Code Chart →</span>
          </Link>
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            <span className="tool-foot-link__label">CW Trainer →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
