/**
 * /ham-radio/frequencies/10-meter/ — 深挖页（照 2m/70cm 模板，R8.11）。
 * 数据源：src/data/band-plan.ts TEN_METER_ROWS（R8.4 冻结口径）。
 * 传播钩子（frequency-data-v1.md §6）：`Is 10m open right now?` → /propagation/。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { TEN_METER_ROWS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const TECH_WINDOW = [
  'Technician: 28.000 – 28.300 MHz CW, RTTY and data at 200 W PEP.',
  'Technician voice: 28.300 – 28.500 MHz SSB — your HF voice window.',
  'General and up: the whole band to 29.700 MHz.',
]

const NEXT = [
  {
    href: '/propagation/',
    title: 'Is 10 m open right now?',
    body: 'Check the propagation dashboard before you call CQ.',
  },
  {
    href: '/ham-radio/frequencies/6-meter/',
    title: '6 Meters',
    body: 'The magic band — every class, every mode.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English.',
  },
]

export function TenMeterPage() {
  useSEO('/ham-radio/frequencies/10-meter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">10 Meters — The Band That Travels</h1>
          <p className="tool-sub">
            Technician voice window 28.300–28.500 MHz. When 10 opens, the world is on SSB. 28.000 – 29.700 MHz.
          </p>
        </header>

        <SectionHead title="THE TECHNICIAN VOICE WINDOW — 28.300–28.500 MHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {TECH_WINDOW.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="THE 10 M BAND LAYOUT" />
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
                {TEN_METER_ROWS.map((r) => (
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
