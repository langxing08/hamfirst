import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { SignInGateCard } from '../components/ui/SignInGate'
import {
  PLAN_CARDS,
  PRICING_HEAD,
  CYCLE_TOGGLE,
  MOST_POPULAR,
  PRICING_BILLING_COPY,
  type Cycle,
} from '../data/pricing'
import { fetchSessionState, type SessionState } from '../lib/session'
import { useSEO } from '../seo'

/**
 * 定价页 /pricing/（R8.6 · 冻结稿 design-screenshots/pricing 01/02/04/05）
 * 终态（2026-10-27 做减法）：页首 + 月年切换 + 三卡；无对比表/FAQ。
 * Annual 默认；Save 17% 在 Annual 选项格内（非角标非促销话术）。
 * 计费披露（t_a6b69881 · Waffo 店铺审核，修订上述「卡内无计费小字」）：付费卡大价下常驻另一周期价格（or $4.9/month），
 * CTA 下一行「Billed monthly or yearly. Renews automatically… Cancel anytime.」；
 * 两者都进预渲染 HTML——无 JS 时月付年付价格与续订/取消说明都读得到（切换交互不变）。
 * 未登录点 Choose Basic/Pro → Sign in 引导卡（徽标前置，禁暗门）；
 * 已登录 → 付款页 /checkout/?tier=..&cycle=..
 */
export function PricingPage() {
  useSEO('/pricing/')
  const [cycle, setCycle] = useState<Cycle>('yearly')
  const [session, setSession] = useState<SessionState>({ kind: 'loading' })
  const [gate, setGate] = useState<null | { tier: 'basic' | 'pro' }>(null)
  const navigate = useNavigate()

  useEffect(() => {
    let alive = true
    fetchSessionState().then((s) => alive && setSession(s))
    return () => {
      alive = false
    }
  }, [])

  const onChoose = (tier: 'basic' | 'pro') => {
    if (session.kind === 'user') {
      navigate(`/checkout/?tier=${tier}&cycle=${cycle}`)
    } else {
      setGate({ tier })
    }
  }

  return (
    <Layout>
      <div className="page page--pricing">
        <header className="pricing-hero">
          <p className="eyebrow-tag mono">{PRICING_HEAD.eyebrow}</p>
          <h1 className="pricing-hero__h1">{PRICING_HEAD.h1}</h1>
          <p className="pricing-hero__sub">{PRICING_HEAD.sub}</p>
        </header>

        <div className="cycle-row" role="group" aria-label="Billing cycle">
          <div className="cycle-toggle">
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
        </div>

        <div className="pricing-grid">
          {PLAN_CARDS.map((p) => (
            <PlanCard key={p.key} plan={p} cycle={cycle} onChoose={onChoose} />
          ))}
        </div>

        {gate ? (
          <SignInGateCard
            eyebrow={gate.tier === 'pro' ? 'CHOOSE PRO' : 'CHOOSE BASIC'}
            title={gate.tier === 'pro' ? 'Pro starts at checkout' : 'Basic starts at checkout'}
            sentence="One Google sign-in and checkout continues — no other account steps."
            tier={gate.tier === 'pro' ? 'PRO' : 'BASIC'}
            onClose={() => setGate(null)}
          />
        ) : null}
      </div>
    </Layout>
  )
}

function PlanCard({
  plan,
  cycle,
  onChoose,
}: {
  plan: (typeof PLAN_CARDS)[number]
  cycle: Cycle
  onChoose: (tier: 'basic' | 'pro') => void
}) {
  const price = plan.prices[cycle]
  // 另一周期价格：两行都在 HTML 里，无 JS 也读得到月付与年付
  const altPrice = plan.prices[cycle === 'yearly' ? 'monthly' : 'yearly']
  const isPro = plan.key === 'pro'
  const isFree = plan.key === 'free'
  // 卡底小字：Free = 原微文案；付费档 = 计费/续订/取消说明
  const footnote = isFree ? plan.footnote : PRICING_BILLING_COPY.note

  return (
    <section className={`pricing-card${isPro ? ' pricing-card--pro' : ''}`} aria-label={plan.name}>
      {isPro ? <div className="pricing-card__ribbon">{MOST_POPULAR}</div> : null}
      <p className="pricing-card__tier mono">{plan.name}</p>
      <p className="pricing-card__price">
        <span className="pricing-card__value">{price.value}</span>
        {price.unit ? <span className="pricing-card__unit mono">{price.unit}</span> : null}
      </p>
      {/* 三卡都渲染这一行（Free 留空占位）→ 分隔线与权益清单三卡对齐 */}
      <p className="pricing-card__alt">
        {isFree
          ? null
          : `${PRICING_BILLING_COPY.altLead} ${altPrice.value}${altPrice.unit}`}
      </p>
      <p className="pricing-card__tagline">{plan.tagline}</p>
      <hr className="pricing-card__rule" />
      <ul className="pricing-card__features">
        {plan.features.map((f) => (
          <li key={f}>
            <span className="pricing-card__bullet" aria-hidden="true" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <div className="pricing-card__footer">
        {isFree ? (
          <a className="btn btn--outline pricing-card__cta" href="/practice-exam/technician/">
            {plan.cta}
          </a>
        ) : (
          <button
            type="button"
            className={`btn pricing-card__cta ${isPro ? 'btn--primary' : 'btn--dark'}`}
            onClick={() => onChoose(plan.key as 'basic' | 'pro')}
          >
            {plan.cta}
          </button>
        )}
        {footnote ? <p className="pricing-card__footnote">{footnote}</p> : null}
      </div>
    </section>
  )
}
