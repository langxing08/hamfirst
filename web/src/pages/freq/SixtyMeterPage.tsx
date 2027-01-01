/**
 * /ham-radio/frequencies/60-meter/ — 深挖页（照 2m/70cm 模板，R8.11）。
 * 60 m 新规则（FCC 新规，2026-02-13 生效；来源 https://www.arrl.org/60-meter-band）：
 *   - 连续子频段 5351.5–5366.5 kHz：仅 General 及以上，最大带宽 2.8 kHz，最大功率 9.15 W ERP；
 *   - 四个离散信道 5332/5348/5373/5405 kHz（中心频率）：次要业务，100 W ERP 上限（对半波偶极），
 *     USB 话音用抑制载频（电台 USB 指示频率），CW/数字须置于信道中心（载频 +1.5 kHz）。
 * 数据源：src/data/band-plan.ts SIXTY_METER_CHANNELS（47 CFR §97.303/ARRL 信道表）。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SIXTY_METER_CHANNELS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const CHANNEL_RULES = [
  '60 m is shared spectrum: four discrete channels plus one narrow continuous slice.',
  'Four channels — 5332, 5348, 5373 and 5405 kHz center frequencies — every license class, secondary basis, 100 W ERP maximum.',
  'Continuous slice — 5351.5 – 5366.5 kHz — General and up only: 2.8 kHz maximum bandwidth, 9.15 W ERP maximum.',
]

const USAGE_NOTES = [
  'On the channels, voice is upper sideband (USB) only, dialed to the suppressed-carrier frequency in the table above.',
  'CW and digital modes transmit on the channel center — 1.5 kHz above the USB dial reading.',
  'In the continuous slice, General and higher run phone and digital on a signal no wider than 2.8 kHz at 9.15 W ERP.',
  'Secondary share on the channels: wait for a clear frequency, keep power at or under the limit, and yield to government users.',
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
          <h1 className="tool-h1">60 Meters — Four Channels, Plus a Slice</h1>
          <p className="tool-sub">
            A shared sliver — four USB channels at 100 W ERP plus a continuous 5351.5 – 5366.5 kHz slice at 9.15 W ERP
            for General and up. New rules effective 2026-02-13 (
            <a href="https://www.arrl.org/60-meter-band">ARRL 60 meter band</a>) — operate with care and listen first.
          </p>
        </header>

        <SectionHead title="THE 60 M RULES" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              {CHANNEL_RULES.map((r) => (
                <li key={r} className="mono">
                  {r}
                </li>
              ))}
            </ul>
            <p className="table-note mono">
              Current FCC allocation, rules effective 2026-02-13 — source:{' '}
              <a href="https://www.arrl.org/60-meter-band">arrl.org/60-meter-band</a>.
            </p>
          </div>
        </div>

        <SectionHead title="THE CONTINUOUS SLICE — 5351.5 – 5366.5 KHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>SLICE</th>
                  <th>WHO</th>
                  <th>MAX BANDWIDTH</th>
                  <th>MAX POWER</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="mono">5351.5 – 5366.5 kHz</td>
                  <td>General and up</td>
                  <td className="mono">2.8 kHz</td>
                  <td className="mono">9.15 W ERP</td>
                </tr>
              </tbody>
            </table>
            <p className="table-note mono">
              Phone and digital emissions inside the slice, signal no wider than 2.8 kHz — General class and above
              only.
            </p>
          </div>
        </div>

        <SectionHead title="THE FOUR 60 M CHANNELS" />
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

        <SectionHead title="HOW THE 60 M BAND GETS USED" />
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
              Power caps: 100 W ERP on the four channels, 9.15 W ERP in the 5351.5 – 5366.5 kHz slice. Rules
              effective 2026-02-13 — source:{' '}
              <a href="https://www.arrl.org/60-meter-band">https://www.arrl.org/60-meter-band</a>.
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
