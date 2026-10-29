import { Button } from './Button'
import { TierBadge } from './Tools'
import { SIGNIN_URL } from '../../lib/session'

/**
 * 未登录门控引导卡（R8.6 任务 4）：
 * 未登录点击付费门控控件 → 引导卡（Sign in 图标 + 档位徽标前置），禁暗门。
 * 复用 tools.css 的 .gate-card 族样式。
 */

/** Sign in 图标（与站内汉堡/关闭钮同族：linear 图标、strokeWidth 1.75） */
export function SignInIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
    </svg>
  )
}

/** 徽标位：Sign in 图标徽标（描边式，与 BASIC 徽标同构） */
export function SignInBadge() {
  return (
    <span className="badge badge--signin">
      <SignInIcon />
      SIGN IN
    </span>
  )
}

export function SignInGateCard({
  eyebrow,
  title,
  sentence,
  tier,
  onClose,
}: {
  eyebrow: string
  title: string
  sentence: string
  tier?: 'BASIC' | 'PRO'
  onClose: () => void
}) {
  return (
    <div className="gate-card card card--topbar" role="dialog" aria-label={title}>
      <div className="card__pad gate-card__pad">
        <div className="gate-card__head">
          <span className="eyebrow-tag">{eyebrow}</span>
          <button type="button" className="gate-card__x mono" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <p className="gate-card__title">
          <span className="gate-card__badges">
            <SignInBadge />
            {tier ? <TierBadge tier={tier} /> : null}
          </span>
          {title}
        </p>
        <p className="gate-card__sentence">{sentence}</p>
        <div className="gate-card__cta">
          <Button href={SIGNIN_URL} variant="primary" small>
            Sign in with Google
          </Button>
        </div>
        <p className="gate-card__signin mono">Google sign-in is the only account step.</p>
      </div>
    </div>
  )
}
