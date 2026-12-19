import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead } from '../../components/ui/Tools'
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

/* ---------- ② 各执照等级可用波段对照（口径与 ARRL_BAND_TABLE 一致） ---------- */
const LICENSE_CLASS_TABLE = [
  {
    cls: 'Technician',
    gets:
      'All modes on 6 m, 2 m, 1.25 m, 70 cm, 33 cm and 23 cm — plus 28.000–28.500 MHz on 10 m including SSB voice, CW and data windows on 80, 40, 20 and 15 m, and the five 60 m channels at 100 W ERP.',
    next: 'Pass General to open the HF phone bands.',
  },
  {
    cls: 'General',
    gets:
      'Everything Technician holds, plus the HF phone bands — most of 80/75, 40, 20, 15, 17 and 12 m, the full 10 m, 30 m CW/RTTY/data, and most of 160 m.',
    next: 'Pass Extra to clear the remaining slivers.',
  },
  {
    cls: 'Extra',
    gets:
      'The full chart — every US amateur band and every segment, including 160 m and the lowest CW edges on the HF bands.',
    next: 'You are at the top of the chart.',
  },
]

/* ---------- ③ HF/VHF/UHF 三段怎么选 ---------- */
const HF_VHF_UHF = [
  {
    seg: 'HF — 160 m to 10 m (1.8–29.7 MHz)',
    text:
      'Choose HF when you want to reach past the horizon: the ionosphere bends these signals back to Earth, so one radio can work another continent. The trade-offs are bigger antennas, more noise — and most HF phone needs General or Extra.',
  },
  {
    seg: 'VHF — 6 m and 2 m (50–148 MHz)',
    text:
      'Choose VHF for everyday local and regional operating: repeaters, simplex and nets with small, cheap antennas and quiet channels. 6 m adds surprise long-haul openings when sporadic-E hits.',
  },
  {
    seg: 'UHF — 1.25 m to 23 cm (222–1300 MHz)',
    text:
      'Choose UHF for short-range reliability: better penetration into buildings, dense repeater networks, satellites, ATV and experimenting — with the smallest antennas of all.',
  },
]

/* ---------- ④ 各波段传播特点一句话（16 段全列） ---------- */
const PROPAGATION_LINES = [
  { band: '160 m', line: 'Night-only ground wave and short skip — best in winter, dead in daylight.' },
  { band: '80/75 m', line: 'Regional by day, continental at night — summer thunderstorm static is the price.' },
  { band: '60 m', line: 'Short F-layer skip for regional reach — five shared channels, listen first.' },
  { band: '40 m', line: 'Runs around the clock: regional by day, worldwide after dark.' },
  { band: '30 m', line: 'A quiet, narrow CW and data slice that stays open day and night.' },
  { band: '20 m', line: 'The worldwide workhorse — open day and night through most of the solar cycle.' },
  { band: '17 m', line: 'Like 20 m but sunspot-hungry — great DX whenever the cycle cooperates.' },
  { band: '15 m', line: 'The daytime DX band — strong by day, usually silent at night.' },
  { band: '12 m', line: 'A slim window that opens wide at solar-cycle peaks.' },
  { band: '10 m', line: 'Sporadic-E in summer, F2 at solar maximum — otherwise a local daytime band.' },
  { band: '6 m', line: 'The magic band: local most days, a DX highway during summer sporadic-E openings.' },
  { band: '2 m', line: 'Line of sight plus repeaters — tropo, aurora and meteor scatter add the surprises.' },
  { band: '1.25 m', line: 'Same line-of-sight character as 2 m with far less congestion.' },
  { band: '70 cm', line: 'Short-range workhorse for repeaters, satellites and portable — walls barely slow it.' },
  { band: '33 cm', line: 'Very short-range UHF shared with ISM gadgets — experimental territory.' },
  { band: '23 cm', line: 'Line of sight, satellites and moonbounce — the top of the amateur allocation.' },
]

/* ---------- ⑤ 波段与频率有什么区别 ---------- */
const BAND_VS_FREQUENCY = [
  'A frequency is one exact spot on the dial — 14.074 MHz, say. A band is the whole named slice around it: 20 meters runs 14.000–14.350 MHz, and 14.074 lives inside it.',
  'The meter names are wavelengths: wavelength in meters ≈ 300 ÷ frequency in MHz, so 14 MHz works out to roughly 20 meters. The nickname stuck; FCC rules only care about the frequency range.',
  'Licenses attach to bands and segments, not to single frequencies — “Technicians hold 28.000–28.500 MHz” is a band statement. Band plans then divide each band into voluntary mode segments, which is exactly what the chart above shows.',
]

/* ---------- ⑦ 查完波段 CTA：分波段频率深查页 + 三级模考入口 ---------- */
const BAND_LINKS = [
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies Hub',
    body: 'Type a frequency to see what is allowed there — or start from your mode and license.',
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
    href: '/morse-code/translator/',
    title: 'Morse Code Translator',
    body: 'Turn the HF CW windows into practice — text to Morse and back, with playback.',
  },
]

const EXAM_CARDS = [
  {
    href: '/practice-exam/technician/',
    title: 'Technician Practice Exam',
    body: '35 questions, 26 to pass — pass it and the whole 6 m-and-up half of the chart is yours.',
  },
  {
    href: '/practice-exam/general/',
    title: 'General Practice Exam',
    body: 'Same FCC format, HF phone privileges on the line — 35 questions, 26 to pass.',
  },
  {
    href: '/practice-exam/extra/',
    title: 'Extra Practice Exam',
    body: '50 questions, 37 to pass — the last step to every segment on the chart.',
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
            Ham radio bands — the amateur radio bands — are the 16 slices of spectrum the FCC allocates to US
            amateurs, from 160 meters to 23 centimeters. The full chart below is printable — pick your license class
            to light up what&rsquo;s yours.
          </p>
          <p className="tool-sub">
            Jump straight to the numbers: the <Link to="/ham-radio/frequencies/2-meter/">2 meter band</Link> and{' '}
            <Link to="/ham-radio/frequencies/70-centimeter/">70 cm band</Link> frequency pages — or size an antenna
            for any band with the <Link to="/calculators/dipole/">dipole calculator</Link> and{' '}
            <Link to="/calculators/quarter-wave-vertical/">quarter-wave vertical calculator</Link>.
          </p>
        </header>

        {/* ① Answer first: US amateur bands at a glance（首屏直答，数据真源 band-plan.ts） */}
        <SectionHead title="ANSWER FIRST: US AMATEUR BANDS AT A GLANCE" />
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
            windows — and the <Link to="/morse-code/radio/">morse code radio</Link> guide explains
            how CW is sent and copied on the air.
          </p>
        </section>

        {/* 速览表：全部业余波段范围与各等级权限要点（数据真源 band-plan.ts ARRL_BAND_TABLE） */}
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

        {/* 一表一段：每个频段的用途直答（数据真源 band-plan.ts BAND_ANSWERS） */}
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

        {/* ② What each band is good for: HF for DX, VHF/UHF for local */}
        <SectionHead title="WHAT EACH BAND IS GOOD FOR: HF FOR DX, VHF/UHF FOR LOCAL" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The HF, VHF and UHF bands divide the work three ways: the HF bands cross oceans, the VHF and UHF bands
              cover your hometown and the county.
            </p>
            {HF_VHF_UHF.map((s) => (
              <div key={s.seg} className="bp-band-answer">
                <h3 className="mono">{s.seg}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ③ Which bands your license class allows（band privileges by license class） */}
        <SectionHead title="WHICH BANDS YOUR LICENSE CLASS ALLOWS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Band privileges by license class, in one table — find your class and read across to see what you may
              operate today, and what the next level adds.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>LICENSE CLASS</th>
                  <th>WHAT YOU GET</th>
                  <th>NEXT STEP</th>
                </tr>
              </thead>
              <tbody>
                {LICENSE_CLASS_TABLE.map((r) => (
                  <tr key={r.cls}>
                    <td className="mono">{r.cls}</td>
                    <td>{r.gets}</td>
                    <td>{r.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Privileges summarized from FCC Part 97 — the chart below shows how the segments line up by class.
            </p>
          </div>
        </div>

        {/* ④ Bands vs frequencies: how they are named */}
        <SectionHead title="BANDS VS FREQUENCIES: HOW THEY ARE NAMED" />
        <div className="card card--topbar">
          <div className="card__pad">
            {BAND_VS_FREQUENCY.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>

        {/* ⑤ When each band opens (propagation) */}
        <SectionHead title="WHEN EACH BAND OPENS (PROPAGATION)" />
        <div className="card card--topbar">
          <div className="card__pad">
            {PROPAGATION_LINES.map((p) => (
              <div key={p.band} className="bp-band-answer">
                <h3 className="mono">{p.band}</h3>
                <p>{p.line}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ⑥ Printable band plan：图表 + 执照过滤 + 打印 */}
        <SectionHead title="PRINTABLE BAND PLAN" />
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

        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Want a paper copy? Print this page for the chart, the glance table and the propagation notes — pick
              your license class above first, so the printout highlights your own privileges.
            </p>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => window.print()}>
              Print the band plan →
            </button>
          </div>
        </div>

        {/* ⑦ 常见问题 FAQ */}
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

        {/* 查完波段 CTA：分波段频率深查页 + 三级模考入口（访客直接开练） */}
        <SectionHead title="FOUND YOUR BAND? GO OPERATE IT" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              No account needed. Open the deep dive for the band you just found, then sit the practice exam for your
              level and start drilling right away.
            </p>
          </div>
        </div>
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
          {EXAM_CARDS.map((e) => (
            <Link key={e.href} to={e.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <h2 className="deepdive-card__title">{e.title}</h2>
                <p className="deepdive-card__body">{e.body}</p>
                <span className="deepdive-card__cta mono">Start the exam →</span>
              </div>
            </Link>
          ))}
        </div>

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
