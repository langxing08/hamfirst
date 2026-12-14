/**
 * /ham-radio/frequencies/60-meter/ — 深挖页，扩写为六段结构（2026-12-14 下午批）。
 * 六段：①是什么：五个独立信道 ②五信道频率与带宽全表 ③功率与发射模式限制：100W ERP、仅 USB
 * ④各执照等级在 60 米能做什么 ⑤传播特点与实用场景 ⑥常见问题。
 * 60 m 特殊口径（channelized）：不是连续波段而是 5 个离散信道，USB 话音用抑制载频
 * （电台 USB 指示频率），CW/数字须置于信道中心（载频 +1.5 kHz）；
 * 100 W ERP 上限（对半波偶极）；次要业务共享 — 先听后发。
 * 页内与页末交付站内 technician 练习入口（/practice-exam/technician），回链 /ham-radio/band-plan。
 * 数据源：src/data/band-plan.ts SIXTY_METER_CHANNELS（47 CFR §97.303(h)/ARRL 信道表）。
 */
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { SIXTY_METER_CHANNELS } from '../../data/band-plan'
import { useSEO } from '../../seo'

const FAQS = [
  {
    q: 'Why is 60 m channelized instead of a normal tunable band?',
    a: 'Amateurs hold these five channels on a secondary, non-interference basis around primary government users. Fixed channels, fixed modes and a fixed power cap keep the sharing predictable — which is also why listening first is not etiquette here, it is the rule.',
  },
  {
    q: 'What modes am I allowed to use on 60 meters?',
    a: 'USB voice at the dial frequency your radio displays, plus CW and digital modes placed on the channel center, 1.5 kHz above the dial frequency. AM and FM are not permitted on 60 m.',
  },
  {
    q: 'How much power can I run on 60 m?',
    a: '100 W ERP maximum, measured relative to a half-wave dipole. If your antenna has gain, reduce transmitter power so the effective radiated power stays at or under 100 W.',
  },
  {
    q: 'Does a higher license class give me more room on 60 meters?',
    a: 'No. Technician, General and Extra share the same five channels under the same rules — upgrading changes nothing on 60 m. Higher classes matter on the other HF bands.',
  },
  {
    q: 'Where do I practice exam questions about 60 meters?',
    a: (
      <>
        Band privileges are exam material. The free{' '}
        <Link to="/practice-exam/technician/">Technician practice exam</Link> drills the five channels, the 100 W
        ERP cap and the USB-only rule until they are automatic.
      </>
    ),
  },
]

const NEXT = [
  {
    href: '/ham-radio/band-plan/',
    title: 'Band Plan',
    body: 'The full 16-band chart, filterable by license class.',
  },
  {
    href: '/ham-radio/frequencies/10-meter/',
    title: '10 Meters',
    body: 'The band that travels — Technician voice window included.',
  },
  {
    href: '/practice-exam/technician/',
    title: 'Technician Practice Exam',
    body: 'Band privileges are exam material — drill them free.',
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
            The 60 meter band explained: five shared channels at 5.3305–5.4035 MHz, 100 W ERP, USB only — plus
            frequencies, license privileges, propagation and FAQ.{' '}
            <Link to="/ham-radio/band-plan/">Back to the full band-plan chart</Link>.
          </p>
        </header>

        {/* ① 60 meter band 是什么：五个独立信道 */}
        <SectionHead title="WHAT IS THE 60 METER BAND? FIVE DISCRETE CHANNELS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The 60 meter band is a short slice of HF at 5.3305–5.4035 MHz that works differently from every
              other US amateur band. There is no free tuning across an allocation: you choose one of five discrete
              channels, transmit in one permitted mode, and share the space with government users who hold it as
              their primary service.
            </p>
            <p>
              Every license class shares the same five channels on a secondary, non-interference basis — which is
              why the first rule of 60 m is listen first, transmit second. If a government or other primary
              service is using a channel, you move to another one or wait.
            </p>
            <p>
              Want the wider picture? The <Link to="/ham-radio/band-plan/">full band-plan chart</Link> shows
              where the 60 m sliver sits among all 16 US amateur bands, and the{' '}
              <Link to="/practice-exam/technician/">Technician practice exam</Link> drills the channel rules that
              the test loves to ask about.
            </p>
          </div>
        </div>

        {/* ② 五个信道频率与带宽全表 */}
        <SectionHead title="THE FIVE 60 M CHANNELS — FULL FREQUENCY TABLE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>CHANNEL</th>
                  <th>DIAL (USB)</th>
                  <th>CENTER (CW / DIGITAL)</th>
                  <th>BANDWIDTH</th>
                </tr>
              </thead>
              <tbody>
                {SIXTY_METER_CHANNELS.map((c) => (
                  <tr key={c.ch}>
                    <td className="mono">{c.ch}</td>
                    <td className="mono">{c.dial}</td>
                    <td className="mono">{c.center}</td>
                    <td className="mono">2.8 kHz</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Dial = the suppressed-carrier frequency your transceiver shows in USB mode. Center = dial + 1.5 kHz,
              where CW and digital modes must sit. Each channel is 2.8 kHz wide, centered on the center frequency
              — your USB voice signal fits inside it.
            </p>
          </div>
        </div>

        {/* ③ 功率与发射模式限制：100W ERP、仅 USB */}
        <SectionHead title="POWER AND MODES — 100 W ERP, USB ONLY" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ul className="offset-rules">
              <li className="mono">
                100 W ERP maximum, measured relative to a half-wave dipole — reduce transmitter power if your
                antenna has gain.
              </li>
              <li className="mono">USB voice transmits at the dial frequency your radio displays.</li>
              <li className="mono">
                CW and digital modes must sit on the channel center, 1.5 kHz above the dial frequency.
              </li>
              <li className="mono">
                Secondary-service sharing — if the channel is busy, listen and move; never interfere with primary
                users.
              </li>
            </ul>
          </div>
        </div>

        {/* ④ 各执照等级在 60 米能做什么 */}
        <SectionHead title="WHAT EACH LICENSE CLASS CAN DO ON 60 METERS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>LICENSE CLASS</th>
                  <th>60 M PRIVILEGES</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="mono">Technician</td>
                  <td>All five channels — USB voice at 100 W ERP, CW and digital on channel center.</td>
                </tr>
                <tr>
                  <td className="mono">General</td>
                  <td>Identical — the same five channels under the same rules.</td>
                </tr>
                <tr>
                  <td className="mono">Extra</td>
                  <td>Identical — upgrading changes nothing on 60 m.</td>
                </tr>
              </tbody>
            </table>
            <p className="table-note mono">
              60 m is the one HF band where the license ladder does not matter: every class shares the same five
              channels at the same 100 W ERP cap.
            </p>
            <p>
              The channel rules are exam material. Sit the free{' '}
              <Link to="/practice-exam/technician/">Technician practice exam</Link> and make the five channels
              automatic before you ever key up on 60.
            </p>
          </div>
        </div>

        {/* ⑤ 传播特点与实用场景 */}
        <SectionHead title="PROPAGATION AND PRACTICAL USE" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              60 m sits just above the 40 meter band and behaves like a smaller, quieter version of it. By day it
              delivers short F-layer skip of a few hundred to a thousand miles — regional reach with less daytime
              D-layer absorption than the lower HF bands suffer.
            </p>
            <p>
              After dark the skip distance stretches, and 60 m often stays usable when 80 and 75 meters are buried
              in static. That day-and-night regional reliability at a modest 100 W is exactly why emergency groups
              keep the band in their plans.
            </p>
            <p>
              Practical uses: regional nets, ARES and emergency traffic, interoperability with government stations
              on the shared channels, and a dependable fallback when the higher HF bands misbehave. This is not a
              DX band — think 500 miles, not 5,000.
            </p>
          </div>
        </div>

        {/* ⑥ 常见问题 */}
        <SectionHead title="60 METER FAQ" />
        <div className="card card--topbar">
          <div className="card__pad">
            {FAQS.map((f) => (
              <div key={f.q} className="bp-band-answer">
                <h3 className="mono">{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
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

        <SectionHead title="KEEP GOING" />
        <footer className="tool-foot-links">
          <Link to="/practice-exam/technician/" className="tool-foot-link">
            The five channels are on the exam{' '}
            <span className="tool-foot-link__label">Technician practice exam →</span>
          </Link>
          <Link to="/ham-radio/band-plan/" className="tool-foot-link">
            See where 60 m fits the whole chart <span className="tool-foot-link__label">Band plan →</span>
          </Link>
        </footer>
      </div>
    </Layout>
  )
}
