/**
 * 站点事件上报助手（唯一出口）· Events 契约（read_plan("owner-accounts.md")「Events」章节）
 * ------------------------------------------------------------
 * 单通道：POST /api/_site/events → Worker 落 D1 shipsite_events（id=evt_+16hex 由 Worker 生成，201/{id}）。
 * 载荷 { name, path, props?, sid? }：path=调用当下的 location.pathname；props 只放少量短标量
 * （格式/档位/时长等，绝不放访客输入的内容）。sid 仅 "session" 模式且访客同意后，由站点同意控件经
 * setSiteEventsSidProvider 注入读取器取得；aggregate/none 缺省不下发 sid，浏览器也不保存任何测量标识
 * （无 cookie / sessionStorage / localStorage）。
 * 调用纪律：只在事件真实发生的时刻调用（路由切换的 page_view、考试提交、加入 waitlist 等关键动作，
 * 每次发生一次），绝不在页面加载时批量上报——本模块无模块级自动触发、无定时器、无批量队列。
 * 结算四名（purchase/refund/checkout_started/checkout_completed）只由 Worker 结算代码直写，此处静默拒发
 * （Worker 对这四个名字一律 400）。容错：sendBeacon 缺位回退 fetch keepalive 并取消响应体（响应体不读不弃
 * 会让连接一直挂着，等 network-idle 的测试工具会在每个页面超时）；任何失败静默降级，绝不阻塞 UI、绝不上抛。
 */

const ENDPOINT = '/api/_site/events'
const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/
const RESERVED_NAMES = new Set(['purchase', 'refund', 'checkout_started', 'checkout_completed'])

export type SiteEventProps = Record<string, string | number | boolean>

interface SiteEventPayload {
  name: string
  path: string
  props?: SiteEventProps
  sid?: string
}

let readSid: (() => string | null) | null = null

/** "session" 模式专用：站点同意控件在访客同意后注入 sid 读取器；传 null 恢复匿名缺省（不下发 sid） */
export function setSiteEventsSidProvider(read: (() => string | null) | null): void {
  readSid = read
}

/** page_view：在页面视图真实发生的时刻调用（路由切换/进入页面），不在页面加载时批量上报 */
export function trackPageView(props?: SiteEventProps): void {
  trackEvent('page_view', props)
}

/** 关键动作出口：动作真实发生的时刻调用一次（如考试提交、加入 waitlist）；失败静默，不阻塞 UI */
export function trackEvent(name: string, props?: SiteEventProps): void {
  try {
    if (typeof window === 'undefined') return
    if (!NAME_RE.test(name) || RESERVED_NAMES.has(name)) return
    const payload: SiteEventPayload = {
      name,
      path: window.location.pathname,
    }
    if (props) payload.props = props
    try {
      const sid = readSid ? readSid() : null
      if (sid) payload.sid = sid
    } catch {
      /* sid 读取器异常：按匿名发送 */
    }
    const body = JSON.stringify(payload)
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))
      return
    }
    void fetch(ENDPOINT, { method: 'POST', body, keepalive: true })
      .then((r) => {
        void r.body?.cancel()
      })
      .catch(() => {
        /* 静默降级 */
      })
  } catch {
    /* 双保险：助手自身异常不外泄到 UI */
  }
}
