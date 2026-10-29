/**
 * 输入框 IME 纪律（tattoo P0 教训固化）：
 * 组合输入期间（拼音/IME composition）绝不碰 value——不清洗、不转换、不截断；
 * 仅在 compositionend 之后对最终串做一次清洗。
 * 所有需要「边输边转」的工具输入框（翻译器/呼号生成器等）一律走本 hook。
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export function useImeInput(opts: {
  /** compositionend 后对整串清洗（如大写化/字符集过滤）；组合期间不调用 */
  clean?: (v: string) => string
  initialValue?: string
}) {
  const { clean, initialValue = '' } = opts
  const [value, setValue] = useState(initialValue)
  const composing = useRef(false)
  const pending = useRef<string | null>(null)

  const applyClean = useCallback(
    (raw: string) => {
      setValue(clean ? clean(raw) : raw)
    },
    [clean],
  )

  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const raw = e.target.value
      if (composing.current) {
        // 组合期：原样保留，不碰 value（交给浏览器渲染组合文本）
        pending.current = raw
        return
      }
      applyClean(raw)
    },
    [applyClean],
  )

  const onCompositionStart = useCallback(() => {
    composing.current = true
    pending.current = null
  }, [])

  const onCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      composing.current = false
      pending.current = null
      applyClean(e.currentTarget.value)
    },
    [applyClean],
  )

  // 卸载时兜底（组合未结束就离开）
  useEffect(
    () => () => {
      if (pending.current !== null) applyClean(pending.current)
    },
    [applyClean],
  )

  return { value, setValue, imeProps: { onChange, onCompositionStart, onCompositionEnd } }
}
