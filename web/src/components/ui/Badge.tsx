import type { HTMLAttributes } from 'react'

type Tier = 'basic' | 'pro'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** 档位：BASIC=描边式 / PRO=实心式（moying-color-system-v1 token 表） */
  tier: Tier
}

/** 档位徽标（门控前置纪律：付费/登录控件点击前自带档位标识） */
export function Badge({ tier, className = '', ...rest }: BadgeProps) {
  return (
    <span className={`badge badge--${tier} ${className}`.trim()} {...rest}>
      {tier === 'pro' ? 'PRO' : 'BASIC'}
    </span>
  )
}
