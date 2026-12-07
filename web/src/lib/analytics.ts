/**
 * 工具漏斗埋点助手（唯一出口）· 2026-12-01 增长线
 * ------------------------------------------------------------
 * 三类漏斗事件（snake_case，全站统一口径）：
 *   task_start    —— 用户开始用工具（开始按钮 / 首次输入）
 *   task_complete —— 工具出结果 / 出成绩
 *   export        —— 导出动作（打印清单 / 导出报告 / 复制产物 / 保存运行 / 分享链接）
 * 双通道：
 *   1) Plausible —— window.plausible(event, { props: { tool_name } })
 *   2) GA4/GTM  —— window.gtag('event', ...)；GTM 容器下 gtag 可能未定义，回退 dataLayer.push
 * 容错纪律：任一通道缺失 / 脚本被拦截 / 调用抛错，一律静默降级——埋点绝不阻塞 UI、绝不向上抛。
 * 参数口径：事件名与参数名统一 snake_case，两条通道固定同名同值带 tool_name（工具名，snake_case）。
 */

export type ToolFunnelEvent = 'task_start' | 'task_complete' | 'export'

type PlausibleFn = (event: string, options?: { props?: Record<string, string> }) => void

type GtagFn = (method: 'event', eventName: string, params?: Record<string, string>) => void

interface AnalyticsWindow {
  plausible?: unknown
  gtag?: unknown
  dataLayer?: unknown
}

/** 单次事件双发；页面只在动作发生处调用本函数，不感知通道细节 */
export function trackToolEvent(event: ToolFunnelEvent, toolName: string): void {
  try {
    if (typeof window === 'undefined') return
    const w = window as unknown as AnalyticsWindow

    // 通道 1：Plausible 自定义事件
    if (typeof w.plausible === 'function') {
      try {
        ;(w.plausible as PlausibleFn)(event, { props: { tool_name: toolName } })
      } catch {
        /* 脚本被拦截 / 扩展改写：静默降级 */
      }
    }

    // 通道 2：GA4（gtag 直发；缺位则 GTM dataLayer 事件流兜底）
    if (typeof w.gtag === 'function') {
      try {
        ;(w.gtag as GtagFn)('event', event, { tool_name: toolName })
      } catch {
        /* 静默降级 */
      }
    } else if (Array.isArray(w.dataLayer)) {
      try {
        w.dataLayer.push({ event, tool_name: toolName })
      } catch {
        /* 静默降级 */
      }
    }
  } catch {
    /* 双保险：助手自身异常也不外泄到 UI */
  }
}
