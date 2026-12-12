import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { JsonLd } from '../../components/JsonLd'
import { cw, MORSE, CHAR_LIST, textToMorse } from '../../lib/cw'
import { CW_ABBREVIATIONS } from '../../data/morse-ref'
import { useSEO } from '../../seo'

/**
 * Alphabet 索引页（36 字符可点读；每字符详情页属 SEO 批次，本页先承担入口，
 * 不虚构详情内容）。/morse-code/alphabet/{ch}/ 详情页待 SEO 批次补齐。
 * 增长批次：首屏直接回答（26 字母完整对照，单源派生自 lib/cw 的 MORSE）、
 * 真实 FAQ（可见问答与 FAQPage JSON-LD 同出一组 FAQS，不手抄两份）、
 * chart/learn/translator 相关词内链；CQ 词条取自 data/morse-ref。
 * 增长批次 2：新增逐字母听音练习（→trainer）、数字 0-9 与标点对照、点划节奏与字母间隔、
 * 易混字母对照、SOS/CQ 与缩语（→abbreviations）五章，FAQ 扩 morse code abc / 数字读法两问；
 * 导流：练习器=逐字母听音练习，翻译器=整句互译对照。
 */

const LETTERS = CHAR_LIST.slice(0, 26)
const DIGITS = CHAR_LIST.slice(26)

/** 直接回答正文：完整 26 字母对照一行文本（精选摘要用），单源派生自 MORSE */
const DIRECT_ANSWER = LETTERS.map((ch) => `${ch} = ${MORSE[ch]}`).join(' · ')

const CQ_ENTRY = CW_ABBREVIATIONS.find((a) => a.word === 'CQ')

/** 标点对照（单源派生自 lib/cw 的 MORSE，页面不抄第二份码表） */
const PUNCT: string[] = ['.', ',', '?', '/', '=']

const PUNCT_MEANING: Record<string, string> = {
  '.': 'Period (full stop)',
  ',': 'Comma',
  '?': 'Question mark',
  '/': 'Slash — also breaks fractions',
  '=': 'BT — new paragraph, when sent alone',
}

/** 数字听读口诀：数出点，其余是划（1–5 点在前，6–0 划在前） */
function digitRead(code: string): string {
  const dits = code.split('').filter((el) => el === '.').length
  const dahs = 5 - dits
  const dit = (n: number) => `${n} dit${n === 1 ? '' : 's'}`
  const dah = (n: number) => `${n} dah${n === 1 ? '' : 's'}`
  return code.startsWith('.') ? `${dit(dits)} then ${dah(dahs)}` : `${dah(dahs)} then ${dit(dits)}`
}

/** 易混字母对照：近码成对练，the tell 一句讲清差别 */
const CONFUSABLE_PAIRS: { a: string; b: string; tip: string }[] = [
  {
    a: 'F',
    b: 'V',
    tip: 'The same three dits with one dah — listen for whether the dah comes first (F) or last (V).',
  },
  {
    a: 'D',
    b: 'U',
    tip: 'One dah and two dits in opposite order: dah first is D, dah last is U.',
  },
  {
    a: 'S',
    b: 'H',
    tip: 'Three dits versus four — count the dits, not the total length.',
  },
]

/** 常见组合：SOS 连发符号在正文注明；含义复用 data/morse-ref 冻结文案（单源纪律） */
const COMMON_COMBOS = ['SOS', 'CQ', 'TNX', '73', 'UR']

const abbrevMeaning = (word: string): string =>
  CW_ABBREVIATIONS.find((x) => x.word === word)?.meaning ?? word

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
  {
    q: 'What is the morse code abc?',
    a: '“Morse code abc” is how most people start the alphabet: A is .- (dit-dah), B is -... (dah-dit-dit-dit), C is -.-. (dah-dit-dah-dit). There is no separate ABC code — those are simply the first three letters of the same International Morse Code alphabet shown above, and all 26 letters follow the same dot-and-dash system.',
    to: '/morse-code/chart/',
    toLabel: 'See the full chart on one page',
  },
  {
    q: 'How do you read morse code numbers?',
    a: 'Every digit is exactly five elements, and the pattern is symmetric: 1 is .----, 2 is ..---, 3 is ...--, 4 is ....-, 5 is ..... — then it flips: 6 is -...., 7 is --..., 8 is ---.., 9 is ----., 0 is -----. Count the dits; everything that isn’t a dit is a dah.',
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

        {/* ============ 逐字母听音练习 → trainer ============ */}
        <SectionHead title="HEAR EVERY LETTER" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Reading the chart is step one — the morse code alphabet only sticks when every letter is a
              sound. In the CW Trainer’s SINGLE LETTERS mode, one hidden character plays at full speed, you
              pick what you heard, and you know instantly. Run the same morse code letters you see above
              until the reflex, not the chart, does the work.
            </p>
            <div className="trans-actions">
              <Link to="/morse-code/trainer/" className="btn btn--primary btn--sm">
                Drill letters by ear — CW Trainer
              </Link>
            </div>
            <p className="table-note">
              Whole words and sentences are a different skill: the{' '}
              <Link to="/morse-code/translator/">translator</Link> converts full text to Morse and back
              while you read along.
            </p>
          </div>
        </div>

        {/* ============ 数字 0-9 与标点对照 ============ */}
        <SectionHead title="NUMBERS 0–9 AND PUNCTUATION" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Morse code numbers all run exactly five elements — count the dits, everything else is a dah,
              and the pattern flips at 6. Press ▶ to hear any digit or mark.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>DIGIT</th>
                  <th>MORSE</th>
                  <th>HOW TO HEAR IT</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {DIGITS.map((ch) => (
                  <tr key={ch}>
                    <td className="mono">{ch}</td>
                    <td className="mono">{MORSE[ch]}</td>
                    <td>{digitRead(MORSE[ch] ?? '')}</td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${ch}`}
                        onClick={() => play(ch)}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="chart-group mono">PUNCTUATION</p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>MARK</th>
                  <th>MORSE</th>
                  <th>MEANING</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {PUNCT.map((ch) => (
                  <tr key={ch}>
                    <td className="mono">{ch}</td>
                    <td className="mono">{MORSE[ch]}</td>
                    <td>{PUNCT_MEANING[ch]}</td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${ch}`}
                        onClick={() => play(ch)}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ============ 点划节奏与字母间隔怎么听 ============ */}
        <SectionHead title="DITS, DAHS AND GAPS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>International Morse Code timing is all ratios of one unit — the length of a dit:</p>
            <ul>
              <li>A dit is 1 unit; a dah is 3 units — it sounds three times longer.</li>
              <li>The gap between the dots and dashes inside one letter is 1 unit.</li>
              <li>The gap between letters is 3 units — this is how your ear knows where a letter ends.</li>
              <li>The gap between words is 7 units; in written Morse it shows up as a slash ( / ).</li>
            </ul>
            <p>
              When letters seem to blur together, the letter gap is what you’re missing. Practice with
              Farnsworth spacing on: every character plays at full speed while the gaps stretch, and you
              tighten the pauses as your ear catches up — the trainer’s FARNSWORTH toggle does exactly this.
            </p>
          </div>
        </div>

        {/* ============ 易混字母对照 ============ */}
        <SectionHead title="EASY-TO-CONFUSE LETTERS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Every learner trips on the same near-twin patterns. Hear each pair back to back until the
              difference is obvious — the trainer deliberately drills these against each other for the same
              reason.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>PAIR</th>
                  <th>PATTERNS</th>
                  <th>THE TELL</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {CONFUSABLE_PAIRS.map((p) => (
                  <tr key={p.a}>
                    <td className="mono">
                      {p.a} / {p.b}
                    </td>
                    <td className="mono">
                      {MORSE[p.a]} · {MORSE[p.b]}
                    </td>
                    <td>{p.tip}</td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${p.a}`}
                        onClick={() => play(p.a)}
                      >
                        ▶
                      </button>{' '}
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${p.b}`}
                        onClick={() => play(p.b)}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ============ 常见组合 SOS/CQ 与缩语 → abbreviations ============ */}
        <SectionHead title="SOS, CQ AND COMMON COMBOS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The combinations you’ll meet first: SOS is sent as one unbroken symbol (
              {MORSE.S}
              {MORSE.O}
              {MORSE.S} — no letter gaps), and CQ ({MORSE.C} {MORSE.Q}) is the general call that opens
              almost every contact. The rest is the shorthand hams actually send.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>COMBO</th>
                  <th>MORSE</th>
                  <th>MEANING</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {COMMON_COMBOS.map((w) => (
                  <tr key={w}>
                    <td className="mono">{w}</td>
                    <td className="mono">{textToMorse(w)}</td>
                    <td>
                      {w === 'SOS' ? 'International distress call — one unbroken symbol' : abbrevMeaning(w)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${w}`}
                        onClick={() => play(w)}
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
