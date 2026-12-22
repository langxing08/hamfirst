import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { JsonLd } from '../../components/JsonLd'
import { cw, MORSE, CHAR_LIST, textToMorse } from '../../lib/cw'
import { CW_ABBREVIATIONS } from '../../data/morse-ref'
import { useSEO } from '../../seo'

/**
 * Alphabet 索引页（重对准「morse code alphabet」）：工具（36 字符可点击发声表）置顶，
 * 答案放工具下方；此后按序 8 节——全表置顶 / 易混字符分组（H/S/U/V、B/D、K/M）/
 * 逐字符节奏口诀与记忆钩子 / 数字与标点怎么读 / SOS、CQ 等常用组合的节奏 /
 * 可打印的字符表 / 认完就练（→trainer）/ 字母表 FAQ。
 * 小标题与 trainer 页零重复；本页只管每个字符的码式、声音与记忆钩子，练法留在训练页。
 * 单源纪律：可见 FAQ 与 FAQPage JSON-LD 同出 FAQS；码表单源派生自 lib/cw 的 MORSE；
 * CQ 词条取自 data/morse-ref 冻结文案。/morse-code/alphabet/{ch}/ 详情页仍待 SEO 批次。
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

/** 易混字符分组（H/S/U/V、B/D、K/M）：the tell 一句讲清组内差别 */
const CONFUSABLE_GROUPS: { chars: string[]; tell: string }[] = [
  {
    chars: ['H', 'S', 'U', 'V'],
    tell: 'The dits ladder: H is four dits (....); S drops one (...); U trades the final dit for a dah (..-); V stacks one more dit in front of that dah (...-). Count the dits first, then listen for where the dah lands.',
  },
  {
    chars: ['B', 'D'],
    tell: 'Both open with the same dah: B is -.... (one dah, four dits) and D is -.. (one dah, two dits). The dah is identical — the tell is how many dits follow it.',
  },
  {
    chars: ['K', 'M'],
    tell: 'K is -.- — a dit caught between two dahs; M is -- — two dahs and nothing else. Hear a dit in the middle and it is K; two solid dahs back to back is M.',
  },
]

/** 逐字符节奏口诀：CAPS 音节=dah、小写音节=dit；hook 为一句记忆钩子（含经典 chant） */
const MNEMONICS: { ch: string; say: string; hook: string }[] = [
  { ch: 'A', say: 'di-DAH', hook: 'One of each element, dit first — the pattern that opens the alphabet.' },
  { ch: 'B', say: 'BOO-hoo-hoo-hoo', hook: 'One shout and three whimpers — in B the dah always leads.' },
  { ch: 'C', say: 'CO-ca-CO-la', hook: 'The classic chant; hum it a few times and the alternating rhythm never leaves.' },
  { ch: 'D', say: 'DOG-did-it', hook: 'One long step and two short — the dog did it and ran off.' },
  { ch: 'E', say: 'dit', hook: 'A single tap: the shortest morse code character, matching E’s place as the most common letter in English.' },
  { ch: 'F', say: 'di-di-DAH-dit', hook: 'Two dits, a dah, a dit — the exact mirror of L, so learn the pair together.' },
  { ch: 'G', say: 'DAH-DAH-dit', hook: 'Two dahs and a trailing dit — picture Q losing its final element.' },
  { ch: 'H', say: 'di-di-di-dit', hook: 'Four even dits at the top of the dits ladder: one more than S, two more than I.' },
  { ch: 'I', say: 'di-dit', hook: 'Two dits — the shared core sitting inside both S (...) and H (....).' },
  { ch: 'J', say: 'di-DAH-DAH-DAH', hook: 'One dit leading the longest dah run in the alphabet — a comet with a long tail.' },
  { ch: 'K', say: 'DAH-di-DAH', hook: 'A dit caught between two dahs; on the air it means “go ahead”, and the rhythm knocks like a fist on a door.' },
  { ch: 'L', say: 'di-DAH-di-dit', hook: 'Dit, dah, then two dits — F’s mirror image, the middle dah the only difference.' },
  { ch: 'M', say: 'DAH-DAH', hook: 'Two dahs and nothing else — K with the middle dit removed.' },
  { ch: 'N', say: 'DAH-dit', hook: 'A’s mirror: dah first, dit second — the two one-dah letters face opposite ways.' },
  { ch: 'O', say: 'DAH-DAH-DAH', hook: 'Three steady dahs — the deep middle beat of SOS.' },
  { ch: 'P', say: 'di-DAH-DAH-dit', hook: 'A dit, two dahs, a dit — symmetric around the middle, easy to feel as a wave.' },
  { ch: 'Q', say: 'GOD-save-the-QUEEN', hook: 'The old chant maps one-to-one onto dah-dah-dit-dah — say it once and Q is yours.' },
  { ch: 'R', say: 'di-DAH-dit', hook: 'A small rocking rhythm; on the air it means “received”.' },
  { ch: 'S', say: 'di-di-dit', hook: 'Three quick dits — the first and last beats of SOS.' },
  { ch: 'T', say: 'DAH', hook: 'One dah — the shortest dah-only character, paired with E (dit) at the two extremes.' },
  { ch: 'U', say: 'di-di-DAH', hook: 'Two dits rising into a dah — the stress lands at the end, like “u-ni-FORM”.' },
  { ch: 'V', say: 'di-di-di-DAH', hook: 'Beethoven’s Fifth — the “V for Victory” rhythm that opened WWII broadcasts.' },
  { ch: 'W', say: 'di-DAH-DAH', hook: 'One dit, then two dahs — A with an extra dah bolted on the end.' },
  { ch: 'X', say: 'DAH-di-di-DAH', hook: 'Dah, two dits, dah — bookended by dahs and perfectly symmetric.' },
  { ch: 'Y', say: 'YAN-kee-DOO-dle', hook: 'The chant lands exactly on dah-dit-dah-dah — K carrying one more dah.' },
  { ch: 'Z', say: 'DAH-DAH-di-dit', hook: 'Two dahs rolling into two dits — the reverse shape of Q’s opening.' },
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

/** FAQ 单源：可见问答与 FAQPage JSON-LD 都从这里派生（问题全部限字母表域，不碰训练页问题） */
const FAQS: Faq[] = [
  {
    q: 'What is the morse code alphabet?',
    a: 'The morse code alphabet is the International Morse Code character set (ITU-R M.1677): 26 morse code letters and 10 digits, each with a unique pattern of dits and dahs, plus a handful of punctuation marks and prosigns. The complete clickable table — all 36 characters, each with audio — sits at the top of this page.',
  },
  {
    q: 'How do I learn the morse code alphabet?',
    a: 'Learn each character as a sound rather than dots on paper: click through the table above until the patterns feel familiar, borrow the rhythm chants and memory hooks for the stubborn ones, and then check yourself by ear in the trainer. Most people can recognize the whole alphabet within a few weeks of short daily sessions.',
    to: '/morse-code/trainer/',
    toLabel: 'Drill the alphabet by ear — CW Trainer',
  },
  {
    q: 'How many morse code characters are there?',
    a: '36 alphanumeric characters: 26 letters and 10 digits. Around them sit a few punctuation marks and a short list of prosigns, so the working set a ham operator ever needs stays under about 45 — and every one of the 36 core morse code characters is on this page with its audio.',
  },
  {
    q: 'What is SOS in Morse code?',
    a: `SOS is ${MORSE.S} ${MORSE.O} ${MORSE.S} — three dits, three dahs, three dits. It is sent as one unbroken symbol, with no pause between the letters, and it has been the international distress call since 1906.`,
    to: '/morse-code/chart/',
    toLabel: 'See every pattern on the full chart',
  },
  {
    q: 'What does CQ mean in Morse code?',
    a: `CQ (${MORSE.C} ${MORSE.Q}) means “${CQ_ENTRY?.meaning ?? 'Calling any station'}” — a general call to anyone listening on the frequency, usually sent three times in a row (CQ CQ CQ). Any station may answer with K, which means “go ahead”.`,
  },
  {
    q: 'How do you read morse code numbers?',
    a: 'Every digit is exactly five elements, and the pattern is symmetric: 1 is .----, 2 is ..---, 3 is ...--, 4 is ....-, 5 is ..... — then it flips: 6 is -...., 7 is --..., 8 is ---.., 9 is ----., 0 is -----. Count the dits; everything that isn’t a dit is a dah.',
  },
  {
    q: 'What is the morse code abc?',
    a: '“Morse code abc” is how most people start the alphabet: A is .- (dit-dah), B is -... (dah-dit-dit-dit), C is -.-. (dah-dit-dah-dit). There is no separate ABC code — those are simply the first three letters of the same International Morse Code alphabet shown above, and all 26 letters follow the same dot-and-dash system.',
    to: '/morse-code/chart/',
    toLabel: 'See the full chart on one page',
  },
  {
    q: 'Which morse code letters get mixed up the most?',
    a: 'The near-twins: H/S/U/V (the dits ladder), B/D (one dah followed by four dits versus two) and K/M (a dit between two dahs versus two dahs alone). The confusable-groups table above lays each pair side by side, and hearing the members back to back is what separates them for good.',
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
  useSEO('/morse-code/alphabet/', {
    description:
      'The morse code alphabet: all 26 letters and 10 digits with click-to-hear audio, rhythm chants, memory hooks and a printable chart — learn it by ear.',
  })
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
            Every morse code letter and digit with its dot-dash pattern — click any character to hear it.
          </p>
        </header>

        {/* ============ 工具置顶：36 字符可点击发声 + 一键跳训练页 ============ */}
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chart-group mono">CLICK ANY CHARACTER — IT PLAYS ITS DOT-DASH AUDIO</p>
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
            <div className="trans-actions">
              <Link to="/morse-code/trainer/" className="btn btn--primary btn--sm">
                Recognize them all? Drill them by ear — CW Trainer
              </Link>
            </div>
          </div>
        </div>

        {/* ============ 1. 全表置顶：26 字母+10 数字可点击发声 ============ */}
        <SectionHead title="THE MORSE CODE ALPHABET UP TOP: 26 LETTERS + 10 DIGITS, CLICK TO HEAR" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Here is the direct answer: the morse code alphabet gives each of the 26 morse code letters a
              unique pattern of dits (short marks, written as dots) and dahs (long marks, written as dashes)
              — {DIRECT_ANSWER}. The same table carries all 10 morse code digits, and nothing on it is
              decorative: every character above is live, and clicking one plays its exact dot-dash rhythm at
              12 WPM, the usual slow-operator speed. This is the complete International Morse Code alphabet
              as standardized by ITU-R M.1677 — the same 36 morse code characters hams copy on the air — so
              what you hear here is what a real station sends.
            </p>
          </div>
        </div>

        {/* ============ 2. 易混字符分组：H/S/U/V、B/D、K/M ============ */}
        <SectionHead title="CONFUSABLE CHARACTER GROUPS: H/S/U/V, B/D, K/M" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Some morse code characters are near-twins, and they are why beginners misread whole words.
              Learn them as groups rather than as isolated letters and the confusion disappears: each group
              below shares one shape, and a single listening detail — the tell — separates its members.
              Play each character back to back until the difference is obvious.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>GROUP</th>
                  <th>PATTERNS</th>
                  <th>THE TELL</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {CONFUSABLE_GROUPS.map((g) => (
                  <tr key={g.chars[0]}>
                    <td className="mono">{g.chars.join(' / ')}</td>
                    <td className="mono">{g.chars.map((ch) => MORSE[ch]).join(' · ')}</td>
                    <td>{g.tell}</td>
                    <td>
                      {g.chars.map((ch, i) => (
                        <span key={ch}>
                          {i > 0 ? ' ' : ''}
                          <button
                            type="button"
                            className="row-play mono"
                            aria-label={`Play ${ch}`}
                            onClick={() => play(ch)}
                          >
                            ▶
                          </button>
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ============ 3. 逐字符节奏口诀与记忆钩子 ============ */}
        <SectionHead title="A RHYTHM CHANT AND MEMORY HOOK FOR EVERY CHARACTER" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Written patterns are hard to remember; spoken rhythms are not. Say each pattern out loud with
              dahs as long syllables and dits as short ones — in the SAY IT AS column below, CAPITALS are
              dahs and lowercase is dits — and the sound attaches itself to the letter. Some chants are old
              radio classics, some are plain rhythm readings, but every morse code character in the
              alphabet has one. Press ▶ on any row to check the chant against the real audio.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>CHARACTER</th>
                  <th>PATTERN</th>
                  <th>SAY IT AS</th>
                  <th>MEMORY HOOK</th>
                  <th aria-label="Play" />
                </tr>
              </thead>
              <tbody>
                {MNEMONICS.map((m) => (
                  <tr key={m.ch}>
                    <td className="mono">{m.ch}</td>
                    <td className="mono">{MORSE[m.ch]}</td>
                    <td className="mono">{m.say}</td>
                    <td>{m.hook}</td>
                    <td>
                      <button
                        type="button"
                        className="row-play mono"
                        aria-label={`Play ${m.ch}`}
                        onClick={() => play(m.ch)}
                      >
                        ▶
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note">
              Chants are scaffolding, not the destination. Once a hook has done its job, drop the words and
              let the pure sound carry the letter — the aim is to hear V and feel the Beethoven rhythm
              without translating anything.
            </p>
          </div>
        </div>

        {/* ============ 4. 数字与标点怎么读 ============ */}
        <SectionHead title="HOW TO READ THE DIGITS AND PUNCTUATION" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The digits are the most regular corner of the morse code alphabet: every one is exactly five
              elements long, and the set is symmetric. 1 through 5 lead with dits, 6 through 0 lead with
              dahs, and each digit mirrors the one paired with it across the middle of the run. To read any
              digit, count the dits and notice which end they sit on — everything that is not a dit is a
              dah. Press ▶ to hear any digit or mark from the tables below.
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
            <p>
              Punctuation is where the five-element rule breaks — the period alone runs six elements — and
              in ham CW it appears sparingly. A question mark turns a statement into a query on the air,
              the BT sign (sent alone as =) marks a new paragraph, and the slash splits fractions and
              compound expressions into separate characters.
            </p>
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

        {/* ============ 5. SOS、CQ 等常用组合的节奏 ============ */}
        <SectionHead title="THE RHYTHM OF SOS, CQ AND OTHER COMMON COMBOS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              A few combinations are so frequent they carry rhythms of their own. SOS is three dits, three
              dahs, three dits sent as one unbroken symbol — no letter gaps — which is exactly why it cuts
              through noise so cleanly. CQ ({MORSE.C} {MORSE.Q}) is the general call that opens almost
              every contact, usually sent three times in a row with full word gaps between. The rest of the
              table is everyday on-air shorthand; each word keeps the letter rhythm of the morse code
              characters you already know from the alphabet above.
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

        {/* ============ 6. 可打印的字符表 ============ */}
        <SectionHead title="A PRINTABLE MORSE CODE CHARACTER TABLE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              This page is built for screens and speakers — every morse code character plays its audio on
              click. For paper, use the printable chart: the same International Morse Code characters —
              every morse code letter, digit, punctuation mark and prosign — arranged in a clean print
              layout that survives a black-and-white printer. Print it from the browser and pin it to the
              shack wall. Treat the paper copy as reference, not as the way to learn: the sounds live in
              the clickable table at the top of this page, and the printed chart just keeps the written
              shapes honest.
            </p>
            <div className="trans-actions">
              <Link to="/morse-code/chart/" className="btn btn--outline btn--sm">
                Open the printable chart
              </Link>
            </div>
          </div>
        </div>

        {/* ============ 7. 认完就练：与训练页的衔接 ============ */}
        <SectionHead title="RECOGNIZE THE CHARACTERS? NEXT STOP: THE TRAINER" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Recognizing all 36 morse code characters on this page is step one of learning the morse code
              alphabet; the finish line is hearing any character and knowing it instantly. That part
              happens by ear, and the CW trainer one click away is built for exactly it: hidden characters
              play at full speed, you pick what you heard, and every answer is scored on the spot — with
              SINGLE LETTERS, WORDS and QSO PHRASES modes waiting once the table above feels familiar.
            </p>
            <div className="trans-actions">
              <Link to="/morse-code/trainer/" className="btn btn--primary btn--sm">
                Drill the alphabet by ear — CW Trainer
              </Link>
            </div>
            <p className="table-note">
              Whole words and sentences are a different skill: the{' '}
              <Link to="/morse-code/translator/">translator</Link> converts full text to Morse and back
              while you read along.
            </p>
          </div>
        </div>

        {/* ============ 8. 字母表 FAQ ============ */}
        <SectionHead title="MORSE CODE ALPHABET FAQ" />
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

        <SectionHead title="MORE MORSE CODE PAGES" />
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
