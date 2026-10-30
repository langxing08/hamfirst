import { useEffect, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { SignInGateCard } from '../../components/ui/SignInGate'
import {
  cancelSubscription,
  fetchSessionState,
  type SessionState,
  type SubscriptionInfo,
} from '../../lib/session'
import { ACCOUNT_COPY } from '../../data/pricing'
import { useSEO } from '../../seo'

/**
 * 订阅管理 /account/subscription/（R8.6 任务 3）
 * 状态照契约 GET /api/auth/session → user.subscription：
 *   null=Free 层；active=订阅中；canceled=取消保留期（只读+90 天导出）。
 * 取消流：确认弹窗（后果=立即只读+90 天导出，Keep 默认焦点）→ POST /api/billing/cancel。
 */
export function SubscriptionPage() {
  useSEO('/account/subscription/')
  const [session, setSession] = useState<SessionState>({ kind: 'loading' })
  const [gate, setGate] = useState(false)

  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSession(s))
    return () => {
      alive = false
    }
  }, [])

  const user = session.kind === 'user' ? session.user : null

  return (
    <Layout>
      <div className="page page--pricing page--account">
        <header className="pricing-hero pricing-hero--left">
          <p className="eyebrow-tag mono">SUBSCRIPTION</p>
          <h1 className="pricing-hero__h1">Subscription</h1>
        </header>

        {session.kind === 'loading' ? (
          <p className="account-loading mono">Loading…</p>
        ) : !user ? (
          <div className="account-gate">
            <p className="account-gate__sentence">Sign in to see your plan and billing.</p>
            <button type="button" className="btn btn--signin" onClick={() => setGate(true)}>
              Sign in with Google
            </button>
          </div>
        ) : (
          <SubscriptionBody subscription={user.subscription} />
        )}

        {gate ? (
          <SignInGateCard
            eyebrow="SUBSCRIPTION"
            title="Your subscription lives behind a sign-in"
            sentence="One Google sign-in shows your plan, billing period and cancel options."
            onClose={() => setGate(false)}
          />
        ) : null}
      </div>
    </Layout>
  )
}

function fmtDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

function SubscriptionBody({ subscription }: { subscription: SubscriptionInfo | null }) {
  const [sub, setSub] = useState<SubscriptionInfo | null>(subscription)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onCancel = async () => {
    setBusy(true)
    setError(null)
    const res = await cancelSubscription()
    if (res.ok) {
      setSub({
        plan: sub?.plan ?? 'basic',
        status: 'canceled',
        period_end: res.data.period_end,
        canceled_at: res.data.canceled_at,
      })
      setConfirm(false)
    } else {
      setError(
        res.code === 'NO_SUBSCRIPTION'
          ? 'No active subscription found.'
          : 'Could not reach billing — please try again.',
      )
    }
    setBusy(false)
  }

  if (!sub) {
    return (
      <div className="card">
        <div className="card__pad checkout-pad">
          <p className="checkout-k mono">CURRENT PLAN</p>
          <p className="account-plan__name">Free</p>
          <p className="checkout-tagline">
            The question pool, answers and rule citations — no card needed.
          </p>
          <div className="account-plan__links">
            <a className="btn btn--primary btn--sm" href="/pricing/">
              See plans
            </a>
          </div>
        </div>
      </div>
    )
  }

  const canceled = sub.status === 'canceled'
  const tierName = sub.plan === 'pro' ? 'Pro' : 'Basic'

  return (
    <>
      {canceled ? (
        <div className="account-readonly" role="status">
          {ACCOUNT_COPY.readOnlyNotice}
        </div>
      ) : null}

      <div className="card">
        <div className="card__pad checkout-pad">
          <p className="checkout-k mono">CURRENT PLAN</p>
          <p className="account-plan__name">{tierName}</p>
          <p className="checkout-tagline">
            {canceled
              ? `Canceled on ${fmtDate(sub.canceled_at ?? '')}. Read-only, with exports open for 90 days.`
              : `Renews on ${fmtDate(sub.period_end)}.`}
          </p>
          <hr className="pricing-card__rule" />
          <ul className="pricing-card__features checkout-features">
            <li>
              <span className="pricing-card__bullet" aria-hidden="true" />
              <span>7-day refund, processing fee applies.</span>
            </li>
            <li>
              <span className="pricing-card__bullet" aria-hidden="true" />
              <span>Cancel anytime.</span>
            </li>
          </ul>
          {!canceled ? (
            <div className="account-plan__links">
              <a className="btn btn--outline btn--sm" href="/pricing/">
                Change plan
              </a>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => setConfirm(true)}
              >
                Cancel subscription
              </button>
            </div>
          ) : (
            <div className="account-plan__links">
              <a className="btn btn--primary btn--sm" href="/pricing/">
                Resubscribe
              </a>
            </div>
          )}
          {error ? (
            <p className="field__err" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      {confirm ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setConfirm(false)}>
          <div
            className="modal card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card__pad checkout-pad">
              <p className="checkout-k mono" id="cancel-modal-title">
                {ACCOUNT_COPY.cancelTitle}
              </p>
              <p className="modal__body">{ACCOUNT_COPY.cancelBody}</p>
              <div className="modal__actions">
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  autoFocus
                  onClick={() => setConfirm(false)}
                >
                  {ACCOUNT_COPY.cancelKeep}
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={onCancel}
                  disabled={busy}
                >
                  {busy ? 'Cancelling…' : ACCOUNT_COPY.cancelConfirm}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
