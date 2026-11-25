/**
 * 全站导航数据 · 唯一真源
 * 顶部导航（桌面一级+下拉 / 手机抽屉手风琴）与页脚均从此取数；
 * 页面禁止自写页头页脚（R8 派工简报硬性纪律）。
 *
 * R8.13 顶部导航重构（依 R8.12 墨影 IA 表，老板已批目标形态）：
 * 一级 5 项 = Practice Exams / Tools▾ / Learn▾ / Logbook / Pricing；
 * 原三组 9 链接全保留、URL 零变化；Propagation 归 Tools▾（查的决策链）。
 */

export interface NavItem {
  label: string
  href: string
  /**
   * 下拉内分组标题（R17.2）：该项之前渲染一行分组标签，其后同组项不再重复。
   * 仅顶部下拉/手机抽屉子项使用；页脚忽略。
   */
  group?: string
}

/** 一级项：直链 或 下拉（children） */
export type NavEntry =
  | NavItem
  | { label: string; children: NavItem[] }

/** 顶部导航一级序列（桌面单行 + 手机抽屉手风琴同源） */
export const PRIMARY_NAV: NavEntry[] = [
  { label: 'Practice Exams', href: '/practice-exam/technician/' },
  {
    label: 'Tools',
    children: [
      { label: 'Calculators', href: '/calculators/' },
      { label: 'Frequencies', href: '/ham-radio/frequencies/' },
      { label: 'Band Plan', href: '/ham-radio/band-plan/' },
      { label: 'Propagation', href: '/propagation/' },
    ],
  },
  {
    label: 'Learn',
    children: [
      // R17.2「License guides」分组：5 篇长文统一入口（Study Guides=取证支柱页 how-to，
      // 标签/URL 零变化；其余 4 篇此前零入链——moyin-seo-geo-audit-v2 P0-4）
      { label: 'Study Guides', href: '/study/how-to-get-a-ham-radio-license/', group: 'License guides' },
      { label: 'License cost', href: '/study/ham-radio-license-cost/' },
      { label: 'Exam day', href: '/study/ham-radio-exam-day/' },
      { label: 'Technician vs. General', href: '/study/technician-vs-general-license/' },
      { label: 'ISS SSTV', href: '/study/iss-sstv/' },
      { label: 'Morse Code', href: '/morse-code/' },
      { label: 'Phonetics', href: '/phonetic-alphabet/' },
    ],
  },
  { label: 'Logbook', href: '/logbook/' },
  { label: 'Pricing', href: '/pricing/' },
]

/** 页脚三组（hero-final-v8 终态：三组且仅三组，无底行；R8.13 不动）。
 *  Resources 含 FAQ 依 2026-10-29 全站收官版页脚 */
export interface FooterGroup {
  title: string
  items: (NavItem & { external?: boolean })[]
}

export const FOOTER_GROUPS: FooterGroup[] = [
  {
    title: 'Practice',
    items: [
      { label: 'Technician', href: '/practice-exam/technician/' },
      { label: 'General', href: '/practice-exam/general/' },
      { label: 'Extra', href: '/practice-exam/extra/' },
      { label: 'Mock exam', href: '/practice-exam/technician/' },
    ],
  },
  {
    title: 'Tools',
    items: [
      { label: 'Calculators', href: '/calculators/' },
      { label: 'Morse', href: '/morse-code/' },
      { label: 'Phonetic', href: '/phonetic-alphabet/' },
      { label: 'Frequencies', href: '/ham-radio/frequencies/' },
      { label: 'Band Plan', href: '/ham-radio/band-plan/' },
      { label: 'Logbook', href: '/logbook/' },
    ],
  },
  {
    title: 'Resources',
    items: [
      { label: 'About', href: '/legal/about/' },
      { label: 'FAQ', href: '/legal/faq/' },
      { label: 'Contact', href: '/legal/contact/' },
      { label: 'NCVEC question pools ↗', href: 'https://www.ncvec.org/', external: true },
      {
        label: 'FCC ULS license search ↗',
        href: 'https://wireless2.fcc.gov/UlsApp/UlsSearch/searchLicense.jsp',
        external: true,
      },
      { label: 'Terms', href: '/legal/terms/' },
      { label: 'Privacy', href: '/legal/privacy/' },
      { label: 'Disclaimers', href: '/legal/disclaimers/' },
      { label: 'Site map', href: '/sitemap/' },
    ],
  },
]
