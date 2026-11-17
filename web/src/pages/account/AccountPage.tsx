import { useEffect, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SignInGateCard } from '../../components/ui/SignInGate'
import {
  fetchSessionState,
  patchMe,
  signOut,
  validateCallsign,
  validateGrid,
  type LicenseClass,
  type SessionState,
} from '../../lib/session'
import { ACCOUNT_COPY } from '../../data/pricing'
import { useSEO } from '../../seo'

/**
 * 账户设置 /account/（R8.6 任务 3）
 * 字段照契约 /api/me：callsign / grid / license_class（email 只读展示）。
 * 取消保留期=只读：Save 禁用并出示 90 天导出提示（PRD §10.2）。
 * 保存=轻量反馈（Saved ✓），无确认弹窗。
 */
const LICENSES: LicenseClass[] = ['TECHNICIAN', 'GENERAL', 'EXTRA']

export function AccountPage() {
  useSEO('/account/')
  const [session, setSession] = useState<SessionState>({ kind: 'loading' })
  const [gate, setGate] = useState(false)

  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSession(s))
    return () => {
      alive = false
    }
  }, [])

  /* Waffo 收款台回跳容错（R15.2）：successUrl=/account/，Waffo 侧可能附带 ?status=
   * 之类的回跳参数（后端定）。Account 页不消费任何查询参数——落页即清掉回跳残留
   * （PayPal 回跳的 ?billing= 属存量链路，不动），订阅生效展示沿用 entitlements 常规逻辑。 */
  useEffect(() => {
    const u = new URL(window.location.href)
    const waffoKeys = ['status', 'order', 'order_id', 'session', 'session_id']
    if (!waffoKeys.some((k) => u.searchParams.has(k))) return
    waffoKeys.forEach((k) => u.searchParams.delete(k))
    const qs = u.searchParams.toString()
    window.history.replaceState(null, '', u.pathname + (qs ? `?${qs}` : '') + u.hash)
  }, [])

  const user = session.kind === 'user' ? session.user : null

  return (
    <Layout>
      <div className="page page--pricing page--account">
        <header className="pricing-hero pricing-hero--left">
          <p className="eyebrow-tag mono">ACCOUNT</p>
          <h1 className="pricing-hero__h1">Account settings</h1>
        </header>

        {session.kind === 'loading' ? (
          <p className="account-loading mono">Loading…</p>
        ) : !user ? (
          <div className="account-gate">
            <p className="account-gate__sentence">
              Sign in to manage your callsign, grid and subscription.
            </p>
            <button type="button" className="btn btn--signin" onClick={() => setGate(true)}>
              Sign in with Google
            </button>
          </div>
        ) : (
          <AccountBody
            key={user.id}
            email={user.email}
            initialCallsign={user.callsign ?? ''}
            initialGrid={user.grid ?? ''}
            initialLicense={user.license_class}
            plan={user.plan}
            readOnly={user.subscription?.status === 'canceled'}
          />
        )}

        {gate ? (
          <SignInGateCard
            eyebrow="ACCOUNT"
            title="Account settings take a sign-in"
            sentence="One Google sign-in and your settings, plan and exports are all here."
            onClose={() => setGate(false)}
          />
        ) : null}
      </div>
    </Layout>
  )
}

function AccountBody({
  email,
  initialCallsign,
  initialGrid,
  initialLicense,
  plan,
  readOnly,
}: {
  email: string
  initialCallsign: string
  initialGrid: string
  initialLicense: LicenseClass | null
  plan: string
  readOnly: boolean
}) {
  const [callsign, setCallsign] = useState(initialCallsign)
  const [grid, setGrid] = useState(initialGrid)
  const [license, setLicense] = useState<LicenseClass | ''>(initialLicense ?? '')
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle')
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [busyOut, setBusyOut] = useState(false)

  // R11.3 退出登录：POST /api/auth/logout 清会话 → 整页回首页（游客态）
  const onSignOut = async () => {
    if (busyOut) return
    setBusyOut(true)
    const ok = await signOut()
    if (ok) {
      window.location.href = '/'
      return
    }
    setBusyOut(false)
  }

  const csErr = validateCallsign(callsign)
  const gridErr = validateGrid(grid)
  const dirty =
    callsign.trim().toUpperCase() !== initialCallsign.trim().toUpperCase() ||
    grid.trim().toUpperCase() !== initialGrid.trim().toUpperCase() ||
    (license || null) !== initialLicense
  const canSave = !readOnly && dirty && !csErr && !gridErr && state !== 'busy'

  const onSave = async () => {
    setState('busy')
    setErrorKey(null)
    const res = await patchMe({
      callsign: callsign.trim().toUpperCase() || undefined,
      grid: grid.trim().toUpperCase() || undefined,
      license_class: license || null,
    })
    if (res.ok) {
      setState('saved')
    } else {
      setState('error')
      setErrorKey(res.code)
    }
  }

  return (
    <>
    <div className="account-grid">
      {readOnly ? (
        <div className="account-readonly" role="status">
          {ACCOUNT_COPY.readOnlyNotice}
        </div>
      ) : null}

      <section className="card" aria-label="Profile">
        <div className="card__pad checkout-pad">
          <p className="checkout-k mono">PROFILE</p>
          <div className="field">
            <label className="field__label mono" htmlFor="acct-email">EMAIL</label>
            <input id="acct-email" className="input" value={email} disabled readOnly />
          </div>
          <div className="field">
            <label className="field__label mono" htmlFor="acct-callsign">CALLSIGN</label>
            <input
              id="acct-callsign"
              className="input"
              value={callsign}
              placeholder="KE0ABC"
              onChange={(e) => {
                setCallsign(e.target.value)
                setState('idle')
              }}
            />
            {csErr ? <p className="field__err">{csErr}</p> : null}
          </div>
          <div className="field">
            <label className="field__label mono" htmlFor="acct-grid">GRID</label>
            <input
              id="acct-grid"
              className="input"
              value={grid}
              placeholder="DN70"
              onChange={(e) => {
                setGrid(e.target.value)
                setState('idle')
              }}
            />
            {gridErr ? <p className="field__err">{gridErr}</p> : null}
          </div>
          <div className="field">
            <label className="field__label mono" htmlFor="acct-license">LICENSE CLASS</label>
            <select
              id="acct-license"
              className="input"
              value={license}
              onChange={(e) => {
                setLicense(e.target.value as LicenseClass | '')
                setState('idle')
              }}
            >
              <option value="">Not licensed yet</option>
              {LICENSES.map((l) => (
                <option key={l} value={l}>
                  {l.charAt(0) + l.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="account-save">
            <button type="button" className="btn btn--primary btn--sm" onClick={onSave} disabled={!canSave}>
              {state === 'busy' ? 'Saving…' : 'Save changes'}
            </button>
            {state === 'saved' ? <span className="account-saved">Saved ✓</span> : null}
            {state === 'error' ? (
              <span className="field__err" role="alert">
                {errorKey === 'CALLSIGN_INVALID'
                  ? 'Callsign: 3–10 letters and digits.'
                  : errorKey === 'GRID_INVALID'
                    ? 'Grid: 4 or 6 characters, e.g. DN70.'
                    : 'Could not save — please try again.'}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card" aria-label="Plan">
        <div className="card__pad checkout-pad">
          <p className="checkout-k mono">PLAN</p>
          <p className="account-plan__name">
            {plan === 'pro' ? 'Pro' : plan === 'basic' ? 'Basic' : 'Free'}
          </p>
          <p className="checkout-tagline">
            {plan === 'free' ? 'The question pool, answers and rule citations — no card needed.' : null}
            {plan === 'basic' ? 'Everything you need to pass' : null}
            {plan === 'pro' ? 'The whole station' : null}
          </p>
          <div className="account-plan__links">
            {plan === 'free' ? (
              /* R13.3 Free 无订阅可管理：不渲染 Manage subscription，仅留强 CTA 升级入口 */
              <a className="btn btn--primary btn--sm" href="/pricing/">
                Upgrade
              </a>
            ) : (
              <>
                <a className="btn btn--outline btn--sm" href="/account/subscription/">
                  Manage subscription
                </a>
                <a className="btn btn--outline btn--sm" href="/pricing/">
                  See plans
                </a>
              </>
            )}
          </div>
        </div>
      </section>
    </div>

      {/* R11.3 退出登录：危险操作视觉（error token 红字/描边），无确认弹窗 */}
      <div className="account-signout">
        <button type="button" className="btn btn--sm btn--signout" onClick={onSignOut} disabled={busyOut}>
          {busyOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </>
  )
}
