/**
 * /ham-radio/frequencies/60-meter/ — 深挖页（照 2m/70cm 模板，R8.11）。
 * 60 m 特殊口径（channelized）：不是连续波段而是 5 个离散信道，USB 话音用抑制载频
 * （电台 USB 指示频率），CW/数字须置于信道中心（载频 +1.5 kHz）；
 * 100 W ERP 上限（对半波偶极）；次要业务共享 — 先听后发。
 * 数据源：src/data/band-plan.ts SIXTY_METER_CHANNELS（47 CFR §97.303(h)/ARRL 信道表）。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SIXTY_METER_CHANNELS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const CHANNEL_RULES = [
  '60 m is channelized — five discrete channels, not a continuous band.',
  '100 W ERP maximum, measured against a half-wave dipole.',
  'Amateurs share these channels on a secondary basis — listen first.',
]

const USAGE_NOTES = [
  'Voice is the main use — upper sideband (USB) only, dialed to the suppressed-carrier frequency in the table above.',
  'Typical traffic is interstate and regional: everyday chat, scheduled nets, and emergency coordination when HF skip conditions shift.',
  'CW and digital modes transmit on the channel center — 1.5 kHz above the USB dial reading.',
  'Secondary share: wait for a clear channel, keep power at or under 100 W ERP, and yield to government users.',
]

const NEXT = [
  {
    href: '/ham-radio/frequencies/10-meter/',
    title: '10 Meters',
    body: 'The band that travels — Technician voice window included.',
  },
  {
    href: '/ham-radio/band-plan/',
    title: 'Band Plan',
    body: 'The full 13-band chart, filterable by license class.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English.',
  },
]

export function SixtyMeterPage() {
  useSEO('/ham-radio/frequencies/60-meter/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — BAND DEEP DIVE</p>
          <h1 className="tool-h1">60 Meters — Five Channels, No More</h1>
          <p className="tool-sub">
            A shared sliver — five USB channels at 100 W ERP. 5.3305 – 5.4035 MHz, all license classes, operate
            with care and listen first.
          </p>
        </header>

        <SectionHead title="CHANNELIZED — THE 60 M RULES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {CHANNEL_RULES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <SectionHead title="THE FIVE 60 M CHANNELS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>CHANNEL</th>
                  <th>DIAL (USB)</th>
                  <th>CENTER (CW / DIGITAL)</th>
                </tr>
              </thead>
              <tbody>
                {SIXTY_METER_CHANNELS.map((c) => (
                  <tr key={c.ch}>
                    <td className="mono">{c.ch}</td>
                    <td className="mono">{c.dial}</td>
                    <td className="mono">{c.center}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              The dial column is the suppressed-carrier frequency your transceiver shows in USB mode. CW and
              digital modes transmit on the channel center, 1.5 kHz above it.
            </p>
          </div>
        </div>

        <SectionHead title="HOW THE 60 M CHANNELS GET USED" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {USAGE_NOTES.map((r) => (
                <li key={r} className="offset-rules__one">
                  {r}
                </li>
              ))}
            </ul>
            <p className="table-note mono">
              Power cap for the whole band: 100 W ERP against a half-wave dipole — all five channels, all license
              classes.
            </p>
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
