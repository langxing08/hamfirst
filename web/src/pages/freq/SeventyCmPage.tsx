import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SEVENTY_CM_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const OFFSET_RULE = 'On 70 cm the standard split is +5.0 MHz: input 445.000 – 450.000, output 440.000 – 445.000.'

const NEXT = [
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

        <SectionHead title="REPEATER OFFSETS — THE +5.0 MHZ RULE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="offset-rules__one mono">{OFFSET_RULE}</p>
          </div>
        </div>

        <SectionHead title="THE 70 CM BAND LAYOUT" />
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
