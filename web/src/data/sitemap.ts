/**
 * /sitemap/ HTML 目录页数据（R17.2）
 * ---------------------------------------------------------------
 * 全部公开 URL 的用户目录，按 Practice / Tools / Learn / Legal 分组。
 * 纪律：
 *  - 这里只做「分组 + 人读标签」，URL 集合不得少于 Worker /sitemap.xml 的公开清单
 *    （scripts/check-links.py 对照 ../src/seo/public-routes.generated.ts 断言全覆盖；
 *    新增公开路由而忘了登记 → check-links FAIL）。
 *  - 不列 /account/*、/checkout/*（robots Disallow 的私有/交易页）、客户端重定向
 *    （/practice-exam/、/log/*）与本页自身。
 *  - 标签取站内导航/页脚既有叫法，不另造词。
 */
export interface SitemapEntry {
  href: string
  label: string
}

export interface SitemapGroup {
  title: string
  items: SitemapEntry[]
}

export const SITEMAP_GROUPS: SitemapGroup[] = [
  {
    title: 'Practice',
    items: [
      { href: '/', label: 'Home' },
      { href: '/practice-exam/technician/', label: 'Technician practice exam' },
      { href: '/practice-exam/general/', label: 'General practice exam' },
      { href: '/practice-exam/extra/', label: 'Amateur Extra practice exam' },
      { href: '/pricing/', label: 'Pricing — Basic & Pro' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { href: '/calculators/', label: 'Antenna & coax calculators' },
      { href: '/calculators/dipole/', label: 'Dipole calculator' },
      { href: '/calculators/inverted-v/', label: 'Inverted-V calculator' },
      { href: '/calculators/efhw/', label: 'EFHW calculator' },
      { href: '/calculators/j-pole/', label: 'J-pole calculator' },
      { href: '/calculators/quarter-wave-vertical/', label: 'Quarter-wave vertical calculator' },
      { href: '/calculators/ground-plane/', label: 'Ground plane calculator' },
      { href: '/calculators/rf-exposure/', label: 'RF exposure check' },
      { href: '/calculators/coax-loss/', label: 'Coax loss calculator' },
      { href: '/ham-radio/frequencies/', label: 'Frequencies' },
      { href: '/ham-radio/frequencies/2-meter/', label: '2 meter band plan' },
      { href: '/ham-radio/frequencies/2-meter-aprs/', label: '2 meter APRS frequency' },
      { href: '/ham-radio/frequencies/70-centimeter/', label: '70 cm band plan' },
      { href: '/ham-radio/frequencies/10-meter/', label: '10 meter band plan' },
      { href: '/ham-radio/frequencies/6-meter/', label: '6 meter band plan' },
      { href: '/ham-radio/frequencies/60-meter/', label: '60 meter channels' },
      { href: '/ham-radio/band-plan/', label: 'Band plan' },
      { href: '/propagation/', label: 'Propagation' },
      { href: '/morse-code/', label: 'Morse code' },
      { href: '/morse-code/learn/', label: 'Learn Morse code' },
      { href: '/morse-code/trainer/', label: 'CW trainer' },
      { href: '/morse-code/chart/', label: 'Morse code chart' },
      { href: '/morse-code/translator/', label: 'Morse code translator' },
      { href: '/morse-code/radio/', label: 'Morse code radio' },
      { href: '/morse-code/abbreviations/', label: 'CW abbreviations & Q-codes' },
      { href: '/morse-code/alphabet/', label: 'Morse alphabet' },
      { href: '/phonetic-alphabet/', label: 'Phonetic alphabet' },
      { href: '/logbook/', label: 'Logbook' },
      { href: '/logbook/new-entry/', label: 'Log a contact' },
      { href: '/logbook/adif/', label: 'ADIF import & export' },
      { href: '/logbook/sync/', label: 'Logbook sync' },
      { href: '/logbook/stats/', label: 'Logbook stats' },
      { href: '/logbook/awards/', label: 'Awards progress' },
      { href: '/logbook/first-30-days/', label: 'First 30 days on the air' },
    ],
  },
  {
    title: 'Learn',
    items: [
      { href: '/study/what-is-a-ham-radio/', label: 'What is a ham radio?' },
      { href: '/study/how-to-get-a-ham-radio-license/', label: 'How to get a ham radio license' },
      { href: '/study/ham-radio-license-test/', label: 'Ham radio license test' },
      { href: '/study/ham-radio-testing-near-me/', label: 'Find a ham radio test' },
      { href: '/study/can-you-take-the-ham-radio-test-online/', label: 'Take the test online?' },
      { href: '/study/ham-radio-license-cost/', label: 'License cost breakdown' },
      { href: '/study/ham-radio-exam-day/', label: 'Exam day: what to expect' },
      { href: '/study/technician-vs-general-license/', label: 'Technician vs. General' },
      { href: '/study/iss-sstv/', label: 'Receive ISS SSTV images' },
      { href: '/ham-radio/outlet/', label: 'Ham Radio Outlet guide' },
      { href: '/study/technician/t0-electrical-safety/', label: 'T0 — Electrical safety' },
      { href: '/study/technician/t1-rules/', label: 'T1 — FCC rules' },
      { href: '/study/technician/t2-operating/', label: 'T2 — Operating procedures' },
      { href: '/study/technician/t3-propagation/', label: 'T3 — Radio wave propagation' },
      { href: '/study/technician/t4-practices/', label: 'T4 — Amateur radio practices' },
      { href: '/study/technician/t5-electrical/', label: 'T5 — Electrical principles' },
      { href: '/study/technician/t6-components/', label: 'T6 — Electronic components' },
      { href: '/study/technician/t7-safety/', label: 'T7 — Practical circuits' },
      { href: '/study/technician/t8-signals/', label: 'T8 — Signals and emissions' },
      { href: '/study/technician/t9-antennas/', label: 'T9 — Antennas and feed lines' },
    ],
  },
  {
    title: 'Legal',
    items: [
      { href: '/legal/terms/', label: 'Terms of Service' },
      { href: '/legal/privacy/', label: 'Privacy Policy' },
      { href: '/legal/disclaimers/', label: 'Disclaimers' },
      { href: '/legal/faq/', label: 'FAQ' },
      { href: '/legal/about/', label: 'About' },
      { href: '/legal/contact/', label: 'Contact' },
    ],
  },
]
