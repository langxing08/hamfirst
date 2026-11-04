import { useEffect, useRef, useState } from 'react'
import { probeGoogleStart, SIGNIN_URL } from '../../lib/session'

/**
 * 登录降级卡（R8.13c 引入；R11.3 起只在异常态出现）：
 * 正常路径页头 Sign in 直连 /api/auth/google/start（302 已实测通），
 * 本卡仅当探测 start 失败/返回非 302 时弹出（initialPhase='degraded'），
 * 文案走「登录暂不可用」口径，绝不渲染原始 JSON。
 * 引导卡正常态代码保留（异常卡内 Try again 复用其 Google 按钮路径）。
 */

/** 甜头三条（任务口径逐条对应，不自创利益点） */
const BENEFITS = [
  '30 answer explanations every month',
  'Score history for every practice test',
  'Your callsign and progress, synced across devices',
] as const

export function SignInModal({ onClose, initialPhase = 'idle' }: { onClose: () => void; initialPhase?: 'idle' | 'degraded' }) {
  const [phase, setPhase] = useState<'idle' | 'degraded'>(initialPhase)
  const [busy, setBusy] = useState(false)
  const xRef = useRef<HTMLButtonElement>(null)

  // 开卡即聚焦关闭钮（键盘可达，与下拉/抽屉同约定）；Esc 关闭
  useEffect(() => {
    xRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function onGoogle() {
    if (busy) return
    setBusy(true)
    const r = await probeGoogleStart()
    if (r === 'redirect') {
      window.location.href = SIGNIN_URL
      return
    }
    setBusy(false)
    setPhase('degraded')
  }

  return (
    <>
      <button
        type="button"
        className="drawer-backdrop signin-modal__scrim"
        aria-label="Close sign-in"
        onClick={onClose}
      />
      <div className="signin-modal card card--topbar" role="dialog" aria-modal="true" aria-label="Sign in">
        <div className="card__pad signin-modal__pad">
          <div className="gate-card__head">
            <span className="eyebrow-tag">ACCOUNT</span>
            <button ref={xRef} type="button" className="signin-modal__x mono" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>

          {phase === 'degraded' ? (
            <>
              <p className="signin-modal__title">Sign-in is temporarily unavailable</p>
              <p className="signin-modal__sentence">
                We couldn&apos;t reach Google sign-in just now. Please try again in a minute —
                practice tests keep working without an account.
              </p>
              <div className="gate-card__cta">
                <button type="button" className="btn btn--primary" onClick={onGoogle} disabled={busy}>
                  {busy ? 'Connecting…' : 'Try again'}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="signin-modal__title">Sign in to keep your progress</p>
              <ul className="signin-modal__benefits">
                {BENEFITS.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className="gate-card__cta">
                <button type="button" className="btn--google" onClick={onGoogle} disabled={busy}>
                  <img src="/brand/google-g.svg" alt="" width="18" height="18" />
                  {busy ? 'Connecting…' : 'Sign in with Google'}
                </button>
              </div>
              <p className="signin-modal__note mono">Google sign-in is the only account step.</p>
            </>
          )}
        </div>
      </div>
    </>
  )
}
