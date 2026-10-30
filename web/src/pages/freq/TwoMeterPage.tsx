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

const NEXT = [
  {
    href: '/ham-radio/frequencies/70-centimeter/',
    title: '70 Centimeters',
    body: 'The wide-open VHF/UHF companion band.',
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
