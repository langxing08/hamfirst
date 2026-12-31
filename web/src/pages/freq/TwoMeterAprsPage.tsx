import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { useSEO } from '../../seo'

const APRS_SOURCE_HREF = 'https://www.aprs.org/aprs11.html'

const REGIONAL_ROWS = [
  { region: 'United States & Canada', mhz: '144.390 MHz', note: 'The primary North American APRS channel — default in every tracker and handheld with a built-in APRS preset.' },
  { region: 'Europe', mhz: '144.800 MHz', note: 'The agreed European APRS channel in most countries; a few national plans deviate, so check the local band plan when traveling.' },
  { region: 'United Kingdom', mhz: '144.800 MHz', note: 'Follows the European allocation — 144.800 MHz is the working APRS channel.' },
  { region: 'Japan', mhz: '144.6625 MHz', note: 'A common Japanese APRS listing, with 144.575 MHz also seen on regional frequency tables.' },
  { region: 'Australia & New Zealand', mhz: '145.175 MHz', note: 'Both countries moved APRS into the 2 m FM segment around 145.175 MHz — a reminder to verify locally.' },
]

const DIGI_STEPS = [
  { step: '1', action: 'Your tracker transmits the packet on the APRS channel with a path — a list of relay hops the packet may use.' },
  { step: '2', action: 'WIDE1-1 asks for one hop of help from a nearby digipeater or a home-station "fill-in" digi. Use WIDE1-1,WIDE2-2 as a mobile starter path.' },
  { step: '3', action: 'Each digipeater that forwards the packet decrements the WIDEn count, so a packet never hops farther than you asked.' },
  { step: '4', action: 'Keep paths short in cities — WIDE1-1 alone often reaches an igate. Long paths like WIDE3-3 flood the channel for everyone.' },
  { step: '5', action: 'Fill-in digipeaters (often home stations) respond to WIDE1 only, adding coverage in valleys and urban shadows without adding long-haul hops.' },
  { step: '6', action: 'An igate is the end of the line: it forwards your packet to the internet APRS-IS network, where maps and dashboards pick it up.' },
]

const PATH_ROWS = [
  { path: 'WIDE1-1', use: 'Mobile / handheld default', note: 'One hop of help — reaches the nearest digi or fill-in station.' },
  { path: 'WIDE1-1,WIDE2-2', use: 'Recommended mobile path', note: 'Up to three forwarding digis total; a good balance of reach and channel load.' },
  { path: 'WIDE2-2', use: 'Fixed station', note: 'Home stations near a digi can skip WIDE1 so fill-in digis stay quiet.' },
]

const NEXT = [
  {
    href: '/ham-radio/frequencies/2-meter/',
    title: '2 Meter Band Plan',
    body: 'The full 144 – 148 MHz layout — repeaters, simplex and offsets.',
  },
  {
    href: '/ham-radio/frequencies/',
    title: 'Frequencies 101',
    body: 'Every band explained in plain English — where to start.',
  },
  {
    href: '/morse-code/',
    title: 'Morse Code Hub',
    body: 'Trainer, chart and translator for the other operator skill.',
  },
]

export function TwoMeterAprsPage() {
  useSEO('/ham-radio/frequencies/2-meter-aprs/')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES — APRS DEEP DIVE</p>
          <h1 className="tool-h1">2 Meter APRS Frequency</h1>
          <p className="tool-sub">\            The 2 meter APRS frequency is <span className="mono">144.390 MHz</span> in the United States — the channel where position beacons, weather reports and track maps flow. Here is the channel, its regional variants, and how digipeaters move your packets.
          </p>
        </header>

        <SectionHead title="THE US APRS CHANNEL — 144.390 MHZ" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="offset-rules__one mono">144.390 MHz — the US APRS channel, FM, 1200 baud AFSK on an ordinary 2 m voice radio.</p>
            <p>
              APRS — the Automatic Packet Reporting System — runs on a single shared channel by design. In the United
              States that channel is <span className="mono">144.390 MHz</span>: every tracker, every digipeater and every
              igate listens there, which is exactly why the network works. Program it into any 2 m FM radio, feed it
              GPS data, and your position appears on the map. The frequency table maintained by the APRS system's
              originator at{' '}
              <a href={APRS_SOURCE_HREF} target="_blank" rel="noopener noreferrer">
                APRS.org
              </a>{' '}
              is the primary source for the channel list used here.
            </p>
            <p>
              The channel sits inside the 2 m FM segment you already use for repeaters and simplex — same band,
              same radio, just a different kind of traffic. Because it is one shared frequency, APRS etiquette is
              simple: transmit short beacons, keep paths short, and let the network's own pace do the work.
            </p>
          </div>
        </div>

        <SectionHead title="REGIONAL VARIATIONS — CHECK BEFORE YOU TRAVEL" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              144.390 MHz is the North American answer, not the global one. Most of Europe settled on
              <span className="mono"> 144.800 MHz</span>, Japan lists <span className="mono">144.6625 MHz</span>{' '}
              (with 144.575 MHz also on the tables), and Oceania moved APRS up near 145.175 MHz. Reprogram your
              tracker when you cross a border:
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>REGION</th>
                  <th>FREQUENCY</th>
                  <th>NOTES</th>
                </tr>
              </thead>
              <tbody>
                {REGIONAL_ROWS.map((r) => (
                  <tr key={r.region}>
                    <td>{r.region}</td>
                    <td className="mono">{r.mhz}</td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="table-note mono">
              Confirm the local channel on the APRS.org frequency table or the national band plan before driving abroad.
            </p>
          </div>
        </div>

        <SectionHead title="DIGIPEATER BASICS — HOW YOUR PACKET TRAVELS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              A digipeater is a station that hears your packet and retransmits it, extending your reach beyond
              line of sight. Unlike a voice repeater it has no separate input frequency — everything happens on
              the same APRS channel, one listen-then-repeat at a time.
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>HOW IT WORKS</th>
                </tr>
              </thead>
              <tbody>
                {DIGI_STEPS.map((s) => (
                  <tr key={s.step}>
                    <td className="mono">{s.step}</td>
                    <td>{s.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <SectionHead title="CHOOSING A PATH — WIDE1-1 AND FRIENDS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              The path is the hop budget your packet carries. Start short — you can always lengthen it later, and
              the network will thank you for it:
            </p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>PATH</th>
                  <th>WHO USES IT</th>
                  <th>WHY</th>
                </tr>
              </thead>
              <tbody>
                {PATH_ROWS.map((r) => (
                  <tr key={r.path}>
                    <td className="mono">{r.path}</td>
                    <td>{r.use}</td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Fill-in digipeaters deserve a special mention: these are ordinary home stations that volunteer to
              answer <span className="mono">WIDE1</span> requests only. They patch coverage into valleys, urban
              canyons and mobile dead zones that the big tower digis miss — and because they ignore
              <span className="mono"> WIDE2</span> and beyond, they never add unwanted long-haul hops.
            </p>
          </div>
        </div>

        <SectionHead title="PUTTING THE FREQUENCY TO WORK" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p>
              To get on APRS you need three things: a radio that covers <span className="mono">144.390 MHz</span> FM,
              a packet modem (built into most modern handhelds, or a sound-card interface on older gear) and a
              source of position data — a GPS receiver, or a fixed location you type in for a home station. Set
              your beacon rate to match your movement: every couple of minutes while driving, every 20 – 30
              minutes when parked.
            </p>
            <p>
              If you already know your way around{' '}
              <Link to="/ham-radio/frequencies/2-meter/">the 2 meter band</Link>, APRS asks for nothing new — it
              reuses the same FM simplex discipline. And because APRS beacons are just data, any radio that can
              transmit FM simplex — including the{' '}
              <Link to="/ham-radio/frequencies/70-centimeter/">70 cm band</Link> at 440 MHz in some regions — can
              carry them.
            </p>
            <p>
              New to the hobby entirely? The{' '}
              <Link to="/ham-radio/frequencies/">frequencies primer</Link> explains what bands and channels are,
              and the <Link to="/morse-code/">morse code hub</Link> covers the other classic skill every operator
              eventually picks up.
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
