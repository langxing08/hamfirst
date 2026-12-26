/**
 * 定价页/付款页数据 · 唯一真源（R8.6）
 * 文案冻结自：mozhang-pricing-copy-v3.md §6 + H1-A 终裁（decisions 2026-10-27）
 *   —— H1 = Start small. Save time. Get on the air.（卡层零注入）
 * 数字冻结自：PRD v0.4 §0-3 老板终裁 $4.9/$49、$9.9/$99、Save 17% annually、7-day refund。
 * 做减法终态（decisions 2026-10-27）：三卡只含权益清单+CTA，
 *   计费小字/对比表/FAQ 不上定价页；Free 卡底保留一行微文案。
 * 禁改本文件字符串，改动需回设计/老板口径。
 */

export type Cycle = 'monthly' | 'yearly'
export type Tier = 'basic' | 'pro'

/**
 * 未上线功能的统一标注 —— 全站单一真源（R17.6，墨策 P1-1）。
 * 定价卡 / 首页旅程与工具格 / 日志工作台 一律引用本常量，禁止各处手写。
 * 写法锁定小写 coming soon（墨账定价文案 v3 R2）。
 */
export const COMING_SOON = 'coming soon'

export interface PriceLine {
  /** 大字价格，如 $49 */
  value: string
  /** 计费单位，如 /year */
  unit: string
}

export interface PlanCardData {
  key: 'free' | 'basic' | 'pro'
  /** mono 档名（全大写展示位） */
  name: string
  /** CTA 标签（锁定串：Start free / Choose Basic / Choose Pro） */
  cta: string
  tagline: string
  prices: Record<Cycle, PriceLine>
  features: string[]
  /** Free 卡底微文案（终审保留） */
  footnote?: string
}

/** 页首（锁定串） */
export const PRICING_HEAD = {
  eyebrow: 'PLANS & PRICING',
  h1: 'Start small. Save time. Get on the air.',
  sub: 'Every plan builds on the one below it.',
} as const

/** 月年切换（Annual 默认；Save 17% annually 在 Annual 选项格内，非角标非促销话术） */
export const CYCLE_TOGGLE = {
  monthly: 'Monthly',
  yearly: 'Annual',
  saveTag: 'Save 17% annually',
} as const

/** 三卡（v3 §6 逐字；Basic/Pro 条目顺序与断行照终稿） */
export const PLAN_CARDS: PlanCardData[] = [
  {
    key: 'free',
    name: 'FREE',
    cta: 'Start free',
    tagline: 'Start here — no card needed.',
    prices: {
      monthly: { value: '$0', unit: '' },
      yearly: { value: '$0', unit: '' },
    },
    features: [
      'First 10 questions need no account.',
      'Sign in for the full pool — every answer, every rule cited.',
      '30 deep explanations a month',
      'Morse basics, chart and trainer — first lessons included',
      'Look up any frequency. See the band plan for your class.',
      'Every calculator gives the result and the formula behind it.',
    ],
    footnote: 'You only pay when you want more.',
  },
  {
    key: 'basic',
    name: 'BASIC',
    cta: 'Choose Basic',
    tagline: 'Everything you need to pass',
    prices: {
      monthly: { value: '$4.9', unit: '/month' },
      yearly: { value: '$49', unit: '/year' },
    },
    features: [
      'Everything in Free',
      'Deep explanations, no monthly cap',
      `Missed-question loop and a 14-day plan that ends on exam day — ${COMING_SOON}`,
      `Bookmarks and streaks synced across your devices — ${COMING_SOON}`,
      'Printable cut-lists, batch runs, saved builds',
      'Custom CW strings at every speed, with stats',
      'Full frequency views, ready to print',
    ],
  },
  {
    key: 'pro',
    name: 'PRO',
    cta: 'Choose Pro',
    tagline: 'The whole station',
    prices: {
      monthly: { value: '$9.9', unit: '/month' },
      yearly: { value: '$99', unit: '/year' },
    },
    features: [
      'Everything in Basic',
      'RF compliance reports, ready to export',
      'Feedline planning that keeps your signal out of the coax',
      'Morse poster PDF (US Letter + A4) — print it, hang it.',
      `Logbook workbench — ${COMING_SOON}`,
      `Sync LoTW, QRZ, eQSL and ClubLog — ${COMING_SOON}.`,
      `Voice logging, 60 min/month — ${COMING_SOON}`,
    ],
  },
]

/** MOST POPULAR 徽标（锁定串，全大写） */
export const MOST_POPULAR = 'MOST POPULAR'

/** 定价卡计费说明（Waffo 店铺审核前置，任务卡 t_a6b69881 口径新增——不动上方既有锁定串）。
 *  审核清单 /mor/account-reviews 原文：定价页须在结账前写明每档 名称/价格/计费周期（是否自动续订）/权益。
 *  2026-10-27「卡内无计费小字」的做减法终态自本卡起修订：付费卡 CTA 下恢复一行计费说明；
 *  另一周期的价格常驻卡片（预渲染 HTML 不执行 JS，月付与年付都读得到，不依赖切换按钮）。 */
export const PRICING_BILLING_COPY = {
  /** 另一周期价格行的前缀，与价格真源拼成 or $4.9/month */
  altLead: 'or',
  /** 付费卡 CTA 下计费说明（月付年付同一句，不随切换变） */
  note: 'Billed monthly or yearly. Renews automatically until you turn it off. Cancel anytime.',
} as const

/* ---------- 年付主视觉折算月价（年付展示改版任务卡口径新增——不动上方既有锁定串） ----------
 * 老板终裁：年付实收不变（$49/$99，结账实收仍走 PLAN_CARDS 与后端 src/billing/pricing.ts 真源），
 * 年付默认视图主视觉改折算月价：49/12 与 99/12 向下保留两位小数 → BASIC $4.08/month、PRO $8.25/month；
 * 大字下紧贴小字 billed $49/$99 a year，折扣徽章 Save 17%；月付保留为副选项
 * （or $4.9/month, billed monthly / or $9.9/month, billed monthly）。FREE 档展示不变。 */

/** 年付卡折扣徽章（锁定短串；与 CYCLE_TOGGLE.saveTag「Save 17% annually」同一话术族） */
export const SAVE_BADGE = 'Save 17%'

/** 月付副行后缀：年付默认视图下副行读作 or $4.9/month, billed monthly */
export const ALT_MONTHLY_SUFFIX = ', billed monthly'

export interface AnnualMonthlyDisplay {
  /** 折算月价大字（年付实收 ÷ 12，向下保留两位小数） */
  value: string
  /** 大字单位（/month） */
  unit: string
  /** 大字下紧贴的小字：年付实收（billed $49 a year） */
  billedNote: string
}

/** 年付折算月价展示口径（仅前端展示；结账实收价不受影响，数字与 PLAN_CARDS 年价逐年对齐） */
export const ANNUAL_MONTHLY_DISPLAY: Record<Tier, AnnualMonthlyDisplay> = {
  basic: { value: '$4.08', unit: '/month', billedNote: 'billed $49 a year' },
  pro: { value: '$8.25', unit: '/month', billedNote: 'billed $99 a year' },
}

/* ---------- schema.org Offer（年付展示改版同步：JSON-LD 与页面口径一致） ----------
 * 定价页经 JsonLd 组件输出 OfferCatalog：Offer 价格=年付实收（49/99），名称/计费周期描述同页展示
 * （$4.08/$8.25 per month + billed $49/$99 a year + Save 17% + or $4.9/$9.9 per month, billed monthly），
 * 不出现页说月价、schema 说年价的矛盾；金额全部由上方真源派生，不手抄第二份。 */

export interface PricingOfferJsonLd {
  '@type': 'Offer'
  name: string
  price: string
  priceCurrency: string
  description: string
}

export interface PricingJsonLd {
  '@context': 'https://schema.org'
  '@type': 'OfferCatalog'
  name: string
  itemListElement: PricingOfferJsonLd[]
}

/** /pricing 的 schema.org Offer 数据（PricingPage 经 <JsonLd> 挂载，预渲染同样产出） */
export function pricingJsonLd(): PricingJsonLd {
  const itemListElement = (['basic', 'pro'] as const).map((tier): PricingOfferJsonLd => {
    const card = PLAN_CARDS.find((p) => p.key === tier)!
    const annual = ANNUAL_MONTHLY_DISPLAY[tier]
    return {
      '@type': 'Offer',
      name: card.name,
      price: card.prices.yearly.value.slice(1),
      priceCurrency: 'USD',
      description: `${card.name} — ${annual.value}${annual.unit}, ${annual.billedNote} (${SAVE_BADGE}). ${PRICING_BILLING_COPY.altLead} ${card.prices.monthly.value}${card.prices.monthly.unit}${ALT_MONTHLY_SUFFIX}.`,
    }
  })
  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: 'HamFirst plans',
    itemListElement,
  }
}

/* ---------- 结账直达（结账链路 Change，任务卡口径新增——不动上方锁定串） ----------
 * Choose Basic / Choose Pro 主 CTA 与「or $…」副行直达 GET /api/pay/checkout?plan=…
 * （后端 302 跳 Waffo 托管收银台；successUrl 恒为 https://hamfirst.com/api/pay/return）。
 * plan 键名与后端 src/api/pay.ts PAY_PLANS 逐字一致（basic / basic-annual / pro / pro-annual）；
 * 价格不动：/api/pay/status 的 price 与本页 PLAN_CARDS 同源（$4.9/$49/$9.9/$99），
 * 页面标价 = 结账实收，分文不差。年付主价 → -annual（yearly SKU），副行 → 月付键（monthly SKU）。 */

/** /api/pay/checkout?plan=… 的四档键（键名即 /pricing CTA 契约） */
export type PayPlanKey = 'basic' | 'basic-annual' | 'pro' | 'pro-annual'

/** tier × cycle → plan 键唯一映射（与后端 PAY_PLANS 一一对应） */
export const PAY_PLAN_KEYS: Record<Tier, Record<Cycle, PayPlanKey>> = {
  basic: { monthly: 'basic', yearly: 'basic-annual' },
  pro: { monthly: 'pro', yearly: 'pro-annual' },
}

/** 结账直达 URL：主 CTA 传当前周期、副行传另一周期（Annual 默认 → 主价 yearly、副行 monthly） */
export function payCheckoutUrl(tier: Tier, cycle: Cycle): string {
  return `/api/pay/checkout?plan=${PAY_PLAN_KEYS[tier][cycle]}`
}

/** 付款页披露（PRD §3.5/§9：退款锁定串；手续费率不对外披露，实际费率以后端 PayPal 账号为准） */
export const CHECKOUT_COPY = {
  refundLine: '7-day refund, processing fee applies.',
  refundDetail:
    'Ask within 7 days and we refund what you paid. We deduct only the payment processing fee.',
  renewOn: 'Renew automatically',
  renewOnMonthly: 'Renews each month until you turn it off.',
  renewOnYearly: 'Renews each year until you turn it off.',
  renewOff: 'Non-renewing — your plan ends on its last paid day.',
  cancelLine: 'Cancel anytime.',
} as const

/** 卡支付入口（R15.2 Waffo Pancake，任务卡口径新增——不动上方既有锁定串）：
 *  按钮文案 + 合规小字（卡片信息由 Waffo 处理，不经过本站）。 */
export const CARD_CHECKOUT_COPY = {
  cta: 'Pay with card',
  note: 'Card payments run through Waffo — your card details never touch this site.',
} as const

/** 支付方式能力端点未开放时的付款页面板（R17.8，任务卡口径）：
 *  PayPal / Pay with card 两个通道都不可用时，支付区整块换成一句实话 + Notify me 邮箱收集。 */
export const METHODS_CLOSED_COPY = {
  /** 请求进行中的占位文案（占位盒不闪烁出又消失的按钮） */
  loading: 'Checking payment options…',
  line: "Online payment isn't open yet.",
  notifyLead: "Leave your email and we'll tell you when online payment opens.",
  notifyLabel: 'Notify me',
  /** 成功态：与 notifyLead 同一件事（线上支付开放），不借用功能上线口径 */
  notifyDone: 'You’re on the list ✓ We’ll email you when online payment opens.',
} as const

/** 账号组（账户设置/订阅管理/取消流；PRD §10.2 红线：取消=立即只读+90 天可导出） */
export const ACCOUNT_COPY = {
  readOnlyNotice:
    'Your account is read-only. Your data and exports stay open for 90 days after cancelling.',
  cancelTitle: 'Cancel your subscription?',
  cancelBody:
    'Your account turns read-only right away. Your data and exports stay open for the full 90 days.',
  cancelKeep: 'Keep my plan',
  cancelConfirm: 'Cancel subscription',
} as const
