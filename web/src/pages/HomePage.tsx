import { Layout } from '../components/layout/Layout'
import { Hero } from '../components/home/Hero'
import { Journey } from '../components/home/Journey'
import { Toolkit } from '../components/home/Toolkit'
import { useSEO } from '../seo'

/** 首页（hero-final-v8 终稿）：hero 快测 → 五步旅程 → Operators' toolkit；页头页脚走 Layout 唯一实现 */
export function HomePage() {
  useSEO('/')
  return (
    <Layout>
      <Hero />
      <Journey />
      <Toolkit />
    </Layout>
  )
}
