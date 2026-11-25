import { forwardRef } from 'react'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'outline' | 'signin' | 'google'

const base = 'btn'
const variantClass: Record<Variant, string> = {
  primary: 'btn--primary',
  outline: 'btn--outline',
  signin: 'btn--signin',
  google: 'btn--google',
}

interface CommonProps {
  variant?: Variant
  small?: boolean
  /** 仅 variant="google"：撑满容器（门控墙 / 弹窗） */
  block?: boolean
}

/** Google 四色 G（站内自托管 /public/brand/google-g.svg；官方 20×20，三档同尺寸不缩放） */
function GoogleG() {
  return <img src="/brand/google-g.svg" alt="" width="20" height="20" aria-hidden="true" />
}

const GOOGLE_LABEL = 'Sign in with Google'

export type ButtonAsLink = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
export type ButtonAsButton = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>

function cls(p: CommonProps) {
  if (p.variant === 'google') {
    // 规格顺序：btn--google（基类自带 .btn）→ 尺寸档（sm / block）；children 由组件固定渲染
    return ['btn', 'btn--google', p.small ? 'btn--google--sm' : '', p.block ? 'btn--google--block' : '']
      .filter(Boolean)
      .join(' ')
  }
  return [base, p.variant ? variantClass[p.variant] : '', p.small ? 'btn--sm' : '']
    .filter(Boolean)
    .join(' ')
}

/** Google 钮：G 固定前置；文案默认固定「Sign in with Google」，仅当调用方显式传 children（如 busy 态）才替换 */
function content(props: { variant?: Variant; children?: React.ReactNode }) {
  if (props.variant !== 'google') return props.children
  const label = props.children === undefined || props.children === null ? GOOGLE_LABEL : props.children
  return (
    <>
      <GoogleG />
      {label}
    </>
  )
}

const ButtonLink = forwardRef<HTMLAnchorElement, ButtonAsLink>(function ButtonLink(props, ref) {
  const { variant, small, block, ...rest } = props
  return (
    <a className={cls({ variant, small, block })} ref={ref} {...rest}>
      {content(props)}
    </a>
  )
})

const ButtonButton = forwardRef<HTMLButtonElement, ButtonAsButton>(function ButtonButton(props, ref) {
  const { variant, small, block, ...rest } = props
  return (
    <button className={cls({ variant, small, block })} ref={ref} {...rest}>
      {content(props)}
    </button>
  )
})

type ButtonProps = ButtonAsButton | ButtonAsLink

/** 分发壳：显式接 ref 再下发（函数组件不收 ref prop，门控卡要把焦点落到 Google 钮上） */
function ButtonImpl(props: ButtonProps, ref: React.Ref<HTMLAnchorElement> | React.Ref<HTMLButtonElement> | undefined) {
  return 'href' in props ? (
    <ButtonLink ref={ref as React.Ref<HTMLAnchorElement>} {...(props as ButtonAsLink)} />
  ) : (
    <ButtonButton ref={ref as React.Ref<HTMLButtonElement>} {...(props as ButtonAsButton)} />
  )
}

/**
 * 按钮：primary=实心主蓝 / outline=反色描边 / signin=Sign in 描边钮（token 表专款，只给页头「Sign in」）
 * / google=「Sign in with Google」品牌钮（全站唯一组件：G 20px + 固定文案；墨盾裁定 v1）
 */
export const Button = forwardRef<HTMLAnchorElement & HTMLButtonElement, ButtonProps>(ButtonImpl) as {
  (props: ButtonAsLink & { ref?: React.Ref<HTMLAnchorElement> }): JSX.Element
  (props: ButtonAsButton & { ref?: React.Ref<HTMLButtonElement> }): JSX.Element
}
