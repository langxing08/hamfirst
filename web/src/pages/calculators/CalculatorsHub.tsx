import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead, TierBadge } from '../../components/ui/Tools'
import { useSEO } from '../../seo'

const SECTIONS: {
  sec: string
  title: string
  cards: { href: string; title: string; body: string; badge?: 'PRO' }[]
}[] = [
  {
    sec: 'SEC. 01',
    title: 'WIRE ANTENNAS',
    cards: [
      {
        href: '/calculators/dipole/',
        title: 'Dipole Antenna Calculator',
        body: 'The classic center-fed wire. Two equal legs, one formula: 468 / f.',
      },
      {
        href: '/calculators/inverted-v/',
        title: 'Inverted-V Antenna Calculator',
        body: 'Same wire, legs dropped toward the ground — one support instead of two.',
      },
      {
        href: '/calculators/efhw/',
        title: 'EFHW Antenna Calculator',
        body: 'End-fed half-wave: one wire up a tree, fed through a 49:1 transformer.',
      },
    ],
  },
  {
    sec: 'SEC. 02',
    title: 'VERTICALS',
    cards: [
      {
        href: '/calculators/j-pole/',
        title: 'J-Pole Antenna Calculator',
        body: 'A J-shaped vertical for 2m and 70cm, from copper pipe or ladder line.',
      },
      {
        href: '/calculators/quarter-wave-vertical/',
        title: 'Quarter-Wave Vertical Calculator',
        body: 'One 234 / f radiator over radials — omni coverage on HF.',
      },
      {
        href: '/calculators/ground-plane/',
        title: 'Ground Plane Antenna Calculator',
        body: 'A quarter-wave whip with four sloping radials — the VHF classic.',
      },
    ],
  },
  {
    sec: 'SEC. 03',
    title: 'STATION SAFETY & FEEDLINE',
    cards: [
      {
        href: '/calculators/rf-exposure/',
        title: 'RF Exposure Calculator',
        body: 'Check your station against FCC MPE limits before you call CQ.',
        badge: 'PRO',
      },
      {
        href: '/calculators/coax-loss/',
        title: 'Coax Loss Calculator',
        body: 'How much signal your feedline loses per 100 ft at your frequency.',
        badge: 'PRO',
      },
    ],
  },
]

const NEXT = [
  { href: '/ham-radio/band-plan/', label: 'Band plan' },
  { href: '/ham-radio/frequencies/', label: 'Frequency chart' },
  { href: '/propagation/', label: 'Propagation' },
  { href: '/practice-exam/technician/', label: 'License exam simulator' },
]

export function CalculatorsHub() {
  useSEO('/calculators/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">TOOLS</p>
          <h1 className="tool-h1">Ham Radio Calculators</h1>
          <p className="tool-sub">
            Enter a frequency, get the length you cut — dimensions for every common antenna, in feet and meters.
          </p>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.sec}>
            <SectionHead sec={s.sec} title={s.title} />
            <div className="hub-grid">
              {s.cards.map((c) => (
                <Link key={c.href} to={c.href} className="card hub-card card--topbar">
                  <div className="card__pad hub-card__pad">
                    <div className="hub-card__head">
                      <h2 className="hub-card__title">{c.title}</h2>
                      {c.badge ? <TierBadge tier={c.badge} /> : null}
                    </div>
                    <p className="hub-card__body">{c.body}</p>
                    <span className="hub-card__cta mono">Open →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <SectionHead title="WHERE TO NEXT" />
        <div className="related-chips">
          {NEXT.map((n) => (
            <Link key={n.href} to={n.href} className="related-chip mono">
              {n.label} →
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  )
}
