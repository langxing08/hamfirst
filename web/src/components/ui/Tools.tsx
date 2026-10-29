/**
 * 工具簇共享 UI：徽标 chip、门控（BASIC/PRO）、单选 chip 组、节标题、mono tabs。
 * 复用 ui.css 的 .badge / .badge--basic / .badge--pro。
 */
import { useState, type ReactNode } from 'react'
import { Button } from './Button'

/** BASIC / PRO 小徽标（不放按钮里，放行内标签位） */
export function TierBadge({ tier }: { tier: 'BASIC' | 'PRO' }) {
  return <span className={`badge badge--${tier.toLowerCase()}`}>{tier}</span>
}

/** 带徽标的动作按钮：点击不执行动作，弹出门控说明卡（设计稿 3.4.5 模式） */
export function GateButton({
  label,
  tier,
  icon,
  onOpen,
}: {
  label: string
  tier: 'BASIC' | 'PRO'
  icon?: ReactNode
  onOpen: () => void
}) {
  return (
    <span className="gate-btn-wrap">
      <button type="button" className="btn btn--outline btn--sm gate-btn" onClick={onOpen}>
        {icon}
        {label}
        <TierBadge tier={tier} />
      </button>
    </span>
  )
}

/** 门控说明卡（eyebrow / 标题 / 一句话价值 / CTA / 登录提示） */
export function GateCard({
  eyebrow,
  title,
  sentence,
  cta,
  signin,
  onClose,
}: {
  eyebrow: string
  title: string
  sentence: string
  cta: string
  signin?: string
  onClose: () => void
}) {
  return (
    <div className="gate-card card card--topbar">
      <div className="card__pad gate-card__pad">
        <div className="gate-card__head">
          <span className="eyebrow-tag">{eyebrow}</span>
          <button type="button" className="gate-card__x mono" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <p className="gate-card__title">{title}</p>
        <p className="gate-card__sentence">{sentence}</p>
        <div className="gate-card__cta">
          <Button href="/pricing/" variant="primary" small>
            {cta}
          </Button>
        </div>
        {signin ? <p className="gate-card__signin mono">{signin}</p> : null}
      </div>
    </div>
  )
}

/** 便捷组合：按钮 + 点开后的说明卡 */
export function GateFlow(props: {
  label: string
  tier: 'BASIC' | 'PRO'
  eyebrow: string
  title: string
  sentence: string
  cta: string
  signin?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <GateButton label={props.label} tier={props.tier} onOpen={() => setOpen(true)} />
      {open ? (
        <GateCard
          eyebrow={props.eyebrow}
          title={props.title}
          sentence={props.sentence}
          cta={props.cta}
          signin={props.signin}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

/** 单选 chip 组（LICENSE / MODE / 预设频点等） */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  ariaLabel,
}: {
  options: { key: T; label: string; badge?: 'BASIC' | 'PRO' }[]
  value: T
  onChange: (v: T) => void
  size?: 'sm' | 'md'
  ariaLabel: string
}) {
  return (
    <div className={`chip-group chip-group--${size}`} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={`chip mono ${value === o.key ? 'chip--on' : ''}`}
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
        >
          {o.label}
          {o.badge ? <TierBadge tier={o.badge} /> : null}
        </button>
      ))}
    </div>
  )
}

/** 节标题：mono 小标签 + 细线（SEC. 01 —— WIRE ANTENNAS） */
export function SectionHead({ sec, title }: { sec?: string; title: string }) {
  return (
    <div className="sec-head">
      {sec ? <span className="sec-head__sec mono">{sec}</span> : null}
      <h2 className="sec-head__title">{title}</h2>
      <span className="sec-head__rule" aria-hidden="true" />
    </div>
  )
}

/** mono tab 条（READ THE CHART / TEST YOURSELF BY EAR） */
export function MonoTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: { key: T; label: string }[]
  value: T
  onChange: (v: T) => void
  ariaLabel: string
}) {
  return (
    <div className="mono-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          className={`mono-tab mono ${value === t.key ? 'mono-tab--on' : ''}`}
          onClick={() => onChange(t.key)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
