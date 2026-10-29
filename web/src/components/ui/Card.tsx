import type { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 顶部 2px 主色条（做题卡等强调卡） */
  topBar?: boolean
}

/** 卡片：白底 + 结构边框，可选顶部主色条 */
export function Card({ topBar = false, className = '', ...rest }: CardProps) {
  return <div className={`card ${topBar ? 'card--topbar' : ''} ${className}`.trim()} {...rest} />
}
