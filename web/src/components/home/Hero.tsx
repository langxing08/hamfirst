import { Button } from '../ui/Button'
import { QuizCard } from './QuizCard'
import { useSession } from '../../lib/useSession'

/** Hero 区（hero-final-v8 终稿：左=H1/副文案/双 CTA/桥接小字，右=快测卡） */
export function Hero() {
  const session = useSession() // R13.1：主 CTA 按登录态自适应（拉取期按游客渲染）
  return (
    <section className="hero">
      <div className="hero-grid">
        <div className="hero-copy">
          <h1>From your first dit to your first contact.</h1>
          <p className="sub">
            Could you pass today? Try real FCC exam questions with instant scoring, and see the why
            behind every answer.
          </p>
          <div className="hero-cta">
            {/* 主 CTA 直链 Technician 整考（R5.5f：不滚屏到卡）；
                R13.1 话术按登录态：游客=free 获客话术 / 已登录=直达动作，链接不动 */}
            <Button variant="primary" href="/practice-exam/technician/">
              {session.kind === 'user' ? 'Start practice exam' : 'Start a free practice test'}
            </Button>
            <Button variant="outline" href="/logbook/">
              Already licensed? Your logbook &amp; tools
            </Button>
          </div>
          <p className="hero-bridge">Real FCC exam questions, explained. No account needed to try.</p>
        </div>
        <QuizCard />
      </div>
    </section>
  )
}
