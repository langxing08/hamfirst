/**
 * 全站导航数据 · 唯一真源
 * 顶部导航（=面包屑菜单）与手机抽屉、页脚均从此取数；
 * 页面禁止自写页头页脚（R8 派工简报硬性纪律）。
 */

export interface NavItem {
  label: string
  href: string
}

export interface NavGroup {
  /** mono 大写组标签：GET LICENSED / OPERATE / EXPLORE */
  cat: string
  items: NavItem[]
}

/** 顶部导航三分组（桌面单行 + 手机抽屉同源） */
export const NAV_GROUPS: NavGroup[] = [
  {
    cat: 'Get licensed',
    items: [{ label: 'Practice Exams', href: '/practice-exam/' }],
  },
  {
    cat: 'Operate',
    items: [
      { label: 'Calculators', href: '/calculators/' },
      { label: 'Frequencies', href: '/ham-radio/frequencies/' },
      { label: 'Band Plan', href: '/ham-radio/band-plan/' },
      { label: 'Propagation', href: '/propagation/' },
      { label: 'Logbook', href: '/logbook/' },
    ],
  },
  {
    cat: 'Explore',
    items: [
      { label: 'Morse Code', href: '/morse-code/' },
      { label: 'Phonetics', href: '/phonetic-alphabet/' },
      { label: 'Pricing', href: '/pricing/' },
    ],
  },
]

/** 页脚三组（hero-final-v8 终态：三组且仅三组，无底行；
 *  Resources 含 FAQ 依 2026-10-29 全站收官版页脚） */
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
      { label: 'Mock exam', href: '/practice-exam/' },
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
    ],
  },
]
