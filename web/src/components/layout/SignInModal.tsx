import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { TierBadge } from '../ui/Tools'
import { EMAIL_RE, probeGoogleStart, SIGNIN_URL } from '../../lib/session'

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
                <Button variant="google" block onClick={onGoogle} disabled={busy}>
                  {busy ? 'Connecting…' : undefined}
                </Button>
              </div>
              <p className="signin-modal__note mono">Google sign-in is the only account step.</p>
            </>
          )}
        </div>
      </div>
    </>
  )
}

/* ---------- 未登录购买步骤（结账链路 Change · 任务「未登录购买：Google 登录优先 + 邮箱兜底」） ----------
 * 未登录点击任一付费按钮 → 先进「登录或填邮箱」步骤，再到 Waffo 收银台，全程无死路：
 *  · Google 优先：开卡先问 GET /api/auth/config（google_login.available）定形态；可用 → Google 按钮
 *    （点击先 probeGoogleStart 复用登录降级探测：redirect → 跳 checkoutUrl——后端 302 Google 登录，
 *    next 回跳 checkout 端点，登录后自动继续本次购买；degraded → 就地落邮箱兜底）。
 *  · 邮箱兜底：config 判定 Google 不可用（或探测失败/用户改选）→ 购买邮箱表单（EMAIL_RE 同站内校验口径，
 *    ≤254 字符），onEmailContinue 由调用方把邮箱拼进 checkout 请求（?email=）——后端按邮箱
 *    find-or-create，权益绑购买邮箱。
 * startInEmail=true：后端「Google 不可用」回跳落点（/pricing?email_needed=1）直接进邮箱形态。
 * 样式：signin-modal 族骨架复用 + pricing.css 的 .purchase-step__*；色值零硬编码（只走 tokens）。 */

/** GET /api/auth/config 响应（只取本步骤消费的键；缺键/失败一律按「Google 可能可用」渲染，
 *  点击时 probeGoogleStart 再把一次关，degraded 就地落邮箱兜底） */
interface AuthConfigBody {
  google_login?: { available?: boolean }
}

type PurchaseStepPhase = 'checking' | 'google' | 'email'

export function PurchaseSignInModal({
  eyebrow,
  title,
  tier,
  checkoutUrl,
  onEmailContinue,
  onClose,
  startInEmail = false,
}: {
  eyebrow: string
  title: string
  /** BASIC / PRO 徽标（门控控件贴徽标纪律） */
  tier?: 'BASIC' | 'PRO'
  /** Google 分支落点：GET /api/pay/checkout?plan=…（后端 302 Google 登录，next 回跳自动续购） */
  checkoutUrl: string
  /** 邮箱兜底提交：调用方把邮箱拼进 checkout 请求（?email=…）并发起跳转 */
  onEmailContinue: (email: string) => void
  onClose: () => void
  /** true=直接进邮箱形态（后端 email_needed 回跳落点；此时服务端已判 Google 不可用） */
  startInEmail?: boolean
}) {
  const [phase, setPhase] = useState<PurchaseStepPhase>(startInEmail ? 'email' : 'checking')
  const [googleDown, setGoogleDown] = useState(startInEmail)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [submitBusy, setSubmitBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const xRef = useRef<HTMLButtonElement>(null)

  // 开卡即聚焦关闭钮（与 SignInModal 同约定）；Esc 关闭
  useEffect(() => {
    xRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Google 可用性判定（优先 /api/auth/config；失败/形状不对按可用渲染，点击时探测再把关）
  useEffect(() => {
    if (startInEmail) return
    let alive = true
    fetch('/api/auth/config', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? (r.json() as Promise<AuthConfigBody>) : null))
      .then((cfg) => {
        if (!alive) return
        if (cfg?.google_login?.available === false) {
          setGoogleDown(true)
          setPhase('email')
        } else {
          setPhase('google')
        }
      })
      .catch(() => {
        if (alive) setPhase('google')
      })
    return () => {
      alive = false
    }
  }, [startInEmail])

  async function onGoogle() {
    if (googleBusy) return
    setGoogleBusy(true)
    const r = await probeGoogleStart()
    if (r === 'redirect') {
      // 登录可用：跳 checkout 端点（后端 302 /api/auth/google/start?next=回跳本端点 → 登录后自动续购）
      window.location.assign(checkoutUrl)
      return
    }
    // Google 接不通：就地落购买邮箱兜底（不弹回、不死路）
    setGoogleBusy(false)
    setGoogleDown(true)
    setPhase('email')
  }

  function submitEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitBusy) return
    const v = email.trim().toLowerCase()
    if (v.length > 254 || !EMAIL_RE.test(v)) {
      setEmailError('Enter a valid email, e.g. you@example.com')
      return
    }
    setEmailError(null)
    setSubmitBusy(true)
    onEmailContinue(v)
  }

  return (
    <>
      <button
        type="button"
        className="drawer-backdrop signin-modal__scrim"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="signin-modal card card--topbar" role="dialog" aria-modal="true" aria-label={title}>
        <div className="card__pad signin-modal__pad">
          <div className="gate-card__head">
            <span className="gate-card__badges">
              <span className="eyebrow-tag">{eyebrow}</span>
              {tier ? <TierBadge tier={tier} /> : null}
            </span>
            <button ref={xRef} type="button" className="signin-modal__x mono" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>

          {phase === 'checking' ? (
            <p className="signin-modal__sentence" role="status">
              Checking sign-in options…
            </p>
          ) : phase === 'google' ? (
            <>
              <p className="signin-modal__title">{title}</p>
              <ul className="signin-modal__benefits">
                <li>One Google sign-in, then checkout continues</li>
                <li>Your plan follows your account across devices</li>
              </ul>
              <div className="gate-card__cta">
                <Button variant="google" block onClick={onGoogle} disabled={googleBusy}>
                  {googleBusy ? 'Connecting…' : undefined}
                </Button>
              </div>
              <p className="purchase-step__alt">
                <button type="button" className="purchase-step__alt-link" onClick={() => setPhase('email')}>
                  or continue with your email instead
                </button>
              </p>
            </>
          ) : (
            <>
              <p className="signin-modal__title">{title}</p>
              <p className="signin-modal__sentence">
                {googleDown
                  ? 'Google sign-in isn’t available right now. Enter the email for this purchase — your plan benefits will be attached to it.'
                  : 'Enter the email for this purchase — your plan benefits will be attached to it.'}
              </p>
              <form className="purchase-step__form" onSubmit={submitEmail} noValidate>
                <label className="field">
                  <span className="field__label mono">PURCHASE EMAIL</span>
                  <input
                    type="email"
                    className="input"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (emailError) setEmailError(null)
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    maxLength={254}
                    aria-invalid={emailError ? true : undefined}
                  />
                </label>
                {emailError ? (
                  <p className="checkout-error" role="alert">
                    {emailError}
                  </p>
                ) : null}
                <div className="gate-card__cta">
                  <button type="submit" className="btn btn--primary" disabled={submitBusy}>
                    {submitBusy ? 'Connecting…' : 'Continue to payment'}
                  </button>
                </div>
              </form>
              {!googleDown ? (
                <p className="purchase-step__alt">
                  <button type="button" className="purchase-step__alt-link" onClick={() => setPhase('google')}>
                    Use Google sign-in instead
                  </button>
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </>
  )
}
