import { useId, useState } from 'react'
import { EMAIL_RE, joinWaitlist, type WaitlistSource } from '../../lib/session'

/**
 * 「Notify me」邮箱收集（R17.6，墨策 P0-2/P1-2）。
 * 取代「指向未上线功能 → /pricing/」的 PRO 按钮：留邮箱 → POST /api/waitlist。
 * 纪律：原位反馈不弹窗；失败只报可读原因，绝不假装成功；文案一句。
 * 按钮大小写随所在页面族：日志工作台全大写（NOTIFY ME），考试结果页 sentence case。
 */
export function NotifyMe({
  source,
  lead,
  label,
  doneLine,
  className = '',
}: {
  source: WaitlistSource
  /** 一句说明：收邮箱做什么用（只承诺 waitlist 真会做的事） */
  lead: string
  /** 按钮标签（随页面族大小写） */
  label: string
  /** 成功态那一句（须与 lead 说的是同一件事；缺省=功能上线通知口径） */
  doneLine?: string
  className?: string
}) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const value = email.trim()
    if (!EMAIL_RE.test(value)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError(null)
    const res = await joinWaitlist(value, source)
    setBusy(false)
    if (res.ok) {
      setDone(true)
      return
    }
    setError(
      res.code === 'RATE_LIMITED'
        ? 'Too many tries — try again in an hour.'
        : res.code === 'EMAIL_INVALID' || res.code === 'VALIDATION_FAILED'
          ? 'Enter a valid email address.'
          : 'Could not send just now — please try again.',
    )
  }

  if (done) {
    return (
      <p className={`notify__done ${className}`.trim()} role="status">
        {doneLine ?? 'You’re on the list ✓ We’ll email you when it ships.'}
      </p>
    )
  }

  return (
    <div className={`notify ${className}`.trim()}>
      <p className="notify__lead">{lead}</p>
      <form className="notify__form" onSubmit={submit} noValidate>
        <label className="visually-hidden" htmlFor={id}>
          Email
        </label>
        <input
          id={id}
          className={`input notify__input${error ? ' input-error' : ''}`}
          type="text"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        <button type="submit" className="btn btn--primary notify__btn" disabled={busy}>
          {busy ? 'Sending…' : label}
        </button>
      </form>
      {error ? (
        <p id={`${id}-err`} className="notify__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
