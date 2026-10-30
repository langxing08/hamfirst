import { useEffect, useRef, useState } from 'react'
import { SIGNIN_URL } from '../../lib/session'

/**
 * 登录引导卡（R8.13c）：页头 Sign in 点击弹出（非直跳 API）。
 * 老板 10-30 裁定口径：入口文案仅 Sign in；Google 品牌留在本卡。
 * 结构：甜头三条（每月 30 条解析 / 成绩历史 / 跨设备同步）+ Google 品牌按钮；
 *   按钮才发 /api/auth/google/start。
 * 无凭据友好降级（R8.13c 任务 2）：API 返回 NOT_READY/失败或网络错时，
 *   卡内转「登录即将开放，先免费做题」+ 关回首页，绝不渲染原始 JSON。
 */

/** 甜头三条（任务口径逐条对应，不自创利益点） */
const BENEFITS = [
  '30 answer explanations every month',
  'Score history for every practice test',
  'Your callsign and progress, synced across devices',
] as const

/**
 * 发起 Google 登录：先 redirect:'manual' 探测端点——
 * 真授权（302）→ opaqueredirect，改顶级导航拿 state cookie；
 * JSON 错误（NOT_READY 501 等）/ 网络失败 → 卡内友好降级。
 */
async function goGoogle(): Promise<'redirect' | 'degraded'> {
  try {
    const res = await fetch(SIGNIN_URL, { credentials: 'same-origin', redirect: 'manual' })
    if (res.type === 'opaqueredirect' || [301, 302, 303, 307, 308].includes(res.status)) {
      return 'redirect'
    }
  } catch {
    /* 网络失败与错误响应同路：友好降级 */
  }
  return 'degraded'
}

export function SignInModal({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<'idle' | 'going' | 'degraded'>('idle')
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
    if (phase === 'going') return
    setPhase('going')
    const r = await goGoogle()
    if (r === 'redirect') {
      window.location.href = SIGNIN_URL
      return
    }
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
              <p className="signin-modal__title">Sign-in is coming soon</p>
              <p className="signin-modal__sentence">
                We&apos;re still setting things up. Keep taking practice tests free in the meantime — your
                trial works without an account.
              </p>
              <div className="gate-card__cta">
                <a className="btn btn--primary" href="/" onClick={onClose}>
                  Back to home
                </a>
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
                <button type="button" className="btn--google" onClick={onGoogle} disabled={phase === 'going'}>
                  <img src="/brand/google-g.svg" alt="" width="18" height="18" />
                  {phase === 'going' ? 'Connecting…' : 'Sign in with Google'}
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
