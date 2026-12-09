import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, GateFlow } from '../../components/ui/Tools'
import {
  BAND_PLAN,
  BAND_PLAN_LEGEND,
  BAND_PLAN_NOTES,
  FILTER_LINES,
  type BandClass,
  type BandPlanRow,
} from '../../data/band-plan'
import { faqJsonLd, useSEO } from '../../seo'

type Filter = 'ALL' | 'TECHNICIAN' | 'GENERAL' | 'EXTRA'

const CLASS_MAP: Record<Exclude<Filter, 'ALL'>, BandClass> = {
  TECHNICIAN: 'T',
  GENERAL: 'G',
  EXTRA: 'E',
}

function fmtMHz(v: number): string {
  return v >= 100 ? v.toFixed(0) : v % 1 === 0 ? v.toFixed(v < 10 ? 4 : 3).replace(/0+$/, '') : String(v)
}

/** 分段条内近似比例宽度（%）：按段 MHz 跨度占该行总跨度 */
function widthPct(row: BandPlanRow, lo: number, hi: number): number {
  const total = row.segments.reduce((a, s) => a + (s.hi - s.lo), 0)
  return ((hi - lo) / total) * 100
}

/* ---------- ARRL 业余频段全表（口径对齐 band-plan.ts / ham-bands.ts 冻结数据） ----------
 * 覆盖 160 m 至 23 cm 全部 16 个 US 业余频段：波段范围 + 三档 license class 权限要点。
 * 简化口径：FCC Part 97 完整分配含更多细节（见表格下方注释行）。
 */
interface ArrlBandRow {
  band: string
  range: string
  tech: string
  general: string
  extra: string
}

const ARRL_BAND_TABLE: ArrlBandRow[] = [
  { band: '160 m', range: '1.800 – 2.000 MHz', tech: '—', general: 'CW edge', extra: 'All modes' },
  {
    band: '80/75 m',
    range: '3.500 – 4.000 MHz',
    tech: 'CW/data 3.525–3.600 · 200 W',
    general: '3.500 – 3.800',
    extra: '3.800 – 4.000',
  },
  {
    band: '60 m',
    range: '5.3305 – 5.4035 MHz',
    tech: '5 channels · 100 W ERP · USB',
    general: 'Same 5 channels',
    extra: 'Same 5 channels',
  },
  {
    band: '40 m',
    range: '7.000 – 7.300 MHz',
    tech: 'CW/data 7.025–7.125 · 200 W',
    general: '7.125 – 7.175',
    extra: '7.175 – 7.300',
  },
  {
    band: '30 m',
    range: '10.100 – 10.150 MHz',
    tech: '—',
    general: 'CW/RTTY/data · 200 W',
    extra: 'CW/RTTY/data · 200 W',
  },
  {
    band: '20 m',
    range: '14.000 – 14.350 MHz',
    tech: 'CW/data 14.025–14.150 · 200 W',
    general: '14.150 – 14.225',
    extra: '14.225 – 14.350',
  },
  {
    band: '17 m',
    range: '18.068 – 18.168 MHz',
    tech: '—',
    general: 'All modes (WARC)',
    extra: 'All modes (WARC)',
  },
  {
    band: '15 m',
    range: '21.000 – 21.450 MHz',
    tech: 'CW/data 21.025–21.200 · 200 W',
    general: '21.200 – 21.275',
    extra: '21.275 – 21.450',
  },
  {
    band: '12 m',
    range: '24.890 – 24.990 MHz',
    tech: '—',
    general: 'All modes (WARC)',
    extra: 'All modes (WARC)',
  },
  {
    band: '10 m',
    range: '28.000 – 29.700 MHz',
    tech: '28.000 – 28.500 · 200 W',
    general: 'Full band · 1,500 W',
    extra: 'Full band · 1,500 W',
  },
  { band: '6 m', range: '50.000 – 54.000 MHz', tech: 'All modes', general: 'All modes', extra: 'All modes' },
  {
    band: '2 m',
    range: '144.000 – 148.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '1.25 m',
    range: '222.000 – 225.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '70 cm',
    range: '420.000 – 450.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '33 cm',
    range: '902.000 – 928.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
  {
    band: '23 cm',
    range: '1240.000 – 1300.000 MHz',
    tech: 'All modes',
    general: 'All modes',
    extra: 'All modes',
  },
]

/* ---------- 深读内链：各频段子页 + translator + technician exam ---------- */
const BAND_LINKS = [
  {
    href: '/ham-radio/frequencies/2-meter/',
    title: '2 Meters',
    body: 'Your first band — repeaters, simplex and nets across 144–148 MHz.',
  },
  {
    href: '/ham-radio/frequencies/70-centimeter/',
    title: '70 Centimeters',
    body: 'The wide UHF band — repeaters and the +5.0 MHz offset rule.',
  },
  {
    href: '/ham-radio/frequencies/10-meter/',
    title: '10 Meters',
    body: 'The Technician HF voice window at 28.300–28.500 MHz.',
  },
  {
    href: '/ham-radio/frequencies/6-meter/',
    title: '6 Meters',
    body: 'The magic band — every class, every mode, 50–54 MHz.',
  },
  {
    href: '/ham-radio/frequencies/60-meter/',
    title: '60 Meters',
    body: 'Five channelized USB channels at 100 W ERP — tune by channel.',
  },
  {
    href: '/morse-code/translator/',
    title: 'Morse Code Translator',
    body: 'Turn the HF CW windows into practice — text to Morse and back, with playback.',
  },
  {
    href: '/practice-exam/technician/',
    title: 'Technician Practice Exam',
    body: 'Band privileges are on the test — know them cold before exam day.',
  },
]

/* ---------- 页尾 FAQ（JSON-LD 单源：faqJsonLd 直接取本数据，不手抄） ---------- */
const BAND_FAQS: { q: string; a: string }[] = [
  {
    q: 'Which ham band is best?',
    a: 'There is no single best band. 2 meters is best for local repeaters and everyday chat, 20 meters is the workhorse for worldwide HF, and 10 meters turns into a DX band whenever the sun cooperates. Most hams settle on two or three favorites — the band deep dives below cover each one.',
  },
  {
    q: 'What frequencies can a Technician use?',
    a: 'Technicians get every band from 6 meters up — 6 m, 2 m, 1.25 m, 70 cm, 33 cm and 23 cm, all modes — plus 28.000–28.500 MHz on 10 m including SSB voice, CW and data windows on 80, 40, 20 and 15 meters, and the five 60 m channels at 100 W ERP.',
  },
  {
    q: 'What is the difference between the band plan and my license privileges?',
    a: 'Your license privileges are law: the FCC Part 97 allocations that say which frequencies each class may transmit on. The band plan is a voluntary map of customs inside those allocations — where modes and activities traditionally live. You must stay inside your privileges; the band plan keeps the bands orderly.',
  },
  {
    q: 'Which band should a new ham start on?',
    a: '2 meters. A handheld on the 146.520 MHz national calling frequency reaches local repeaters and simplex from day one — no HF antenna farm required.',
  },
  {
    q: 'Do higher license classes unlock every band?',
    a: 'General unlocks the HF phone bands — most of 80, 40, 20, 15, 17, 12 and 30 meters. Extra adds the top CW slivers, including most of 160 meters and the lowest band edges. Every class already holds 6 m and everything above it.',
  },
]

export function BandPlanPage() {
  useSEO('/ham-radio/band-plan/')
  const [filter, setFilter] = useState<Filter>('ALL')

  const lit = (classes: BandClass[]) => {
    if (filter === 'ALL') return true
    return classes.includes(CLASS_MAP[filter])
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND PLAN</p>
          <h1 className="tool-h1">US Ham Radio Band Plan</h1>
          <p className="tool-sub">
            Every US amateur band on one chart — segments by mode, license, and power. Pick your class to light up
            what&rsquo;s yours.
          </p>
        </header>

        {/* 直接回答段：ham radio bands 完整频段速览（首屏） */}
        <section className="bp-quick-answer">
          <h2>What are the ham radio bands?</h2>
          <p>
            The US amateur service has 16 bands, from 160 meters to 23 centimeters: 160 m (1.800–2.000 MHz), 80/75 m
            (3.500–4.000), 60 m (five channels at 5.3305–5.4035), 40 m (7.000–7.300), 30 m (10.100–10.150), 20 m
            (14.000–14.350), 17 m (18.068–18.168), 15 m (21.000–21.450), 12 m (24.890–24.990), 10 m (28.000–29.700),
            6 m (50.000–54.000), 2 m (144.000–148.000), 1.25 m (222.000–225.000), 70 cm (420.000–450.000), 33 cm
            (902.000–928.000) and 23 cm (1240.000–1300.000 MHz). Technicians hold every band from 6 m up plus HF CW
            windows and a 10 m voice slice — the full table below spells out each class. New to Morse? Try the{' '}
            <Link to="/morse-code/translator/">Morse code translator</Link> on the HF CW windows.
          </p>
        </section>

        <div className="bp-controls">
          <ChipGroup
            ariaLabel="License filter"
            options={[
              { key: 'ALL', label: 'ALL BANDS' },
              { key: 'TECHNICIAN', label: 'TECHNICIAN' },
              { key: 'GENERAL', label: 'GENERAL' },
              { key: 'EXTRA', label: 'EXTRA' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <ul className="bp-legend mono">
            {BAND_PLAN_LEGEND.map((l) => (
              <li key={l.key}>{l.label}</li>
            ))}
          </ul>
        </div>
        <p className="bp-filter-line">{FILTER_LINES[filter]}</p>

        <div className="card card--topbar">
          <div className="card__pad">
            <div className="bp-chart">
              {BAND_PLAN.map((row) => (
                <div key={row.band} className="bp-row">
                  <span className="bp-row__band mono">{row.band}</span>
                  <div className="bp-row__segs">
                    {row.segments.map((s, i) => (
                      <div
                        key={i}
                        className={`bp-seg mono ${lit(s.classes) ? 'bp-seg--lit' : 'bp-seg--dim'}`}
                        style={{ width: `${widthPct(row, s.lo, s.hi)}%` }}
                        title={`${fmtMHz(s.lo)} – ${fmtMHz(s.hi)} MHz · ${s.modes}`}
                      >
                        <span className="bp-seg__range">{fmtMHz(s.lo)}–{fmtMHz(s.hi)}</span>
                        <span className="bp-seg__modes">{s.modes}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <ul className="bp-notes">
              {BAND_PLAN_NOTES.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* ARRL 频段全表：波段范围 + license class 权限要点 */}
        <SectionHead title="THE FULL ARRL BAND TABLE — EVERY US AMATEUR BAND" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>RANGE (MHZ)</th>
                  <th>TECHNICIAN</th>
                  <th>GENERAL</th>
                  <th>EXTRA</th>
                </tr>
              </thead>
              <tbody>
                {ARRL_BAND_TABLE.map((r) => (
                  <tr key={r.band}>
                    <td className="mono">{r.band}</td>
                    <td className="mono">{r.range}</td>
                    <td>{r.tech}</td>
                    <td>{r.general}</td>
                    <td>{r.extra}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Simplified from the FCC Part 97 allocations and the ARRL band plan — full allocations include more
              detail. HF segments list where each class&apos;s phone and CW/data room sits; power caps are Technician
              200 W PEP on HF, 60 m 100 W ERP, and 1,500 W PEP otherwise.
            </p>
          </div>
        </div>

        <div className="bp-print-row">
          <GateFlow
            label="Print this chart"
            tier="BASIC"
            eyebrow="PRINTABLE CHART"
            title="Print takes Basic"
            sentence="Basic prints the full band plan as a clean wall chart PDF — every segment, both feet and meters, US Letter and A4."
            cta="Upgrade to Basic"
            signin="Have Basic already? Sign in"
          />
        </div>

        {/* 深读内链：各频段子页 + translator + technician exam */}
        <SectionHead title="BAND DEEP DIVES & NEXT STEPS" />
        <div className="deepdive-grid">
          {BAND_LINKS.map((n) => (
            <Link key={n.href} to={n.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <h2 className="deepdive-card__title">{n.title}</h2>
                <p className="deepdive-card__body">{n.body}</p>
                <span className="deepdive-card__cta mono">Go →</span>
              </div>
            </Link>
          ))}
        </div>

        <SectionHead title="BAND PLAN FAQ" />
        <div className="bp-faq-grid">
          {BAND_FAQS.map((f) => (
            <div key={f.q} className="bp-faq-item">
              <h2 className="bp-faq-item__q">{f.q}</h2>
              <p className="bp-faq-item__a">{f.a}</p>
            </div>
          ))}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd([{ items: BAND_FAQS }])) }}
        />

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/ham-radio/frequencies/" className="tool-foot-link">
            Just starting? Read Frequencies 101 <span className="tool-foot-link__label">Frequencies →</span>
          </Link>
          <Link to="/calculators/dipole/" className="tool-foot-link">
            Building an antenna for your segment? <span className="tool-foot-link__label">Dipole calculator →</span>
          </Link>
          <Link to="/practice-exam/technician/" className="tool-foot-link">
            Band privileges are on the exam <span className="tool-foot-link__label">Technician practice exam →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Practice the HF CW windows <span className="tool-foot-link__label">Morse code translator →</span>
          </Link>
        </footer>

        {filter === 'TECHNICIAN' ? (
          <div className="hub-bottom-bar">
            <p>Studying for a license? The bands open up the day you pass General.</p>
            <Link to="/practice-exam/general/" className="btn btn--outline btn--sm">
              Try a practice exam →
            </Link>
          </div>
        ) : null}
        {filter === 'ALL' ? (
          <div className="hub-bottom-bar">
            <p>Just starting? Frequencies 101 explains what all this means in plain English.</p>
            <Link to="/ham-radio/frequencies/" className="btn btn--outline btn--sm">
              Read Frequencies 101 →
            </Link>
          </div>
        ) : null}
      </div>
    </Layout>
  )
}
