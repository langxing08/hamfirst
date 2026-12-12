import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { BAND_PLAN } from '../../data/band-plan'
import { CQ_TABLE } from '../../data/morse-ref'
import { useSEO } from '../../seo'

/**
 * /morse-code/radio/ — 指南页「Morse Code Radio」（增长批次 2026-12-12）。
 * 主题三块：① 摩斯在无线电上怎么收发（on/off keying、CW 音调、首个 QSO 的七段脚本）
 * ② 用什么波段（Technician HF CW 窗口 —— 数值单源派生自 data/band-plan.ts 的
 * BAND_PLAN 冻结表，页面不手抄数值）③ 新手怎么开始（先练耳、再上台）。
 * 词簇独立（morse code radio），竞品只讲概念 —— 本页当场接站内 trainer 练耳导流。
 * 内链：hub=/morse-code/；siblings=/morse-code/trainer/、/morse-code/translator/、
 * /morse-code/abbreviations/。零新样式：全部复用 page--tool / card / spec-table /
 * deepdive-card / tool-foot-link 既有类，色值一律走 tokens.css 变量。
 */

/** Technician HF CW 窗口：BAND_PLAN 中 classes 含 T 且 modes 含 CW 的段（单源派生） */
const TECH_CW_ROWS = BAND_PLAN.flatMap((row) =>
  row.segments
    .filter((s) => s.classes.includes('T') && s.modes.includes('CW'))
    .map((s) => ({
      band: row.band,
      range: `${s.lo.toFixed(3)} – ${s.hi.toFixed(3)} MHz`,
      modes: s.modes.replace(' · T', ''),
    })),
)

export function RadioPage() {
  useSEO('/morse-code/radio/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE — GUIDE</p>
          <h1 className="tool-h1">Morse Code Radio</h1>
          <p className="tool-sub">
            How Morse code travels by radio: keyed on and off, heard as a tone, copied by ear — which
            ham bands carry CW, what a first contact sounds like, and how a beginner goes from the
            trainer to the air.
          </p>
        </header>

        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">QUICK ANSWER</p>
            <p>
              <b>Morse code radio</b> is CW — continuous wave. The transmitter&rsquo;s carrier is
              switched on and off in dot-and-dash patterns with a key, and the receiver turns those
              interruptions back into a steady tone you copy by ear. It runs on the HF bands below
              30 MHz, where a fraction of the power voice needs still crosses an ocean — which is why
              CW keeps working when conditions get poor.
            </p>
          </div>
        </div>

        {/* —— 1 · 收发方法 —— */}
        <SectionHead title="HOW IT'S SENT AND RECEIVED" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">ON / OFF KEYING</p>
            <p>
              Sending is brutally simple: press the key and the carrier comes on, release and it goes
              silent. Dots are short presses, dashes are three times as long — a rhythm, not a drawing.
              On the receiving side the radio beats the carrier against an oscillator, so every ON
              interval arrives as a steady tone (most operators pick 600–800 Hz). That is the whole
              trick: your ears learn the rhythm of each character, and speed becomes a feeling instead
              of a lookup table.
            </p>
            <p className="chart-group mono">THE FIRST-CONTACT SCRIPT</p>
            <p>
              Every CW conversation follows the same short script. This call is all you need for a
              first QSO — build yours and hear it played on the{' '}
              <Link to="/morse-code/abbreviations/">abbreviations page</Link>:
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>WORD</th>
                  <th>WHAT IT DOES</th>
                </tr>
              </thead>
              <tbody>
                {CQ_TABLE.map((r) => (
                  <tr key={r.word}>
                    <td className="mono">{r.word === '{CALL}' ? 'YOUR CALL' : r.word}</td>
                    <td>{r.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note">
              After the call: trade signal reports (RST 599 is a perfect signal), name and QTH, then 73
              and SK to close. The full shorthand — every abbreviation and Q-code — lives on the{' '}
              <Link to="/morse-code/abbreviations/">CW abbreviations &amp; Q-codes page</Link>.
            </p>
          </div>
        </div>

        {/* —— 2 · 波段选择 —— */}
        <SectionHead title="WHICH BANDS CARRY CW" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Most Morse lives on HF, below 30 MHz, where the ionosphere bends signals far past line of
              sight. Each band has its own personality: 40 meters runs around the clock, 20 meters is
              the worldwide day-and-evening workhorse, 15 meters shines in daylight, and 10 meters
              becomes a DX highway whenever the sun cooperates. A Technician license already includes a
              CW window on every one of them — these are the frequencies:
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>CW WINDOW (TECHNICIAN)</th>
                  <th>MODE</th>
                </tr>
              </thead>
              <tbody>
                {TECH_CW_ROWS.map((r) => (
                  <tr key={r.band}>
                    <td className="mono">{r.band}</td>
                    <td className="mono">{r.range}</td>
                    <td>{r.modes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note">
              Derived from the US band plan. Higher classes add more room — all of 30 meters
              (10.100–10.150 MHz) for General and up, plus the 160-meter edge. The complete chart lives
              on the <Link to="/ham-radio/band-plan/">US Ham Radio Band Plan</Link>.
            </p>
          </div>
        </div>

        {/* —— 练耳导流：站内 trainer / translator —— */}
        <SectionHead title="TRAIN YOUR EAR FIRST" />
        <div className="deepdive-grid">
          <Link to="/morse-code/trainer/" className="card deepdive-card card--topbar">
            <div className="card__pad">
              <p className="deepdive-card__eyebrow mono">CW TRAINER — FREE</p>
              <h2 className="deepdive-card__title">Copy your first characters right now</h2>
              <p className="deepdive-card__body">
                On the air nobody shows you the dots and dashes — a rhythm plays and you write the
                letter. The trainer drills exactly that: hear a character, pick what you heard, know
                instantly. Start at 12–15 WPM with Farnsworth spacing, 15 minutes a day, and the band
                windows above start making sense.
              </p>
              <span className="deepdive-card__cta mono">Open the CW Trainer →</span>
            </div>
          </Link>
          <Link to="/morse-code/translator/" className="card deepdive-card card--topbar">
            <div className="card__pad">
              <p className="deepdive-card__eyebrow mono">TRANSLATOR</p>
              <h2 className="deepdive-card__title">Decode what you copied</h2>
              <p className="deepdive-card__body">
                Paste dots and dashes to read the message back as English, or turn your own text into
                code first — handy for checking a string before you ever send it on the air.
              </p>
              <span className="deepdive-card__cta mono">Open the Translator →</span>
            </div>
          </Link>
        </div>

        {/* —— 3 · 新手起步 —— */}
        <SectionHead title="HOW TO START" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">FIVE STEPS, 15 MINUTES A DAY</p>
            <ol>
              <li>
                <b>Learn the characters as sound.</b> Use the{' '}
                <Link to="/morse-code/trainer/">CW Trainer</Link>, two letters at a time at full
                speed — the Koch method — and add the next pair only after you copy the old ones
                cleanly.
              </li>
              <li>
                <b>Pick up the shorthand.</b> CQ, DE, RST, QTH, 73 — the working vocabulary of every
                contact is on the <Link to="/morse-code/abbreviations/">abbreviations page</Link>,
                where you can also build and play your first call.
              </li>
              <li>
                <b>Listen before you transmit.</b> Tune into the windows above and just copy. If the
                frequency sounds dead, send QRL? first — it asks whether the frequency is busy.
              </li>
              <li>
                <b>Answer before you call.</b> Answering someone else&rsquo;s CQ is easier than
                attracting your own: their call, RST 599, your name, your state, 73 — done in two
                minutes.
              </li>
              <li>
                <b>Keep the daily 15 minutes.</b> Short sessions beat marathons; and when a code string
                has you stuck, the <Link to="/morse-code/translator/">translator</Link> reads dots and
                dashes back as English so you can check your copy.
              </li>
            </ol>
            <p>
              Everything above lives on one hub: the <Link to="/morse-code/">Morse Code hub</Link>{' '}
              gathers the trainer, chart, alphabet, translator and abbreviations in one place.
            </p>
          </div>
        </div>

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/morse-code/trainer/" className="tool-foot-link">
            Drill the ear part every day <span className="tool-foot-link__label">CW Trainer →</span>
          </Link>
          <Link to="/morse-code/abbreviations/" className="tool-foot-link">
            CQ, QTH, 73 — the full on-air shorthand{' '}
            <span className="tool-foot-link__label">CW Abbreviations &amp; Q-Codes →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Turn text into code and back{' '}
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
          <Link to="/morse-code/" className="tool-foot-link">
            Every Morse code tool and guide on one page{' '}
            <span className="tool-foot-link__label">Morse Code Hub →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
