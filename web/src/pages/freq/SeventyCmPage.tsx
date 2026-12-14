import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SEVENTY_CM_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const OFFSET_RULE = 'On 70 cm the standard split is +5.0 MHz: input 445.000 – 450.000, output 440.000 – 445.000.'

const FAQS = [
  {
    q: 'What is the 70 centimeter band?',
    a: 'The 70 cm band is the US amateur allocation from 420 to 450 MHz — 30 MHz of UHF spectrum, open to every license class with every mode.',
  },
  {
    q: 'Can a Technician use the whole 70 cm band?',
    a: 'Yes — Technicians hold every frequency from 420 to 450 MHz, all modes, at full legal power. No upgrade or segment restriction applies on 70 cm.',
  },
  {
    q: 'What is the +5.0 MHz offset on 70 cm repeaters?',
    a: 'Repeaters listen for inputs on 445.000 – 450.000 MHz and transmit on outputs 440.000 – 445.000 MHz — your transmit frequency plus 5.0 MHz. Program the split once and the radio handles every pair.',
  },
  {
    q: 'Is there a calling frequency on 70 cm?',
    a: '446.000 MHz is the national FM simplex calling frequency — monitor it first, then move to a nearby simplex channel for the conversation.',
  },
  {
    q: 'How far does 70 cm reach?',
    a: 'Mostly line of sight: a few miles handheld-to-handheld, tens of miles through a repeater, and roughly 300 miles during tropospheric ducting. It also carries satellite work.',
  },
]

const NEXT = [
  {
    href: '/ham-radio/band-plan/',
    title: 'Band Plan',
    body: 'The full US band plan chart — see where 70 cm fits.',
  },
  {
    href: '/ham-radio/frequencies/2-meter/',
    title: '2 Meters',
    body: 'Back to the first band — repeaters, simplex, nets.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English.',
  },
]

export function SeventyCmPage() {
  useSEO('/ham-radio/frequencies/70-centimeter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">70 Centimeters — All the Room You Need</h1>
          <p className="tool-sub">
            Wide, quiet, and packed with repeaters — 70 cm rewards a capable handheld. 420 – 450 MHz, all license
            classes.
          </p>
        </header>

        <SectionHead title="THE 70 CM BAND RANGE — 420–450 MHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The 70 centimeter band runs 420.000 – 450.000 MHz — a 30 MHz-wide UHF allocation, five times wider
              than the entire 2 meter band. Every license class, every mode: it is the single widest slice most
              amateurs ever hold.
            </p>
            <p>
              Inside the range, customs divide it up: ATV and weak-signal work at the low end, CW and SSB
              weak-signal around 432 MHz, and the repeater pairs that dominate the upper half. The whole chart,
              every band side by side, sits on the <Link to="/ham-radio/band-plan/">US band plan</Link>.
            </p>
          </div>
        </div>

        <SectionHead title="TECHNICIAN PRIVILEGES — THE FULL BAND, ALL MODES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Technicians hold every bit of it: 420.000 – 450.000 MHz, every emission mode, at full legal power.
              There is no Technician segment, no mode carve-out and no upgrade waiting on 70 cm — the privileges
              you earn as a Technician are already the complete allocation.
            </p>
            <p>
              Almost all of this is Technician exam material. The{' '}
              <Link to="/practice-exam/technician/">Technician practice question bank</Link> drills these exact
              facts with instant feedback — no sign-up needed to start.
            </p>
          </div>
        </div>

        <SectionHead title="REPEATERS AND HANDHELDS — HOW THE BAND IS USED" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="offset-rules__one mono">{OFFSET_RULE}</p>
          </div>
        </div>
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              This is the handheld band: 70 cm radios are small, antennas are short, and the repeater network is
              dense. Program the +5.0 MHz split once and the radio handles every pair. Simplex lives on the
              446.000 MHz calling channel and the channels just above it; the segment table below is the map.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>RANGE</th>
                  <th>USE</th>
                  <th>LICENSE</th>
                </tr>
              </thead>
              <tbody>
                {SEVENTY_CM_ROWS.map((r) => (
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

        <SectionHead title="PROPAGATION AND PRACTICAL RANGE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              70 cm is essentially line of sight: the signal travels to your horizon and stops, and atmospheric
              refraction bends it slightly past the visual horizon. Walls barely slow UHF — a 70 cm handheld often
              works inside buildings where 2 m struggles.
            </p>
            <p>
              Practical distances: a few miles handheld-to-handheld, tens of miles through a well-placed
              repeater, and roughly 300 miles when tropospheric ducting takes over during a temperature inversion.
              70 cm is also a satellite band — many amateur satellites carry a 70 cm uplink or downlink, so the
              same handheld reaches orbit.
            </p>
          </div>
        </div>

        <SectionHead title="FREQUENTLY ASKED QUESTIONS" />
        <div className="card card--topbar">
          <div className="card__pad">
            {FAQS.map((f) => (
              <div key={f.q}>
                <p>
                  <strong>{f.q}</strong>
                </p>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        <SectionHead title="PASS THE EXAM, OWN THE BAND" />
        <div className="hub-bottom-bar">
          <p>70 cm privileges are on the Technician exam — drill the question bank and the whole band is yours the day you pass.</p>
          <Link to="/practice-exam/technician/" className="btn btn--outline btn--sm">
            Technician practice questions →
          </Link>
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
      </div>
    </Layout>
  )
}
