import { useEffect, useState } from 'react'
import { fetchSessionState, type SessionState } from './session'

/**
 * 会话钩子（R11.3 引入；R13.1 提为共享）：
 * 挂载取 /api/auth/session（失败降级游客态），session 拉取期间按 guest 渲染。
 * R13.1 起页头 CTA / Hero 大 CTA 也按登录态换话术，同页多个消费者共享
 * 同一次请求（模块级 promise 缓存）；登录走 OAuth 整页跳转、退出后整页
 * 回首页，缓存生命周期与页面实例一致，无需失效策略。
 */
let cached: Promise<SessionState> | null = null
function sessionOnce(): Promise<SessionState> {
  if (!cached) cached = fetchSessionState()
  return cached
}

export function useSession(): SessionState {
  const [session, setSession] = useState<SessionState>({ kind: 'guest' })
  useEffect(() => {
    let alive = true
    sessionOnce().then((s) => {
      if (alive) setSession(s)
    })
    return () => {
      alive = false
    }
  }, [])
  return session
}
