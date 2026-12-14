/**
 * /ham-radio/frequencies/6-meter/ — 深挖页（照 2m/70cm 模板，R8.11）。
 * 2026-12-14 五段扩写：①范围 50–54 MHz ②Technician 权限 ③传播（偶发 E 层）
 * ④常见玩法与频段习惯 ⑤FAQ；页内+页末 Technician 练习入口，回链 band-plan。
 * 数据源：src/data/band-plan.ts SIX_METER_ROWS（R8.4 冻结口径 +
 * frequency-data-v1.md：6 m CW 50.0–50.1、主 FM 呼叫 52.525）。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SIX_METER_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const BAND_RULES = [
  '50.000 – 50.100 MHz is CW only — weak-signal territory.',
  '52.525 MHz is the primary FM simplex calling channel.',
  'Sporadic-E openings in summer turn 6 m into a DX highway — every class, every mode.',
]

const TECH_PRIVILEGES = [
  'Technicians hold the entire band — 50.000 – 54.000 MHz, all modes, no upgrade needed.',
  '50.000 – 50.100 MHz: CW only, the weak-signal stretch.',
  '50.100 – 54.000 MHz: SSB, FM and digital — voice, data, everything.',
  'No special power cap: the standard 1,500 W PEP applies, though most operators run far less.',
]

const PROPAGATION = [
  'Most of the time 6 m behaves like ordinary local VHF — line-of-sight simplex and repeaters, no skip involved.',
  'Sporadic E: dense, short-lived ionized patches in the E layer briefly reflect 50 MHz back to Earth far past the horizon. A single hop covers roughly 600 – 1,500 miles; multi-hop paths have gone transcontinental.',
  'Openings cluster in summer — May through August is the prime season — and often last only minutes to a few hours, which is why watching for them is part of the fun.',
  'At the peak of the sunspot cycle, F2 propagation opens genuine transoceanic windows on 6 m, putting other continents in reach.',
  'Meteor scatter works best on 6 meters: burning meteor trails carry short bursts of signal hundreds of miles even without a sporadic-E opening.',
]

const HABITS = [
  'SSB weak-signal work clusters just above the CW stretch — 50.125 MHz is the traditional SSB calling frequency.',
  'FT8 has a busy home around 50.313 MHz — the easiest mode for catching an opening the moment it starts.',
  'FM lives in the upper end: 52.525 MHz is the primary simplex calling channel, and repeater channels sit near 53 MHz.',
  'The summer habit: park a radio on 50.125 or FT8 and check the band often — openings arrive without warning and reward whoever is already listening.',
]

const FAQS = [
  {
    q: 'What frequency is the 6 meter band?',
    a: '50.000 – 54.000 MHz — a 4 MHz-wide slice at the bottom of VHF. The wavelength math checks out: 300 ÷ 50 ≈ 6 meters.',
  },
  {
    q: 'Can a Technician use 6 meters?',
    a: 'Yes — the whole band. Technicians hold 50.000 – 54.000 MHz in every mode, one of the widest playgrounds the entry-level license unlocks.',
  },
  {
    q: 'When does 6 meters open for long distance?',
    a: 'Most often during summer sporadic-E openings, roughly May through August. At the top of the sunspot cycle, F2 propagation adds genuine transoceanic windows.',
  },
  {
    q: 'What is the 6 meter calling frequency?',
    a: '52.525 MHz for FM simplex; on the SSB side, 50.125 MHz is the traditional calling spot just above the CW-only stretch.',
  },
  {
    q: 'Is 6 meters good for beginners?',
    a: 'Yes — any radio that covers 6 m FM reaches local simplex and repeaters, and the summer sporadic-E season hands beginners long-distance contacts on the same radio.',
  },
]

const NEXT = [
  {
    href: '/ham-radio/band-plan/',
    title: 'The Full Band Plan',
    body: 'See 6 m in context — every US amateur band on one chart.',
  },
  {
    href: '/ham-radio/frequencies/10-meter/',
    title: '10 Meters',
    body: 'The band that travels — Technician voice window included.',
  },
  {
    href: '/ham-radio/frequencies/2-meter/',
    title: '2 Meters',
    body: 'Back to local — repeaters, simplex, nets.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English.',
  },
]

export function SixMeterPage() {
  useSEO('/ham-radio/frequencies/6-meter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">6 Meters — The Magic Band</h1>
          <p className="tool-sub">
            50 – 54 MHz, every class, every mode. Quiet one hour, a DX highway the next when sporadic-E opens.
          </p>
        </header>

        <SectionHead title="WHAT IS THE 6 METER BAND — 50–54 MHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The 6 meter band runs <strong>50.000 – 54.000 MHz</strong> — a 4 MHz-wide slice at the bottom of VHF.
              The nickname checks out with the wavelength formula (300 ÷ 50 ≈ 6 meters), and its personality earns
              the other nickname: “the magic band.” Most of the time it acts like ordinary local VHF; when
              sporadic-E hits, it behaves like an HF DX band.
            </p>
            <ul className="offset-rules">
              {BAND_RULES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="THE 6 M BAND LAYOUT" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>RANGE</th>
                  <th>USE</th>
                  <th>LICENSE</th>
                </tr>
              </thead>
              <tbody>
                {SIX_METER_ROWS.map((r) => (
                  <tr key={r.range}>
                    <td className="mono">{r.range}</td>
                    <td>{r.use}</td>
                    <td>{r.license}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <SectionHead title="TECHNICIAN PRIVILEGES ON 6 METERS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              6 meters is one of the biggest bands a Technician gets outright: <strong>the full 50 – 54 MHz, all
              modes</strong> — CW, SSB, FM and digital — with no upgrade required.
            </p>
            <ul className="offset-rules">
              {TECH_PRIVILEGES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="PROPAGATION — SPORADIC E AND THE LONG-HAUL WINDOW" />
        <div className="card card--topbar">
          <div className="card__pad">
            {PROPAGATION.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>

        {/* 页内练习入口：/practice-exam/technician */}
        <SectionHead title="STUDY FOR THE TICKET THAT UNLOCKS 6 METERS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Band privilege questions are on the Technician exam — and passing it is what makes the whole 50 – 54
              MHz band yours. Drill the <Link to="/practice-exam/technician/">Technician practice questions</Link>{' '}
              — free to start, no sign-up needed.
            </p>
          </div>
        </div>

        <SectionHead title="HOW HAMS USE 6 METERS — COMMON ACTIVITIES AND BAND HABITS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {HABITS.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="6 METER BAND FAQ" />
        <div className="bp-faq-grid">
          {FAQS.map((f) => (
            <div key={f.q} className="bp-faq-item">
              <h2 className="bp-faq-item__q">{f.q}</h2>
              <p className="bp-faq-item__a">{f.a}</p>
            </div>
          ))}
        </div>

        <SectionHead title="WHERE TO GO NEXT" />
        <div className="deepdive-grid deepdive-grid--3">
          {NEXT.map((n) => (
            <Link key={n.href} to={n.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <h2 className="deepdive-card__title">{n.title}</h2>
                <p className="deepdive-card__body">{n.body}</p>
                <span className="deepdive-card__cta mono">Go →</span>
              </div>
            </Link>
          ))}
        </div>

        {/* 页末练习入口：/practice-exam/technician */}
        <div className="hub-bottom-bar">
          <p>Working on your ticket? Pass Technician and the entire magic band is yours.</p>
          <Link to="/practice-exam/technician/" className="btn btn--outline btn--sm">
            Practice for the Technician exam →
          </Link>
        </div>
      </div>
    </Layout>
  )
}
