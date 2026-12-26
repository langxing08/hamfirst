import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { TierBadge } from '../components/ui/Tools'
import { PurchaseSignInModal } from '../components/layout/SignInModal'
import { NotifyMe } from '../components/ui/NotifyMe'
import {
  PLAN_CARDS,
  CYCLE_TOGGLE,
  CHECKOUT_COPY,
  CARD_CHECKOUT_COPY,
  METHODS_CLOSED_COPY,
  payCheckoutUrl,
  type Cycle,
} from '../data/pricing'
import {
  fetchSessionState,
  startCheckout,
  startCardCheckout,
  fetchBillingMethods,
  checkoutPaymentView,
  type SessionState,
  type BillingMethods,
  type WaitlistSource,
} from '../lib/session'
import { useSEO } from '../seo'

/**
 * 付款页 /checkout/?tier=basic|pro&cycle=monthly|yearly（R8.6 任务 2）
 * PRD §0-3/§3.5：默认年付（月付显式可选）、默认自动续订+醒目勾选框可改不续订、
 * 7-day refund 披露（手续费率不对外披露）、BASIC/PRO 徽标贴门控控件。
 * 支付链路双入口（R15.2）：PayPal 品牌钮原样保留 + Pay with card（Waffo Pancake
 * 托管收款台，POST /api/billing/checkout provider=waffo → 跳 checkoutUrl）。
 * 未登录点任一支付 → 「登录或填邮箱」步骤（PurchaseSignInModal：/api/auth/config 判定 Google 优先，
 * 接不通落购买邮箱兜底，?email= 随 GET /api/pay/checkout 提交，权益绑购买邮箱）；已登录 → 各自发起 checkout。
 * 按钮显隐（R17.8）：进页先问 GET /api/billing/methods {paypal, waffo}，只渲染 enabled
 * 的按钮；请求中显示占位；两个都不可用（含失败/超时 2s）→ 支付区整块换成诚实面板
 * 「Online payment isn't open yet.」+ Notify me 邮箱收集，不显示点了会报错的按钮。
 */
type Tier = 'basic' | 'pro'

/** 支付未开放时的邮箱收集归因。后端 /api/waitlist 的 source 枚举暂无 checkout 专属值
 *  （本卡不改后端），先借用 journey；后端加值后只改这一行。 */
const CLOSED_WAITLIST_SOURCE: WaitlistSource = 'journey'

export function CheckoutPage() {
  useSEO('/checkout/')
  const [params] = useSearchParams()
  const tierParam = params.get('tier')
  const tier: Tier = tierParam === 'pro' ? 'pro' : 'basic'
  const cycleParam = params.get('cycle')
  const [cycle, setCycle] = useState<Cycle>(cycleParam === 'monthly' ? 'monthly' : 'yearly')

  const [session, setSession] = useState<SessionState>({ kind: 'loading' })
  /** undefined = methods 请求进行中 */
  const [methods, setMethods] = useState<BillingMethods | undefined>(undefined)
  const [autoRenew, setAutoRenew] = useState(true)
  /** 未登录购买步骤弹层（登录或填邮箱） */
  const [step, setStep] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cardBusy, setCardBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSession(s))
    fetchBillingMethods().then((m) => alive && setMethods(m))
    return () => {
      alive = false
    }
  }, [])

  const plan = useMemo(() => PLAN_CARDS.find((p) => p.key === tier)!, [tier])
  const price = plan.prices[cycle]
  const tierBadge = tier === 'pro' ? 'PRO' : 'BASIC'
  const paymentView = checkoutPaymentView(methods)
  /** 只渲染 enabled 的按钮：PayPal 与 Pay with card 各自独立显隐 */
  const showPaypal = methods?.paypal === true
  const showCard = methods?.waffo === true

  const onContinue = async () => {
    if (session.kind !== 'user') {
      setStep(true) // 未登录：先进「登录或填邮箱」步骤（Google 优先 / 邮箱兜底），不再只给 Google 一条路
      return
    }
    setBusy(true)
    setError(null)
    const res = await startCheckout(tier, cycle)
    if (res.ok) {
      window.location.assign(res.url)
      return
    }
    setBusy(false)
    setError(
      res.code === 'ALREADY_SUBSCRIBED'
        ? 'You already have an active subscription — manage it from Account.'
        : 'Payment is not connected yet. Please try again later.',
    )
  }

  /** 卡支付（Waffo Pancake）：未登录同墙；请求中独立 loading，失败 inline 提示 */
  const onCardContinue = async () => {
    if (session.kind !== 'user') {
      setStep(true) // 未登录：同上，先进「登录或填邮箱」步骤
      return
    }
    setCardBusy(true)
    setError(null)
    const res = await startCardCheckout(tier, cycle)
    if (res.ok) {
      window.location.assign(res.url)
      return
    }
    setCardBusy(false)
    setError(
      res.code === 'ALREADY_SUBSCRIBED'
        ? 'You already have an active subscription — manage it from Account.'
        : 'Card payment is not connected yet. Please try again later.',
    )
  }

  return (
    <Layout>
      <div className="page page--pricing page--checkout">
        <header className="pricing-hero pricing-hero--left">
          <p className="eyebrow-tag mono">CHECKOUT</p>
          <h1 className="pricing-hero__h1">
            {tier === 'pro' ? 'Pro' : 'Basic'}
            <span className="checkout-h1__unit">, billed {cycle === 'yearly' ? 'annually' : 'monthly'}</span>
          </h1>
        </header>

        <div className="checkout-grid">
          {/* —— 订单摘要 —— */}
          <section className="card" aria-label="Order summary">
            <div className="card__pad checkout-pad">
              <p className="checkout-k mono">
                ORDER SUMMARY <TierBadge tier={tierBadge} />
              </p>
              <p className="checkout-price">
                <span className="pricing-card__value">{price.value}</span>
                {price.unit ? <span className="pricing-card__unit mono">{price.unit}</span> : null}
              </p>
              <p className="checkout-tagline">{plan.tagline}</p>
              <hr className="pricing-card__rule" />
              <ul className="pricing-card__features checkout-features">
                {plan.features.slice(0, 4).map((f) => (
                  <li key={f}>
                    <span className="pricing-card__bullet" aria-hidden="true" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <p className="checkout-more">
                <a href="/pricing/">See everything in {tier === 'pro' ? 'Pro' : 'Basic'}</a>
              </p>
            </div>
          </section>

          {/* —— 计费周期 + 自动续订 + 退款 + 支付（R17.8：按 GET /api/billing/methods 三态） —— */}
          <section
            className="card"
            aria-label="Billing options"
            aria-busy={paymentView === 'loading' || undefined}
          >
            <div className="card__pad checkout-pad">
              {paymentView === 'loading' ? (
                /* 请求进行中：占位盒（尺寸同支付按钮，不可点），不闪烁出又消失的按钮 */
                <p className="checkout-methods-loading" role="status">
                  {METHODS_CLOSED_COPY.loading}
                </p>
              ) : paymentView === 'closed' ? (
                /* 两个通道都不可用（含请求失败/超时）：诚实面板，不渲染任何支付按钮与死控件 */
                <>
                  <p className="checkout-k mono">PAYMENT</p>
                  <p className="checkout-closed">{METHODS_CLOSED_COPY.line}</p>
                  <NotifyMe
                    source={CLOSED_WAITLIST_SOURCE}
                    lead={METHODS_CLOSED_COPY.notifyLead}
                    label={METHODS_CLOSED_COPY.notifyLabel}
                    doneLine={METHODS_CLOSED_COPY.notifyDone}
                  />
                </>
              ) : (
                <>
                <p className="checkout-k mono">BILLING CYCLE</p>
                <div className="cycle-toggle cycle-toggle--left" role="group" aria-label="Billing cycle">
                  <button
                    type="button"
                    className={`cycle-toggle__opt${cycle === 'monthly' ? ' is-active' : ''}`}
                    aria-pressed={cycle === 'monthly'}
                    onClick={() => setCycle('monthly')}
                  >
                    {CYCLE_TOGGLE.monthly}
                  </button>
                  <button
                    type="button"
                    className={`cycle-toggle__opt${cycle === 'yearly' ? ' is-active' : ''}`}
                    aria-pressed={cycle === 'yearly'}
                    onClick={() => setCycle('yearly')}
                  >
                    {CYCLE_TOGGLE.yearly}
                    <span className="cycle-toggle__save">{CYCLE_TOGGLE.saveTag}</span>
                  </button>
                </div>
                <p className="checkout-cycle-note">
                  {cycle === 'yearly' ? 'Billed once a year.' : null}
                  {cycle === 'monthly' ? 'Monthly billing — switch to Annual and save 17%.' : null}
                </p>

                <hr className="pricing-card__rule" />

                <p className="checkout-k mono">AUTO-RENEW</p>
                <label className={`renew-check${autoRenew ? '' : ' is-off'}`}>
                  <input
                    type="checkbox"
                    checked={autoRenew}
                    onChange={(e) => setAutoRenew(e.target.checked)}
                  />
                  <span className="renew-check__box" aria-hidden="true" />
                  <span className="renew-check__label">
                    {CHECKOUT_COPY.renewOn}
                    <span className="renew-check__sub">
                      {autoRenew
                        ? cycle === 'yearly'
                          ? CHECKOUT_COPY.renewOnYearly
                          : CHECKOUT_COPY.renewOnMonthly
                        : CHECKOUT_COPY.renewOff}
                    </span>
                  </span>
                </label>

                <hr className="pricing-card__rule" />

                <p className="checkout-k mono">REFUND</p>
                <p className="checkout-refund">
                  {CHECKOUT_COPY.refundLine}
                  <span className="checkout-refund__detail">{CHECKOUT_COPY.refundDetail}</span>
                </p>
                <p className="checkout-cancel-note">{CHECKOUT_COPY.cancelLine}</p>

                <div className="checkout-cta">
                  {showPaypal ? (
                    <button
                      type="button"
                      className="checkout-paypal"
                      onClick={onContinue}
                      disabled={busy || cardBusy}
                      aria-label="Continue with PayPal"
                    >
                      {busy ? 'Connecting…' : 'Continue with'}
                      {!busy && (
                        <span className="checkout-paypal__mark" aria-hidden="true">
                          Pay<span className="checkout-paypal__pal">Pal</span>
                        </span>
                      )}
                    </button>
                  ) : null}
                  {showCard ? (
                    <>
                      <button
                        type="button"
                        className="checkout-card"
                        onClick={onCardContinue}
                        disabled={busy || cardBusy}
                        aria-label="Pay with card"
                      >
                        {cardBusy ? (
                          <>
                            <span className="checkout-spinner" aria-hidden="true" />
                            Connecting…
                          </>
                        ) : (
                          CARD_CHECKOUT_COPY.cta
                        )}
                      </button>
                      <p className="checkout-card-note">{CARD_CHECKOUT_COPY.note}</p>
                    </>
                  ) : null}
                  {error ? <p className="checkout-error" role="alert">{error}</p> : null}
                </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* 未登录购买步骤（登录或填邮箱）：Google 分支跳 GET /api/pay/checkout?plan=…
            （后端 302 Google 登录，next 回跳自动续购）；接不通就地落邮箱兜底，
            ?email= 随 checkout 请求提交 → 权益绑购买邮箱 → Waffo 收银台，无死路。
            已登录用户仍走上方 POST /api/billing/checkout 原路径（保留 autoRenew / PayPal 选择）。 */}
        {step ? (
          <PurchaseSignInModal
            eyebrow="CHECKOUT"
            title={`Signing in comes before ${tier === 'pro' ? 'Pro' : 'Basic'}`}
            tier={tierBadge}
            checkoutUrl={payCheckoutUrl(tier, cycle)}
            onEmailContinue={(email) => {
              window.location.assign(`${payCheckoutUrl(tier, cycle)}&email=${encodeURIComponent(email)}`)
            }}
            onClose={() => setStep(false)}
          />
        ) : null}
      </div>
    </Layout>
  )
}
