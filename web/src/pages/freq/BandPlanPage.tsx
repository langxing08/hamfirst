import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, GateFlow } from '../../components/ui/Tools'
import {
  ARRL_BAND_TABLE,
  BAND_ANSWERS,
  BAND_FAQS,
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

/* ---------- 深读内链：新指南页 + 各频段子页 + translator + technician exam ---------- */
const BAND_LINKS = [
  {
    href: '/study/ham-radio-license-test/',
    title: 'Ham Radio License Test Guide',
    body: 'The exam that lights up this chart — process, fees for all three levels, and how to study.',
  },
  {
    href: '/study/ham-radio-hobby/',
    title: 'The Ham Radio Hobby',
    body: 'Brand new to amateur radio? What it is, what hams do on the air, and how to start — in plain English.',
  },
  {
    href: '/study/how-to-get-a-ham-radio-license/',
    title: 'How to Get a Ham Radio License',
    body: 'Seven steps from FRN to first call sign — the plain-English starting point.',
  },
  {
    href: '/morse-code/trainer/',
    title: 'CW Trainer',
    body: 'Random groups and timed sessions at your target WPM — build copy speed for the HF CW windows.',
  },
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
          <h1 className="tool-h1">Ham Radio Bands — The Complete US Band Plan</h1>
          <p className="tool-sub">
            Ham radio bands are the 16 slices of spectrum the FCC allocates to US amateurs, from 160 meters to 23
            centimeters. The full chart is below — pick your license class to light up what&rsquo;s yours.
          </p>
        </header>

        {/* 直接回答段：ham radio bands 完整频段速览（首屏直答） */}
        <section className="bp-quick-answer">
          <h2>What are the ham radio bands?</h2>
          <p>
            The US amateur service has 16 bands, from 160 meters to 23 centimeters: 160 m (1.800–2.000 MHz), 80/75 m
            (3.500–4.000), 60 m (five channels at 5.3305–5.4035), 40 m (7.000–7.300), 30 m (10.100–10.150), 20 m
            (14.000–14.350), 17 m (18.068–18.168), 15 m (21.000–21.450), 12 m (24.890–24.990), 10 m (28.000–29.700),
            6 m (50.000–54.000), 2 m (144.000–148.000), 1.25 m (222.000–225.000), 70 cm (420.000–450.000), 33 cm
            (902.000–928.000) and 23 cm (1240.000–1300.000 MHz). Technicians hold every band from 6 m up plus HF CW
            windows and a 10 m voice slice — the full table below spells out each class. Working toward the ticket?
            The <Link to="/study/ham-radio-license-test/">ham radio license test guide</Link> covers all three exams.
            New to Morse? Try the <Link to="/morse-code/translator/">Morse code translator</Link> on the HF CW
            windows.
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

        {/* ARRL 频段全表：波段范围 + license class 权限要点（数据真源 band-plan.ts） */}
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

        {/* 各频段直答段落：一段一答，与上表同口径（数据真源 band-plan.ts BAND_ANSWERS） */}
        <SectionHead title="HAM RADIO BANDS, ONE BY ONE" />
        <div className="card card--topbar">
          <div className="card__pad">
            {BAND_ANSWERS.map((b) => (
              <div key={b.band} className="bp-band-answer">
                <h3 className="mono">
                  {b.band} — {b.range}
                </h3>
                <p>{b.answer}</p>
              </div>
            ))}
            <p className="table-note mono">
              Privileges summarized from FCC Part 97 — the ARRL band plan layers voluntary customs on top.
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

        {/* 深读内链：新指南页 + 各频段子页 + translator + technician exam */}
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
              {f.href && f.hrefLabel ? (
                <p className="bp-faq-item__a">
                  <Link to={f.href}>{f.hrefLabel} →</Link>
                </p>
              ) : null}
            </div>
          ))}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd([{ items: BAND_FAQS }])) }}
        />

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/study/how-to-get-a-ham-radio-license/" className="tool-foot-link">
            No license yet? Start at step one <span className="tool-foot-link__label">How to get licensed →</span>
          </Link>
          <Link to="/study/ham-radio-license-test/" className="tool-foot-link">
            Everything about the exam itself <span className="tool-foot-link__label">License test guide →</span>
          </Link>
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
