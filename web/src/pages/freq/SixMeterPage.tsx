/**
 * /ham-radio/frequencies/6-meter/ — 深挖页（照 2m/70cm 模板，R8.11）。
 * 数据源：src/data/band-plan.ts SIX_METER_ROWS（R8.4 冻结口径 +
 * frequency-data-v1.md：6 m CW 50.0–50.1、主 FM 呼叫 52.525）。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SIX_METER_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const MAGIC_RULES = [
  '50.000 – 50.100 MHz is CW only — weak-signal territory.',
  '52.525 MHz is the primary FM simplex calling channel.',
  'Sporadic-E openings in summer turn 6 m into a DX highway — every class, every mode.',
]

const NEXT = [
  {
    href: '/ham-radio/frequencies/10-meter/',
    title: '10 Meters',
    body: 'The band that travels — Technician voice window included.',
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

export function SixMeterPage() {
  useSEO('/ham-radio/frequencies/6-meter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">6 Meters — The Magic Band</h1>
          <p className="tool-sub">
            Every class, every mode. 50 – 54 MHz — quiet one hour, a DX highway the next when sporadic-E opens.
          </p>
        </header>

        <SectionHead title="THE MAGIC BAND — WHAT MAKES IT SPECIAL" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {MAGIC_RULES.map((r) => (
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
