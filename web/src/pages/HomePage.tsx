import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { Hero } from '../components/home/Hero'
import { Journey } from '../components/home/Journey'
import { Toolkit } from '../components/home/Toolkit'
import { useSEO } from '../seo'

/** 首页（hero-final-v8 终稿）：hero 快测 → 五步旅程 → Operators' toolkit → 相关工具一句话内链；页头页脚走 Layout 唯一实现 */
export function HomePage() {
  useSEO('/')
  return (
    <Layout>
      <Hero />
      <Journey />
      <Toolkit />
      <section className="toolkit" aria-label="Related tools">
        <h2>Related tools</h2>
        <p className="toolkit__more">
          Convert any text to dits and dahs in the{' '}
          <Link to="/morse-code/translator/">Morse code translator</Link>, and see exactly where
          your license lets you transmit on the{' '}
          <Link to="/ham-radio/band-plan/">ham radio band plan</Link>. Still choosing a first
          license? The <Link to="/study/technician-vs-general-license/">technician vs general</Link>{' '}
          comparison covers which to start with. Booked your exam session? The{' '}
          <Link to="/study/ham-radio-exam-day/">exam day guide</Link> covers what to bring and how
          the session runs. New to the hobby? The{' '}
          <Link to="/study/what-is-a-ham-radio/">what is a ham radio</Link> guide gives the
          plain-English beginner's answer.
        </p>
      </section>
    </Layout>
  )
}
