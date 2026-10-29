import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'outline' | 'signin'

const base = 'btn'
const variantClass: Record<Variant, string> = {
  primary: 'btn--primary',
  outline: 'btn--outline',
  signin: 'btn--signin',
}

interface CommonProps {
  variant?: Variant
  small?: boolean
}

type ButtonAsLink = CommonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
type ButtonAsButton = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>

function cls(p: CommonProps) {
  return [base, p.variant ? variantClass[p.variant] : '', p.small ? 'btn--sm' : '']
    .filter(Boolean)
    .join(' ')
}

/** 按钮：primary=实心主蓝 / outline=反色描边 / signin=Sign in 描边钮（token 表专款） */
export function Button(props: ButtonAsButton): JSX.Element
export function Button(props: ButtonAsLink): JSX.Element
export function Button(props: ButtonAsButton | ButtonAsLink) {
  if ('href' in props) {
    const { variant, small, ...rest } = props as ButtonAsLink
    return <a className={cls({ variant, small })} {...rest} />
  }
  const { variant, small, ...rest } = props as ButtonAsButton
  return <button className={cls({ variant, small })} {...rest} />
}
