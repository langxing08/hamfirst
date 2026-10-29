import type { InputHTMLAttributes } from 'react'

/** 文本输入框（waitlist 邮箱收集等；Date/Time 一律文本输入+格式校验为厂规，本组件不提供 date 类型捷径） */
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props
  return <input className={`input ${className}`.trim()} {...rest} />
}
