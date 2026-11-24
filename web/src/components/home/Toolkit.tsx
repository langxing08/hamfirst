import { COMING_SOON } from '../../data/pricing'

const CELLS = [
  { title: 'Calculators', sub: 'Dipole, EFHW, coax loss & more', href: '/calculators/' },
  { title: 'Frequencies', sub: '2m · 70cm · NOAA · ISS', href: '/ham-radio/frequencies/' },
  { title: 'Band plan', sub: 'US allocations, printable', href: '/ham-radio/band-plan/' },
  { title: 'Logbook', sub: `LoTW · QRZ sync — ${COMING_SOON}`, href: '/logbook/' },
]

/** Operators' toolkit 四格（v8 终稿） */
export function Toolkit() {
  return (
    <section className="toolkit" aria-label="Operators' toolkit">
      <h2>Operators&rsquo; toolkit</h2>
      <div className="opskit-cells">
        {CELLS.map((c) => (
          <a className="opcell" href={c.href} key={c.href}>
            <b>{c.title}</b>
            <span>{c.sub}</span>
          </a>
        ))}
      </div>
    </section>
  )
}
