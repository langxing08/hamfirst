/**
 * /morse-code/learn/ — 教程页「How to Learn CW」。
 * 归属核查（R8.11 任务项 3）：URL 真源 moshuai-ham-site-structure-v1.md 明确
 * /morse-code/learn/ 为独立教程页（how-to/for-beginners 变体族），且 R8-v1 冻结稿
 * （frontend-src/dist/morse-code/learn，R8-v1c 墨帅核验通过）已有整页冻结文案 ——
 * 故选择「建页」而非把 hub 链接改指 trainer；文案逐字保留。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { Button } from '../../components/ui/Button'
import { useSEO } from '../../seo'

const TRAPS = [
  'Counting dots instead of hearing rhythm',
  'Practicing below 15 WPM character speed',
  'Adding a new letter before 90% on the old ones',
  'Looking up charts mid-copy',
]

export function LearnPage() {
  useSEO('/morse-code/learn/')
  return (
    <Layout>
      <div className="page--doc">
        <header className="doc-hero">
          <p className="eyebrow-tag mono">MORSE CODE — GUIDE</p>
          <h1 className="doc-h1">How to Learn Morse Code</h1>
          <p className="doc-sub">
            The method that works, the habits that don't, and what the plateau weeks actually mean.
          </p>
        </header>

        <div className="learn-grid">
          <div className="learn-stack">
            <section className="card card--topbar learn-card">
              <div className="card__pad">
                <h2>Learn it as sound, from day one</h2>
                <p>
                  Morse is a language of rhythm, not a table of dots and dashes. If you memorize “A = dot-dash”
                  with your eyes, you will translate letter by letter at 5 WPM forever. Hear <b>di-dah</b>, say{' '}
                  <b>di-dah</b>, and let your ears own it.
                </p>
              </div>
            </section>
            <section className="card card--topbar learn-card">
              <div className="card__pad">
                <h2>The Koch method</h2>
                <p>
                  Ludwig Koch's finding: start with two characters at <b>full target speed</b>, and only add the
                  next character once you copy 90% cleanly. You never practice slow code, so you never hit the
                  speed plateau. Our <Link to="/morse-code/trainer/">trainer</Link> does exactly this.
                </p>
              </div>
            </section>
            <section className="card card--topbar learn-card">
              <div className="card__pad">
                <h2>15-20 minutes, every day</h2>
                <p>
                  Short daily sessions beat weekend marathons — the consolidation happens between sessions. Most
                  people finish the alphabet in 4-8 weeks at 20 minutes a day.
                </p>
              </div>
            </section>
            <section className="card card--topbar learn-card">
              <div className="card__pad">
                <h2>The plateau is the training</h2>
                <p>
                  Somewhere around lessons 10-15 your accuracy will stall for days. That is normal: the brain is
                  re-filing earlier letters into automatic reflexes. Don't restart, don't slow down. Push
                  through.
                </p>
              </div>
            </section>
            <section className="card card--topbar learn-card">
              <div className="card__pad">
                <h2>Then get on the air</h2>
                <p>
                  Copy real QSOs on 7.028-7.040 MHz or a slow-speed net. The{' '}
                  <Link to="/morse-code/alphabet/">alphabet pages</Link> and the{' '}
                  <Link to="/morse-code/chart/">chart</Link> stay useful as desk references — but the skill lives
                  in your ears.
                </p>
              </div>
            </section>
          </div>

          <aside className="doc-aside">
            <div className="card card--topbar doc-aside-card">
              <div className="card__pad">
                <p className="doc-aside-title mono">DO IT NOW</p>
                <h3>Trainer, lesson 1</h3>
                <p>Two letters, K and M, five groups. Five minutes.</p>
                <Button href="/morse-code/trainer/" variant="primary" small>
                  Start →
                </Button>
              </div>
            </div>
            <div className="card card--topbar doc-aside-card">
              <div className="card__pad">
                <p className="doc-aside-title mono">COMMON TRAPS</p>
                <ul className="doc-list">
                  {TRAPS.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </Layout>
  )
}
