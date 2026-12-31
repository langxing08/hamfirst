import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { TWO_METER_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const OFFSET_RULES = [
  '146.610 – 146.970 MHz: input is 600 kHz BELOW the output (−600).',
  '147.000 – 147.390 MHz: input is 600 kHz ABOVE the output (+600).',
  'Rare splits exist — when a repeater sounds odd, look it up before transmitting.',
]

const SIMPLEX_ROWS = [
  { mhz: '146.400 MHz', use: 'Simplex work channel', license: 'All classes' },
  { mhz: '146.430 MHz', use: 'Simplex', license: 'All classes' },
  { mhz: '146.460 MHz', use: 'Simplex', license: 'All classes' },
  { mhz: '146.490 MHz', use: 'Simplex', license: 'All classes' },
  { mhz: '146.520 MHz', use: 'National FM calling channel — call here, then move off to chat', license: 'All classes' },
  { mhz: '146.550 MHz', use: 'Simplex — popular local chat channel', license: 'All classes' },
  { mhz: '146.580 MHz', use: 'Simplex', license: 'All classes' },
]

const SPACING_RULES = [
  'Simplex channels step +30 kHz at a time: 146.400 → 146.430 → 146.460 → 146.490 → 146.520 → 146.550 → 146.580 MHz.',
  'The listed frequency is the exact dial frequency — no offset. You transmit and receive on the same channel.',
  'If your radio still shows a "+600" or "−600" offset left over from repeater use, turn the offset off before calling simplex.',
]

const LICENSE_PRIVILEGES = [
  { license: 'Technician', privilege: 'All of 144 – 148 MHz, all modes, including every simplex channel above', power: 'Up to 1,500 W PEP' },
  { license: 'General', privilege: 'Identical to Technician — upgrades add HF, nothing new on 2 m', power: 'Up to 1,500 W PEP' },
  { license: 'Extra', privilege: 'Identical — every class already holds the full 2 m band', power: 'Up to 1,500 W PEP' },
]

const FIRST_CALL_STEPS = [
  { step: '1', action: 'Listen first — at least 30 seconds. If the channel is busy, wait for a gap.' },
  { step: '2', action: 'Ask before calling: "Is this frequency in use? Anybody on 1-4-6 point 5-2-0?"' },
  { step: '3', action: 'Call: "CQ CQ CQ, this is [your call sign] on 146.520, listening." Give your call sign phonetically.' },
  { step: '4', action: 'Release the mic and wait a few seconds, then repeat. Two or three rounds is plenty.' },
  { step: '5', action: 'When someone answers, exchange signal reports and first names — then move to a work channel like 146.550 to free the calling frequency.' },
  { step: '6', action: 'Sign off by giving your call sign — FCC requires you to identify at the end of the contact.' },
]

const NEXT = [
  {
    href: '/ham-radio/frequencies/70-centimeter/',
    title: '70 Centimeters',
    body: 'The wide-open VHF/UHF companion band.',
  },
  {
    href: '/ham-radio/frequencies/2-meter-aprs/',
    title: '2 meter APRS frequency',
    body: 'The APRS channel 144.390 MHz, regional variants and digipeater basics.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English — where to start.',
  },
  {
    href: '/propagation/',
    title: 'Propagation',
    body: 'See what 2 m is doing right now.',
  },
]

export function TwoMeterPage() {
  useSEO('/ham-radio/frequencies/2-meter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">2 Meters — Your First Band</h1>
          <p className="tool-sub">
            The band every new ham starts on: local repeaters, simplex calling, and nets. 144 – 148 MHz, all license
            classes, all modes.
          </p>
        </header>

        <SectionHead title="REPEATER OFFSETS — THE 600 KHZ RULE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {OFFSET_RULES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="THE 2 M BAND LAYOUT" />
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
                {TWO_METER_ROWS.map((r) => (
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

        {/* ============ SIMPLEX FREQUENCIES ============ */}
        <SectionHead title="SIMPLEX FREQUENCIES — THE CHANNEL TABLE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Simplex is radio-to-radio on a single frequency — no repeater in the middle. These are the
              widely used 2 m simplex channels, in 30 kHz steps inside 146.400 – 146.585 MHz:
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>FREQUENCY</th>
                  <th>USE</th>
                  <th>LICENSE</th>
                </tr>
              </thead>
              <tbody>
                {SIMPLEX_ROWS.map((r) => (
                  <tr key={r.mhz}>
                    <td className="mono">{r.mhz}</td>
                    <td>{r.use}</td>
                    <td>{r.license}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Also common: 145.510 – 145.790 MHz and 147.420 – 147.570 MHz. Always listen before transmitting.
            </p>
          </div>
        </div>

        <SectionHead title="HOW TO READ THE 30 KHZ SPACING" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {SPACING_RULES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="SIMPLEX OR REPEATER — DISTANCE AND TERRAIN" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Simplex is line of sight. A 5 W handheld across flat ground reaches a few miles; from a
              hilltop or with an external antenna it can stretch to 20 – 50 miles. Both stations need a
              clear shot — buildings, hills and heavy foliage eat VHF signals fast.
            </p>
            <p>
              A repeater sits on a tower with a big antenna and an ear tuned 600 kHz away. It hears what
              your handheld cannot reach and re-broadcasts at high power, so it carries you around
              hills and across a whole metro area.
            </p>
            <p>
              Rule of thumb: try simplex first for local chat — it keeps the repeater free and works
              even in a power outage. When signals get scratchy or the other station is far or mobile,
              switch to a repeater.
            </p>
          </div>
        </div>

        <SectionHead title="WHAT EACH LICENSE CLASS CAN USE ON 2 METERS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>LICENSE</th>
                  <th>PRIVILEGES ON 2 M</th>
                  <th>POWER</th>
                </tr>
              </thead>
              <tbody>
                {LICENSE_PRIVILEGES.map((r) => (
                  <tr key={r.license}>
                    <td>{r.license}</td>
                    <td>{r.privilege}</td>
                    <td className="mono">{r.power}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Every class also holds the weak-signal CW and SSB segments at 144.000 – 144.200 MHz.
            </p>
          </div>
        </div>

        <SectionHead title="YOUR FIRST SIMPLEX CALL — STEP BY STEP" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>DO THIS</th>
                </tr>
              </thead>
              <tbody>
                {FIRST_CALL_STEPS.map((s) => (
                  <tr key={s.step}>
                    <td className="mono">{s.step}</td>
                    <td>{s.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <SectionHead title="CHECK YOUR FREQUENCIES WITH THE TOOL" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              Before you key up on an unfamiliar frequency, verify it. The{' '}
              <Link to="/ham-radio/frequencies/">HamFirst frequency checker</Link> takes any frequency in
              MHz and answers instantly: which segment you hit, which license classes may transmit,
              which modes are allowed, and the power limit. Type <span className="mono">146.520</span>{' '}
              and see the national calling channel come back.
            </p>
            <Link to="/ham-radio/frequencies/" className="btn btn--outline btn--sm">
              Open the frequency checker →
            </Link>
          </div>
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
