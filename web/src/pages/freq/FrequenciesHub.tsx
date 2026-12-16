import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { ChipGroup, SectionHead, GateFlow } from '../../components/ui/Tools'
import { useImeInput } from '../../lib/ime'
import {
  LICENSES,
  MODES,
  YOUR_BANDS_TECH,
  determine,
  locate,
  type License,
  type Mode,
} from '../../data/ham-bands'
import { DEEP_DIVES, WALLET_PREVIEW, WALLET_GATE } from '../../data/band-plan'
import { useSEO } from '../../seo'

export function FrequenciesHub() {
  useSEO('/ham-radio/frequencies/')
  // —— CAN I OPERATE HERE ——
  const check = useImeInput({ clean: (v) => v.replace(/[^\d.]/g, '') })
  const [checked, setChecked] = useState(false)
  const result = useMemo(
    () => (checked ? determine(Number(check.value)) : null),
    [checked, check.value],
  )

  // —— WHERE SHOULD I OPERATE ——
  const [license, setLicense] = useState<License>('TECHNICIAN')
  const [mode, setMode] = useState<Mode>('FT8')
  const loc = locate(license, mode)

  // —— GO DEEPER ——
  const [walletLicense, setWalletLicense] = useState<License>('TECHNICIAN')
  const [gateOpen] = useState(false)

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">FREQUENCIES</p>
          <h1 className="tool-h1">Ham Radio Frequencies</h1>
          <p className="tool-sub">
            Type a frequency to see what is allowed there — or start from your mode and license, then read the full
            table.
          </p>
        </header>

        {/* ============ CAN I OPERATE HERE ============ */}
        <SectionHead title="CAN I OPERATE HERE?" />
        <div className="card card--topbar">
          <div className="card__pad">
            <div className="freq-check-row">
              <input
                className="input input--mono freq-check-input"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Try 146.940"
                aria-label="Frequency in MHz"
                value={check.value}
                {...check.imeProps}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setChecked(true)
                }}
              />
              <button type="button" className="btn btn--primary" onClick={() => setChecked(true)}>
                Check
              </button>
            </div>
            {result && result.kind === 'ok' && result.info ? (
              <div className="freq-result">
                <div className="freq-result__head">
                  <span className="freq-result__mhz mono">{result.mhz.toFixed(3)} MHz</span>
                  <span className="freq-result__where mono">{result.info.segment}</span>
                </div>
                <dl className="freq-result__grid">
                  <div>
                    <dt className="mono">LICENSE</dt>
                    <dd>{result.info.license}</dd>
                  </div>
                  <div>
                    <dt className="mono">MODES</dt>
                    <dd>{result.info.modes}</dd>
                  </div>
                  <div>
                    <dt className="mono">POWER</dt>
                    <dd>{result.info.power}</dd>
                  </div>
                </dl>
                <p className="freq-result__note">{result.info.note}</p>
              </div>
            ) : null}
            {result && result.kind === 'error' ? (
              <div className="freq-result freq-result--err">
                <div className="freq-result__head">
                  <span className="freq-result__mhz mono">{result.mhz.toFixed(3)} MHz</span>
                  <span className="freq-result__where mono">NOT IN AN AMATEUR BAND</span>
                </div>
                <p className="freq-result__note">
                  That frequency sits outside the US amateur allocations. Nearest places you can operate:
                </p>
                <ul className="freq-result__near mono">
                  {result.nearest?.map((n) => (
                    <li key={n.band}>
                      {n.band} — {n.range}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        {/* ============ WHERE SHOULD I OPERATE ============ */}
        <SectionHead title="WHERE SHOULD I OPERATE?" />
        <div className="card card--topbar">
          <div className="card__pad">
            <p className="chips-label mono">LICENSE</p>
            <ChipGroup
              ariaLabel="License"
              options={LICENSES.map((l) => ({ key: l, label: l }))}
              value={license}
              onChange={setLicense}
            />
            <p className="chips-label mono">MODE</p>
            <ChipGroup
              ariaLabel="Mode"
              options={MODES.map((m) => ({ key: m, label: m }))}
              value={mode}
              onChange={setMode}
            />
            <div className="locator-result">
              <div className="locator-result__power mono">{loc.power}</div>
              <div className="locator-result__cols">
                <div>
                  <p className="locator-col__k mono">YOUR SEGMENTS</p>
                  {loc.segments.map((s) => (
                    <p key={s.mhz} className="locator-col__row">
                      <span className="mono">{s.mhz}</span> — {s.where}
                    </p>
                  ))}
                </div>
                <div>
                  <p className="locator-col__k mono">TRY THESE</p>
                  {loc.actionFreqs.map((a) => (
                    <p key={a.mhz} className="locator-col__row">
                      <span className="mono">{a.mhz}</span> — {a.what}
                    </p>
                  ))}
                </div>
              </div>
              <div className="locator-result__actions">
                <GateFlow
                  label="Save as preset"
                  tier="BASIC"
                  eyebrow="SAVED PRESETS"
                  title="Presets take Basic"
                  sentence="Save license and mode once — your starting frequency follows you across devices."
                  cta="Upgrade to Basic"
                  signin="Have Basic already? Sign in"
                />
              </div>
              <p className="signin-hint mono">Remember your license level across devices — Sign in</p>
            </div>
          </div>
        </div>

        {/* ============ YOUR BANDS ============ */}
        <SectionHead title="YOUR BANDS" />
        <div className="card card--topbar">
          <div className="card__pad">
            <ChipGroup
              ariaLabel="License for band table"
              options={LICENSES.map((l) => ({ key: l, label: l }))}
              value={license}
              onChange={setLicense}
            />
            <table className="spec-table your-bands-table">
              <thead>
                <tr>
                  <th>BAND</th>
                  <th>RANGE</th>
                  <th>ALLOWED</th>
                  <th>MODES</th>
                  <th>NOTE</th>
                </tr>
              </thead>
              <tbody>
                {YOUR_BANDS_TECH.map((r) => (
                  <tr key={r.band}>
                    <td className="mono">{r.band}</td>
                    <td className="mono">{r.range}</td>
                    <td className="mono">{r.allowed}</td>
                    <td>{r.modes}</td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {license !== 'TECHNICIAN' ? (
              <p className="table-note mono">
                {license === 'GENERAL'
                  ? 'General: every row above widens — CW windows grow into full CW/data, and voice opens on 80/40/20/15 m.'
                  : 'Extra: the full table — all bands, all segments, top of the CW windows.'}
              </p>
            ) : null}
          </div>
        </div>

        {/* ============ GO DEEPER ============ */}
        <SectionHead title="GO DEEPER" />
        <div className="wallet-grid">
          <div className="card card--topbar">
            <div className="card__pad">
              <ChipGroup
                ariaLabel="License for wallet card"
                options={LICENSES.map((l) => ({ key: l, label: l }))}
                value={walletLicense}
                onChange={setWalletLicense}
              />
              <div className="wallet-card-preview">
                <p className="wallet-card__band mono">{walletLicense} — US AMATEUR PRIVILEGES</p>
                {WALLET_PREVIEW.map((l) => (
                  <p key={l} className="wallet-card__line mono">
                    {l}
                  </p>
                ))}
              </div>
              <div className="wallet-card__actions">
                {!gateOpen ? (
                  <GateFlow
                    label="Print / Download"
                    tier="BASIC"
                    eyebrow={WALLET_GATE.eyebrow}
                    title={WALLET_GATE.title}
                    sentence={WALLET_GATE.sentence}
                    cta={WALLET_GATE.cta}
                    signin={WALLET_GATE.signin}
                  />
                ) : null}
              </div>
            </div>
          </div>
          <div className="gate-card card card--topbar wallet-guide">
            <div className="card__pad gate-card__pad">
              <div className="gate-card__head">
                <span className="eyebrow-tag">{WALLET_GATE.eyebrow}</span>
              </div>
              <p className="gate-card__title">{WALLET_GATE.title}</p>
              <p className="gate-card__sentence">{WALLET_GATE.sentence}</p>
              <div className="gate-card__cta">
                <Link to="/pricing/" className="btn btn--primary btn--sm">
                  {WALLET_GATE.cta}
                </Link>
              </div>
              <p className="gate-card__signin mono">{WALLET_GATE.signin}</p>
            </div>
          </div>
        </div>
        <p className="gate-note mono">Everything above stays open — these go further.</p>

        {/* ============ BAND DEEP DIVES ============ */}
        <SectionHead title="BAND DEEP DIVES" />
        <div className="deepdive-grid">
          {DEEP_DIVES.map((d) => (
            <Link key={d.title} to={d.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <h2 className="deepdive-card__title">{d.title}</h2>
                <p className="deepdive-card__body">{d.body}</p>
                <span className="deepdive-card__cta mono">Read the deep dive →</span>
              </div>
            </Link>
          ))}
        </div>

        <div className="hub-bottom-bar">
          <p>
            One page, every band? See the full{' '}
            <Link to="/ham-radio/band-plan/">Band Plan</Link>. Sending it in Morse instead? The <Link to="/morse-code/radio/">morse code radio</Link>{' '}
            guide explains how CW works on the air, and the{' '}
            <Link to="/morse-code/translator/">morse code translator</Link> converts text both
            ways. Or try{' '}
            <Link to="/study/iss-sstv/" className="study-next__link">
              receiving pictures from the ISS
            </Link>{' '}
            with the handheld you already own. Studying for the exam? The{' '}
            <Link to="/study/ham-radio-license-test/" className="study-next__link">
              ham radio license test guide
            </Link>{' '}
            covers the three test levels, fees and how to pass.
          </p>
          <Link to="/ham-radio/band-plan/" className="btn btn--outline btn--sm">
            Open the Band Plan →
          </Link>
        </div>
      </div>
    </Layout>
  )
}
