import { useState } from 'react'
import { useImeInput } from '../../lib/ime'
import {
  bandFromFreq,
  newId,
  utcNow,
  validCall,
  validFreq,
  validTime,
  type QsoEntry,
  type QsoMode,
} from '../../lib/logbook'

const MODES: QsoMode[] = ['SSB', 'CW', 'FT8', 'FM']

/**
 * 快速录入条（一行式，设计包 §1-A / §2-A QUICK LINE 同款）。
 * Enter 提交；就地追加列表行不跳页（跳转注释 §3）。
 */
export function QuickEntry({ onAdd }: { onAdd: (e: QsoEntry) => void }) {
  const [freq, setFreq] = useState('')
  const call = useImeInput({ clean: (v) => v.toUpperCase() })
  // spread 拆开以保持与既有用法一致（ime.ts 返回 { value, setValue, imeProps }）

  const [mode, setMode] = useState<QsoMode>('SSB')
  const [time, setTime] = useState(() => utcNow().timeUtc)
  const [err, setErr] = useState<string | null>(null)

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const f = validFreq(freq)
    if (!validCall(call.value)) return setErr('CALL needs at least 3 letters or digits')
    if (!f) return setErr('FREQ needs a number in MHz')
    if (!validTime(time)) return setErr('TIME needs HH:MM in UTC')
    const now = utcNow()
    const entry: QsoEntry = {
      id: newId(),
      dateUtc: now.dateUtc,
      timeUtc: time,
      call: call.value.trim().toUpperCase(),
      freqMhz: freq.trim(),
      band: bandFromFreq(f),
      mode,
      rstSent: '—',
      rstRcvd: '—',
      source: 'QUICK',
    }
    onAdd(entry)
    call.setValue('')
    setTime(now.timeUtc)
    setErr(null)
  }

  return (
    <section className="card lb-quick" aria-label="Quick entry">
      <form className="lb-quick__form" onSubmit={submit}>
        <label className="lb-field">
          <span className="lb-field__label mono">FREQ (MHZ)</span>
          <input
            className="input input--mono lb-field__input"
            inputMode="decimal"
            value={freq}
            onChange={(e) => setFreq(e.target.value)}
            placeholder="7.200"
          />
        </label>
        <label className="lb-field">
          <span className="lb-field__label mono">CALL</span>
          <input
            className="input input--mono lb-field__input"
            autoCapitalize="characters"
            spellCheck={false}
            value={call.value}
            {...call.imeProps}
            placeholder="K2ABC"
          />
        </label>
        <label className="lb-field">
          <span className="lb-field__label mono">MODE</span>
          <select
            className="input input--mono lb-field__input"
            value={mode}
            onChange={(e) => setMode(e.target.value as QsoMode)}
          >
            {MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="lb-field">
          <span className="lb-field__label mono">TIME (UTC)</span>
          <input
            className="input input--mono lb-field__input"
            inputMode="numeric"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            placeholder="21:04"
          />
        </label>
        <button type="submit" className="btn btn--primary lb-quick__btn">
          LOG IT
        </button>
      </form>
      <p className="lb-quick__hint">{err ?? 'Enter logs it. Fill in the rest later from the row.'}</p>
    </section>
  )
}
