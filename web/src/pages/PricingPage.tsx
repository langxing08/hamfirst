import { useEffect, useState, type MouseEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { JsonLd } from '../components/JsonLd'
import {
  PLAN_CARDS,
  PRICING_HEAD,
  CYCLE_TOGGLE,
  MOST_POPULAR,
  PRICING_BILLING_COPY,
  ANNUAL_MONTHLY_DISPLAY,
  SAVE_BADGE,
  ALT_MONTHLY_SUFFIX,
  pricingJsonLd,
  PAY_PLAN_KEYS,
  payCheckoutUrl,
  type Cycle,
  type Tier,
} from '../data/pricing'
import { PurchaseSignInModal } from '../components/layout/SignInModal'
import { useSession } from '../lib/useSession'
import type { SessionState } from '../lib/session'
import { useSEO } from '../seo'

/**
 * 定价页 /pricing/（R8.6 · 冻结稿 design-screenshots/pricing 01/02/04/05）
 * 终态（2026-10-27 做减法）：页首 + 月年切换 + 三卡；无对比表/FAQ。
 * Annual 默认；Save 17% 在 Annual 选项格内（非角标非促销话术）。
 * 年付展示改版：年付实收不变（$49/$99），付费卡年付主视觉改折算月价 $4.08/$8.25 per month（向下保留两位），
 * 小字 billed $49/$99 a year 紧贴大字 + Save 17% 徽章；月付保留为副选项
 * （or $4.9/$9.9 per month, billed monthly）；FREE 档不动。
 * schema.org Offer 经 JsonLd 输出，与页面同一真源派生：无页月价/schema 年价矛盾。
 * 计费披露（t_a6b69881 · Waffo 店铺审核，修订上述「卡内无计费小字」）：付费卡大价下常驻另一周期价格（or $4.9/month），
 * CTA 下一行「Billed monthly or yearly. Renews automatically… Cancel anytime.」；
 * 两者都进预渲染 HTML——无 JS 时月付年付价格与续订/取消说明都读得到（切换交互不变）。
 * 结账直达 + 未登录购买步骤（结账链路 Change · 任务「Google 登录优先 + 邮箱兜底」）：
 * Choose Basic / Choose Pro 主 CTA 与「or $…」副行仍是纯 <a>，href 直达 GET /api/pay/checkout?plan=…
 * （无 JS 与已登录用户保持原直达：后端 302 跳 Waffo 托管收银台；年付主价 → yearly SKU，副行 → monthly SKU）；
 * 未登录（JS 可用）点击先拦进「登录或填邮箱」步骤弹层（PurchaseSignInModal，复用 SignInModal 探测/Google 按钮族）：
 *   · Google 登录优先：/api/auth/config 判定可用 → Google 按钮（probeGoogleStart 复用登录降级探测），
 *     放行跳 checkout 端点——后端 302 Google 登录（next 回跳本端点，登录后自动继续本次购买）；
 *   · Google 接不通（config=false / probe degraded）→ 购买邮箱收集（EMAIL_RE 同站内校验口径），
 *     邮箱拼 ?email= 随 checkout 请求提交，权益绑购买邮箱——任何分支最终都到 Waffo 收银台，无死路；
 *   · 后端「Google 不可用」回跳落点 /pricing?plan=…&email_needed=1 由本页接住（JS 可用时）：自动打开
 *     同一步骤的邮箱形态，不静默弹回。无 JS 时链接同样可发起。
 */
export function PricingPage() {
  useSEO('/pricing/')
  const [cycle, setCycle] = useState<Cycle>('yearly')
  const session = useSession()
  const [params] = useSearchParams()
  /** 未登录购买步骤：null=关闭；{tier, cycle, startInEmail} 打开「登录或填邮箱」弹层 */
  const [step, setStep] = useState<{ tier: Tier; cycle: Cycle; startInEmail: boolean } | null>(null)

  // 接住后端购买邮箱兜底回跳（/pricing?plan=…&email_needed=1）：直接进同一弹层的邮箱收集形态
  useEffect(() => {
    if (params.get('email_needed') !== '1') return
    const picked = planKeyToTierCycle(params.get('plan')) ?? { tier: 'basic', cycle: 'yearly' }
    setStep((cur) => cur ?? { ...picked, startInEmail: true })
  }, [params])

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
            <PlanCard
              key={p.key}
              plan={p}
              cycle={cycle}
              session={session}
              onPaidClick={(t, c) => setStep({ tier: t, cycle: c, startInEmail: false })}
            />
          ))}
        </div>

        {/* schema.org Offer（收款接线 live_pricing_unconfirmed 卡点）：pricingJsonLd() 真源派生 + 每档
            priceSpecification——折算月价 4.08/8.25、月付 4.9/9.9、年实收 49/99 三价全部结构化（USD），
            与页面大字/小字/副行分文不差；页说月价 schema 同说，无页月价/schema 年价矛盾 */}
        <JsonLd id="pricing-offers" data={pricingOffersJsonLd()} />

        {/* 未登录购买步骤：Google 登录优先 / 邮箱兜底（组件内自问 /api/auth/config 并探测，
            提交邮箱后拼 ?email= 随 checkout 请求发出——权益绑购买邮箱） */}
        {step ? (
          <PurchaseSignInModal
            eyebrow="CHECKOUT"
            title={`Signing in comes before ${step.tier === 'pro' ? 'Pro' : 'Basic'}`}
            tier={step.tier === 'pro' ? 'PRO' : 'BASIC'}
            checkoutUrl={payCheckoutUrl(step.tier, step.cycle)}
            onEmailContinue={(email) => {
              window.location.assign(`${payCheckoutUrl(step.tier, step.cycle)}&email=${encodeURIComponent(email)}`)
            }}
            onClose={() => setStep(null)}
            startInEmail={step.startInEmail}
          />
        ) : null}
      </div>
    </Layout>
  )
}

function PlanCard({
  plan,
  cycle,
  session,
  onPaidClick,
}: {
  plan: (typeof PLAN_CARDS)[number]
  cycle: Cycle
  session: SessionState
  onPaidClick: (tier: Tier, cycle: Cycle) => void
}) {
  const price = plan.prices[cycle]
  // 另一周期价格：两行都在 HTML 里，无 JS 也读得到月付与年付（内联互补周期查价，与 altCycle 同一口径）
  const altCycle: Cycle = cycle === 'yearly' ? 'monthly' : 'yearly'
  const altPrice = plan.prices[cycle === 'yearly' ? 'monthly' : 'yearly']
  const isPro = plan.key === 'pro'
  const isFree = plan.key === 'free'
  // 年付主视觉（年付展示改版）：付费档大字改折算月价（$4.08/$8.25 per month，向下保留两位），
  // 小字 billed $49/$99 a year 紧贴大字 + Save 17% 徽章；月付视图与 Free 卡保持价格真源原展示
  const annualDisplay = !isFree && cycle === 'yearly' ? ANNUAL_MONTHLY_DISPLAY[plan.key as Tier] : null
  // 卡底小字：Free = 原微文案；付费档 = 计费/续订/取消说明
  const footnote = isFree ? plan.footnote : PRICING_BILLING_COPY.note

  /** 未登录（JS 可用）拦下 <a> 默认导航 → 先进「登录或填邮箱」步骤；已登录放行直达 checkout。
   *  useSession 拉取中按 guest 渲染：此刻误开弹层也无死路——Google 分支跳 checkout 端点，
   *  后端按会话裁决（已登录直达 Waffo，未登录 302 Google 登录续购）。 */
  const guardPaid = (e: MouseEvent<HTMLAnchorElement>, tier: Tier, targetCycle: Cycle) => {
    if (session.kind === 'user') return
    e.preventDefault()
    onPaidClick(tier, targetCycle)
  }

  return (
    <section className={`pricing-card${isPro ? ' pricing-card--pro' : ''}`} aria-label={plan.name}>
      {isPro ? <div className="pricing-card__ribbon">{MOST_POPULAR}</div> : null}
      <p className="pricing-card__tier mono">{plan.name}</p>
      <p className="pricing-card__price">
        <span className="pricing-card__value">{annualDisplay ? annualDisplay.value : price.value}</span>
        {(annualDisplay ?? price).unit ? (
          <span className="pricing-card__unit mono">{(annualDisplay ?? price).unit}</span>
        ) : null}
        {annualDisplay ? <span className="pricing-card__save mono">{SAVE_BADGE}</span> : null}
      </p>
      {/* 年付小字紧贴大字：billed $49 a year（Free 卡与月付视图留空占位 → 三卡分隔线对齐不回归） */}
      <p className="pricing-card__billed">{annualDisplay ? annualDisplay.billedNote : null}</p>
      {/* 三卡都渲染这一行（Free 留空占位）→ 分隔线与权益清单三卡对齐；
          付费档副行可点，直达另一周期 SKU（Annual 默认 → or $4.9/month 直达 monthly）；
          未登录点击同样先进「登录或填邮箱」步骤 */}
      <p className="pricing-card__alt">
        {isFree ? null : (
          <a
            className="pricing-card__alt-link"
            href={payCheckoutUrl(plan.key as Tier, altCycle)}
            onClick={(e) => guardPaid(e, plan.key as Tier, altCycle)}
          >
            {`${PRICING_BILLING_COPY.altLead} ${altPrice.value}${altPrice.unit}${altCycle === 'monthly' ? ALT_MONTHLY_SUFFIX : ''}`}
          </a>
        )}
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
          /* 主 CTA：已登录直达当前周期 SKU（后端 302 Waffo 收银台）；未登录先进「登录或填邮箱」步骤
             （302 裁决在后端：Waffo 收银台 / Google 登录 next 回跳 / ?email= 购买邮箱兜底） */
          <a
            className={`btn pricing-card__cta ${isPro ? 'btn--primary' : 'btn--dark'}`}
            href={payCheckoutUrl(plan.key as Tier, cycle)}
            onClick={(e) => guardPaid(e, plan.key as Tier, cycle)}
          >
            {plan.cta}
          </a>
        )}
        {footnote ? <p className="pricing-card__footnote">{footnote}</p> : null}
      </div>
    </section>
  )
}

/* ---------- schema.org Offer priceSpecification（收款接线 live_pricing_unconfirmed 卡点） ----------
 * 平台核价只读结构化 price 值：pricingJsonLd() 的 Offer.price 只有年付实收（49/99），
 * 折算月价（4.08/8.25）与月付（4.9/9.9）此前只活在 description 文本里 → 平台「核不出正式版定价」。
 * 此处在 pricingJsonLd() 结果之上每档补 priceSpecification（schema.org UnitPriceSpecification）：
 * 年实收 / 年付折算月价展示 / 月付实收三条 price 全部结构化（USD，unitCode ANN=年 MON=月），
 * 与卡片大字、小字、副行三个数字分文不差；金额一律切片自 pricing.ts 常量（'$49'→'49'），不手抄第二份。
 * FREE 档无 Offer；页脚/条款不动。 */

/** UnitPriceSpecification 条目（name 逐字复用页面同位置文案） */
interface OfferPriceSpec {
  '@type': 'UnitPriceSpecification'
  name: string
  price: string
  priceCurrency: string
  billingDuration: number
  unitCode: string
}

/** 一档的三条计费周期价格：年实收 / 年付折算月价展示 / 月付实收（与卡片大字、小字、副行一一对应） */
function offerPriceSpecs(tier: Tier): OfferPriceSpec[] {
  const card = PLAN_CARDS.find((p) => p.key === tier)!
  const annual = ANNUAL_MONTHLY_DISPLAY[tier]
  return [
    {
      '@type': 'UnitPriceSpecification',
      name: `${annual.billedNote} (${SAVE_BADGE})`,
      price: card.prices.yearly.value.slice(1),
      priceCurrency: 'USD',
      billingDuration: 1,
      unitCode: 'ANN',
    },
    {
      '@type': 'UnitPriceSpecification',
      name: `${annual.value}${annual.unit}`,
      price: annual.value.slice(1),
      priceCurrency: 'USD',
      billingDuration: 1,
      unitCode: 'MON',
    },
    {
      '@type': 'UnitPriceSpecification',
      name: `${PRICING_BILLING_COPY.altLead} ${card.prices.monthly.value}${card.prices.monthly.unit}${ALT_MONTHLY_SUFFIX}`,
      price: card.prices.monthly.value.slice(1),
      priceCurrency: 'USD',
      billingDuration: 1,
      unitCode: 'MON',
    },
  ]
}

/** /pricing 的 Offer JSON-LD：pricingJsonLd()（唯一真源）逐档补 priceSpecification。
 *  pricingJsonLd 固定按 ['basic','pro'] 顺序出 Offer（见 data/pricing.ts）；FREE 档无 Offer。 */
function pricingOffersJsonLd() {
  const specs: Record<Tier, OfferPriceSpec[]> = { basic: offerPriceSpecs('basic'), pro: offerPriceSpecs('pro') }
  const catalog = pricingJsonLd()
  return {
    ...catalog,
    itemListElement: catalog.itemListElement.map((offer, i) => ({
      ...offer,
      priceSpecification: specs[(['basic', 'pro'] as const)[i]],
    })),
  }
}

/** plan 键（basic / basic-annual / pro / pro-annual）→ tier×cycle 反查（PAY_PLAN_KEYS 唯一映射的逆） */
function planKeyToTierCycle(key: string | null): { tier: Tier; cycle: Cycle } | null {
  if (!key) return null
  for (const tier of ['basic', 'pro'] as const) {
    for (const cycle of ['monthly', 'yearly'] as const) {
      if (PAY_PLAN_KEYS[tier][cycle] === key) return { tier, cycle }
    }
  }
  return null
}
