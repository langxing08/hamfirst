import { useEffect, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { QuickEntry } from '../../components/logbook/QuickEntry'
import { useLogbook } from '../../components/logbook/useLogbook'
import { TierBadge } from '../../components/ui/Tools'
import { NotifyMe } from '../../components/ui/NotifyMe'
import { COMING_SOON } from '../../data/pricing'
import { useImeInput } from '../../lib/ime'
import {
  bandFromFreq,
  newId,
  utcNow,
  validCall,
  validDate,
  validFreq,
  validTime,
  type QsoEntry,
  type QsoMode,
} from '../../lib/logbook'
import { useSEO } from '../../seo'

type Mode = 'full' | 'quick' | 'voice'

const MODES: QsoMode[] = ['SSB', 'CW', 'FT8', 'FM']
const BANDS = ['160m', '80m', '60m', '40m', '30m', '20m', '17m', '15m', '12m', '10m', '6m', '2m', '70cm']

/**
 * 录入三式 NEW ENTRY（lb2-3/4）：FULL FORM / QUICK LINE / VOICE LOGGING [PRO]。
 * Save QSO=回 OVERVIEW（列表顶新行）；语音速记=未上线说明卡+Notify me（R17.6，假演示已下线）。
 */
export function NewEntryPage() {
  useSEO('/logbook/new-entry/')
  const [mode, setMode] = useState<Mode>('full')
  const { add } = useLogbook(false)

  return (
    <Layout>
      <WorkbenchShell title="Log a contact." current="/logbook/new-entry/">
        <div className="lb-modes mono-tabs" role="tablist" aria-label="Ways to log">
          <button type="button" className={mode === 'full' ? 'on' : ''} onClick={() => setMode('full')}>
            FULL FORM
          </button>
          <button type="button" className={mode === 'quick' ? 'on' : ''} onClick={() => setMode('quick')}>
            QUICK LINE
          </button>
          <button
            type="button"
            className={mode === 'voice' ? 'on' : ''}
            onClick={() => setMode('voice')}
          >
            VOICE LOGGING <TierBadge tier="PRO" />
          </button>
        </div>

        {mode === 'full' ? <FullForm onAdd={add} /> : null}
        {mode === 'quick' ? (
          <div className="lb-quick-solo">
            <QuickEntry onAdd={add} />
          </div>
        ) : null}
        {mode === 'voice' ? <VoiceComingSoon /> : null}
      </WorkbenchShell>
    </Layout>
  )
}

/** 完整表单（8 核心字段两列网格 + MORE ADIF FIELDS 折叠区） */
function FullForm({ onAdd }: { onAdd: (e: QsoEntry) => boolean }) {
  // R17.3 预渲染：日期/时间初始值留空，不在 SSR 产物里烘焙构建时刻（每次 build 都会变、上线后还是旧值）；
  // 水合后挂载即填当前 UTC（与 reset 行为一致）
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  useEffect(() => {
    const now = utcNow()
    setDate(now.dateUtc)
    setTime(now.timeUtc)
  }, [])
  const call = useImeInput({ clean: (v) => v.toUpperCase() })
  const [freq, setFreq] = useState('')
  const [band, setBand] = useState('')
  const [mode, setMode] = useState<QsoMode>('SSB')
  const [rstSent, setRstSent] = useState('')
  const [rstRcvd, setRstRcvd] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [grid, setGrid] = useState('')
  const [power, setPower] = useState('')
  const [comments, setComments] = useState('')
  const [pota, setPota] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const freqBand = bandFromFreq(validFreq(freq) ?? NaN)

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!validDate(date)) return setErr('DATE needs YYYY-MM-DD')
    if (!validTime(time)) return setErr('TIME needs HH:MM in UTC')
    if (!validCall(call.value)) return setErr('CALL needs at least 3 letters or digits')
    if (!validFreq(freq)) return setErr('FREQ needs a number in MHz')
    const ok = onAdd({
      id: newId(),
      dateUtc: date,
      timeUtc: time,
      call: call.value.trim().toUpperCase(),
      freqMhz: freq.trim(),
      band: band || freqBand,
      mode,
      rstSent: mode === 'FT8' ? '—' : rstSent.trim() || '—',
      rstRcvd: mode === 'FT8' ? '—' : rstRcvd.trim() || '—',
      grid: grid.trim() || undefined,
      powerW: power.trim() || undefined,
      comments: comments.trim() || undefined,
      potaRef: pota.trim() || undefined,
      source: 'MANUAL',
    })
    if (!ok) {
      window.location.assign('/logbook/')
      return
    }
    // Save QSO=回 OVERVIEW（列表顶新行，冻结跳转注释 §3）
    window.location.assign('/logbook/')
  }

  const reset = () => {
    const n = utcNow()
    setDate(n.dateUtc)
    setTime(n.timeUtc)
    call.setValue('')
    setFreq('')
    setBand('')
    setMode('SSB')
    setRstSent('')
    setRstRcvd('')
    setGrid('')
    setPower('')
    setComments('')
    setPota('')
    setErr(null)
  }

  return (
    <div className="lb-entry-grid">
      <form className="card card__pad lb-form" onSubmit={submit} onReset={reset}>
        <div className="lb-form__grid">
          <Field label="DATE (UTC)">
            <input className="input input--mono" inputMode="numeric" value={date} onChange={(e) => setDate(e.target.value)} placeholder="2026-10-28" />
          </Field>
          <Field label="TIME (UTC)">
            <input className="input input--mono" inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} placeholder="21:04" />
          </Field>
          <Field label="CALL">
            <input className="input input--mono" autoCapitalize="characters" spellCheck={false} value={call.value} {...call.imeProps} placeholder="K5DBC" />
          </Field>
          <Field label="FREQ (MHZ)">
            <input className="input input--mono" inputMode="decimal" value={freq} onChange={(e) => setFreq(e.target.value)} placeholder="14.074" />
          </Field>
          <Field label="BAND" hint={freqBand ? `FROM FREQ: ${freqBand}` : undefined}>
            <select className="input input--mono" value={band || freqBand} onChange={(e) => setBand(e.target.value)}>
              <option value="">—</option>
              {(band || freqBand ? [band || freqBand, ...BANDS.filter((b) => b !== (band || freqBand))] : BANDS).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </Field>
          <Field label="MODE">
            <select className="input input--mono" value={mode} onChange={(e) => setMode(e.target.value as QsoMode)}>
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field label="RST SENT">
            <input className="input input--mono" inputMode="numeric" value={rstSent} onChange={(e) => setRstSent(e.target.value)} placeholder={mode === 'FT8' ? '—' : '59'} disabled={mode === 'FT8'} />
          </Field>
          <Field label="RST RCVD">
            <input className="input input--mono" inputMode="numeric" value={rstRcvd} onChange={(e) => setRstRcvd(e.target.value)} placeholder={mode === 'FT8' ? '—' : '57'} disabled={mode === 'FT8'} />
          </Field>
        </div>

        <button type="button" className="lb-more-toggle mono" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>
          MORE ADIF FIELDS {moreOpen ? '▲' : '▼'}
        </button>
        {moreOpen ? (
          <div className="lb-form__grid lb-form__grid--more">
            <Field label="GRID SQUARE">
              <input className="input input--mono" value={grid} onChange={(e) => setGrid(e.target.value.toUpperCase())} placeholder="" />
            </Field>
            <Field label="POWER (W)">
              <input className="input input--mono" inputMode="numeric" value={power} onChange={(e) => setPower(e.target.value)} placeholder="" />
            </Field>
            <Field label="POTA REF">
              <input className="input input--mono" value={pota} onChange={(e) => setPota(e.target.value.toUpperCase())} placeholder="" />
            </Field>
            <Field label="COMMENTS" wide>
              <input className="input" value={comments} onChange={(e) => setComments(e.target.value)} placeholder="" />
            </Field>
          </div>
        ) : null}

        <div className="lb-form__actions">
          <button type="submit" className="btn btn--primary">
            SAVE QSO
          </button>
          <button type="button" className="btn btn--outline" onClick={reset}>
            RESET
          </button>
        </div>
        {err ? <p className="input-error">{err}</p> : null}
      </form>

      <aside className="card card__pad lb-voice-card" aria-label="Voice logging">
        <h2 className="lb-panel-tag mono">VOICE LOGGING</h2>
        <p className="lb-voice-card__body">
          Speak the contact while it is fresh. We turn the recording into a draft QSO for you to
          review and confirm.
        </p>
        <p className="lb-voice-card__quota mono">
          {COMING_SOON.toUpperCase()} · 60 MINUTES A MONTH
        </p>
        <NotifyMe
          source="log_placeholder"
          label="NOTIFY ME"
          lead="Leave your email and we'll tell you when voice logging ships."
        />
      </aside>
    </div>
  )
}

/**
 * 语音速记（R17.6 下线假演示）：原 VoiceDemo 是 1.2 秒定时器 + 写死 K5DBC 的假草稿，
 * 「RECORD A CONTACT → CONFIRM ✓ SEE IT IN THE LOG」会把假通联写进用户本地日志。
 * 现改为未上线说明卡（口径=定价卡「Voice logging, 60 min/month — coming soon」）+ Notify me。
 * 同页侧栏卡同口径，保证任一模式下同屏只有一个 Notify me。
 */
function VoiceComingSoon() {
  return (
    <div className="card card__pad lb-voice-card">
      <h2 className="lb-panel-tag mono">VOICE LOGGING</h2>
      <p className="lb-voice-card__body">
        Speak the contact while it is fresh. We turn the recording into a draft QSO for you to
        review and confirm.
      </p>
      <p className="lb-voice-card__quota mono">
        {COMING_SOON.toUpperCase()} · 60 MINUTES A MONTH
      </p>
      <NotifyMe
        source="log_placeholder"
        label="NOTIFY ME"
        lead="Leave your email and we'll tell you when voice logging ships."
      />
    </div>
  )
}

function Field({
  label,
  hint,
  wide,
  children,
}: {
  label: string
  hint?: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <label className={`lb-field ${wide ? 'lb-field--wide' : ''}`}>
      <span className="lb-field__label mono">
        {label}
        {hint ? <span className="lb-field__hint mono"> {hint}</span> : null}
      </span>
      {children}
    </label>
  )
}
