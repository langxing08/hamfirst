import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../../components/layout/Layout'
import { SectionHead } from '../../components/ui/Tools'
import { cw } from '../../lib/cw'
import { useSEO } from '../../seo'

const LEARN = [
  {
    href: '/morse-code/trainer/',
    eyebrow: 'CW TRAINER',
    title: 'Listen, then pick what you heard',
    body: 'Audio drills with instant right-or-wrong feedback. Start with a few letters and grow from there.',
    cta: 'Open the trainer',
  },
  {
    href: '/morse-code/learn/',
    eyebrow: 'GUIDE',
    title: 'How to Learn CW',
    body: 'A plain-English path from dits and dahs to your first contact.',
    cta: 'Read the guide',
  },
  {
    href: '/morse-code/radio/',
    eyebrow: 'RADIO',
    title: 'Morse Code Radio',
    body: 'How Morse is sent and received on the air — which bands carry CW, and how to make your first radio contact.',
    cta: 'Open the guide',
  },
]

const REFERENCE = [
  {
    href: '/morse-code/chart/',
    eyebrow: 'CHART & POSTER',
    title: 'The full chart, clickable',
    body: 'All 26 letters and 10 digits. Click any character to hear it, or print the whole chart.',
    cta: 'Open the chart',
  },
  {
    href: '/morse-code/abbreviations/',
    eyebrow: 'ABBREVIATIONS',
    title: 'Talk CW shorthand',
    body: 'CQ, 73, QTH — build your first CQ and keep the full shorthand reference at hand.',
    cta: 'Open the abbreviations',
  },
  {
    href: '/morse-code/alphabet/',
    eyebrow: 'ALPHABET',
    title: 'One page per character',
    body: 'A to Z and 0 to 9 — every character with its sound and its story.',
    cta: 'Browse the alphabet',
  },
]

const TOOLS = [
  {
    href: '/morse-code/translator/',
    eyebrow: 'TRANSLATOR',
    title: 'Text ⇄ Morse',
    body: 'Type any text and hear it as Morse — or paste dots and dashes and read them back.',
    cta: 'Open the translator',
  },
  {
    href: '/phonetic-alphabet/',
    eyebrow: 'PHONETICS',
    title: 'Phonetic Alphabet',
    body: 'Alpha, Bravo, Charlie — the voice side of clear communication.',
    cta: 'Open phonetics',
  },
]

export function MorseHub() {
  useSEO('/morse-code/')
  const [playing, setPlaying] = useState(false)
  const handle = useRef<{ stop(): void } | null>(null)

  useEffect(() => () => handle.current?.stop(), [])

  const playCQ = () => {
    if (playing) {
      handle.current?.stop()
      setPlaying(false)
      return
    }
    handle.current = cw.play({
      text: 'CQ',
      wpm: 20,
      onDone: () => setPlaying(false),
    })
    setPlaying(true)
  }

  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">MORSE CODE</p>
          <h1 className="tool-h1">Learn Morse Code</h1>
          <p className="tool-sub">
            Train your ear with real audio drills, keep the full chart at your side, and take the alphabet one
            character at a time.
          </p>
        </header>

        <div className="card card--topbar cq-demo">
          <div className="card__pad">
            <p className="cq-demo__label mono">
              HEAR IT RIGHT NOW <span className="cq-demo__meta">AUDIO DEMO // 20 WPM // 700 HZ</span>
            </p>
            <p className="cq-demo__line">
              CQ is how every CW conversation starts — two letters: C · Q
            </p>
            <p className="cq-demo__morse mono">-.-. --.-</p>
            <div className="cq-demo__actions">
              <button
                type="button"
                className={`btn ${playing ? 'btn--outline' : 'btn--primary'}`}
                onClick={playCQ}
              >
                {playing ? '■ Stop' : '▶ Play CQ'}
              </button>
              <span className="cq-demo__status mono">{playing ? 'PLAYING' : 'STANDBY'}</span>
            </div>
            <p className="cq-demo__note">Sound on — each letter plays at the speed you&rsquo;ll hear on air.</p>
          </div>
        </div>

        <SectionHead title="LEARN" />
        <div className="deepdive-grid deepdive-grid--3">
          {LEARN.map((c) => (
            <Link key={c.href} to={c.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <p className="deepdive-card__eyebrow mono">{c.eyebrow}</p>
                <h2 className="deepdive-card__title">{c.title}</h2>
                <p className="deepdive-card__body">{c.body}</p>
                <span className="deepdive-card__cta mono">{c.cta} →</span>
              </div>
            </Link>
          ))}
        </div>

        <SectionHead title="REFERENCE" />
        <div className="deepdive-grid deepdive-grid--3">
          {REFERENCE.map((c) => (
            <Link key={c.href} to={c.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <p className="deepdive-card__eyebrow mono">{c.eyebrow}</p>
                <h2 className="deepdive-card__title">{c.title}</h2>
                <p className="deepdive-card__body">{c.body}</p>
                <span className="deepdive-card__cta mono">{c.cta} →</span>
              </div>
            </Link>
          ))}
        </div>

        <SectionHead title="TOOLS" />
        <div className="deepdive-grid deepdive-grid--3">
          {TOOLS.map((c) => (
            <Link key={c.href} to={c.href} className="card deepdive-card card--topbar">
              <div className="card__pad">
                <p className="deepdive-card__eyebrow mono">{c.eyebrow}</p>
                <h2 className="deepdive-card__title">{c.title}</h2>
                <p className="deepdive-card__body">{c.body}</p>
                <span className="deepdive-card__cta mono">{c.cta} →</span>
              </div>
            </Link>
          ))}
        </div>

        <footer className="tool-foot-links">
          <Link to="/ham-radio/band-plan/" className="tool-foot-link">
            Where you can operate, band by band{' '}
            <span className="tool-foot-link__label">Ham Radio Bands →</span>
          </Link>
          <Link to="/morse-code/translator/" className="tool-foot-link">
            Convert text ⇄ Morse instantly{' '}
            <span className="tool-foot-link__label">Morse Code Translator →</span>
          </Link>
          <Link to="/study/ham-radio-hobby/" className="tool-foot-link">
            Brand new to radio? Start at the very beginning{' '}
            <span className="tool-foot-link__label">Ham Radio Hobby Guide →</span>
          </Link>
        </footer>

        <div className="hub-bottom-bar">
          <p>Curious where CW fits? It starts with a license.</p>
          <Link to="/practice-exam/technician/" className="btn btn--outline btn--sm">
            Try a practice exam →
          </Link>
        </div>
      </div>
    </Layout>
  )
}
