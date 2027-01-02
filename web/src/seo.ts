/**
 * SEO 单源模块（R9.3）
 * ---------------------------------------------------------------
 * - SEO_ROUTES：每路由 title/description 清单（title ≤60 字符、description ≤160、
 *   每页唯一；路由切换由 useSEO 挂载到 document.head）。
 * - canonical/og:url 域名按环境唯一出口 siteOrigin()：
 *     1) 构建/运行时 VITE_SITE_ORIGIN 显式指定（测试用）；
 *     2) 当前站点是 *.workers.dev（staging 预览）→ 用当前 origin；
 *     3) 其余一律生产 https://hamfirst.com 。
 * - og:image 用 /og-image.png（1200×630 品牌占位，TODO 待品牌终版主视觉替换）。
 * - 结构化数据（单源派生，不手抄文案）：
 *     faqJsonLd()       → FAQPage（/legal/faq/，问题对直接取页面 FAQ 数据前 8 条）
 *     breadcrumbJsonLd()→ BreadcrumbList（关键页：首页/工具 hub/详情页三层）
 * - R17.3 构建期预渲染：scripts/prerender.mjs 对 PUBLIC_ROUTES 逐路由 renderToString，
 *   head 由 resolveSeo() + renderHeadTags()（本模块纯函数）生成——与 useSEO 同一份数据与
 *   拼装规则，保证「不执行 JS 的 curl 取回的 head」=「渲染态 head」。运行时仍为纯 SPA。
 */
import { useEffect } from 'react'

/** 面包屑一跳：展示名 + 站内路径（带尾斜杠，与路由表一致） */
export interface Crumb {
  name: string
  path: string
}

/** 一条路由解析完成的全部 head 数据（useSEO 运行时挂载 / 预渲染期输出共用） */
export interface ResolvedSeo {
  title: string
  description: string
  canonical: string
  crumbs: Crumb[]
  ogImage: string
}

export interface SeoMeta {
  title: string
  description: string
  /** 有关键层级的页面（hub/详情）注入 BreadcrumbList */
  crumbs?: Crumb[]
}

/** useSEO 的动态覆盖项（动态路由如 /practice-exam/:level/ 传实际值；文案单源见 lib/examSeo.ts） */
export interface SeoOverrides extends Partial<SeoMeta> {
  /** canonical 实际路径，默认取 routeKey 本身 */
  path?: string
}

export const SITE_NAME = 'HamFirst'

/** TODO(brand): 1200×630 占位品牌图（天线图标+字标），待品牌终版主视觉替换 */
const OG_IMAGE_PATH = '/og-image.png'

const HOME: Crumb = { name: 'Home', path: '/' }
const CR_CALC: Crumb = { name: 'Antenna Calculators', path: '/calculators/' }
const CR_FREQ: Crumb = { name: 'Ham Radio Frequencies', path: '/ham-radio/frequencies/' }
const CR_MORSE: Crumb = { name: 'Morse Code', path: '/morse-code/' }
const CR_LOG: Crumb = { name: 'Logbook', path: '/logbook/' }
/** /study/* 面包屑中段：指向支柱页（Learn 下拉「Study Guides」同目标） */
const CR_STUDY: Crumb = { name: 'Study Guides', path: '/study/how-to-get-a-ham-radio-license/' }

/** 每路由 SEO 清单 —— 全站唯一出处；文案禁免费承诺禁词 */
export const SEO_ROUTES: Record<string, SeoMeta> = {
  '/': {
    title: 'Ham Radio Practice Exams, Calculators & Tools | HamFirst',
    description:
      'Free ham radio license practice exams with real FCC questions, plus daily operator tools — antenna calculators, band plans, propagation, CW trainer and a logbook.',
  },
  // —— 计算器簇 ——
  '/calculators/': {
    title: 'Ham Radio Antenna & Coax Calculators | HamFirst',
    description:
      'Cut antennas that resonate: dipoles, inverted-Vs, EFHW, J-poles and verticals, plus RF exposure and coax loss calculators for every ham band.',
    crumbs: [HOME, CR_CALC],
  },
  '/calculators/dipole/': {
    title: 'Dipole Antenna Calculator | HamFirst',
    description:
      'Enter any frequency and get both dipole leg lengths in feet or meters, with common band sizes and the 468/f formula behind the math.',
    crumbs: [HOME, CR_CALC, { name: 'Dipole', path: '/calculators/dipole/' }],
  },
  '/calculators/inverted-v/': {
    title: 'Inverted-V Antenna Calculator | HamFirst',
    description:
      'One mast, two sloping legs: inverted-V leg lengths and apex guidance for any frequency, plus how it differs from a flat dipole.',
    crumbs: [HOME, CR_CALC, { name: 'Inverted-V', path: '/calculators/inverted-v/' }],
  },
  '/calculators/efhw/': {
    title: 'End-Fed Half-Wave (EFHW) Calculator | HamFirst',
    description:
      'EFHW wire length and 49:1 matching transformer specs for any frequency, with common band sizes and the math behind this one-wire antenna.',
    crumbs: [HOME, CR_CALC, { name: 'EFHW', path: '/calculators/efhw/' }],
  },
  '/calculators/j-pole/': {
    title: 'J-Pole Antenna Calculator | HamFirst',
    description:
      'Half-wave J-pole dimensions for VHF and UHF — long side, short side and feedpoint for any frequency, in ladder line or copper pipe.',
    crumbs: [HOME, CR_CALC, { name: 'J-Pole', path: '/calculators/j-pole/' }],
  },
  '/calculators/quarter-wave-vertical/': {
    title: 'Quarter-Wave Vertical Calculator | HamFirst',
    description:
      'Quarter-wave vertical element length and radial counts for any frequency, with common band sizes and the formula behind this ground-mounted workhorse.',
    crumbs: [HOME, CR_CALC, { name: 'Quarter-Wave Vertical', path: '/calculators/quarter-wave-vertical/' }],
  },
  '/calculators/ground-plane/': {
    title: 'Ground Plane Antenna Calculator | HamFirst',
    description:
      'Vertical element plus four drooping radials at 45° — ground plane dimensions for any VHF or UHF frequency, and why the droop matters.',
    crumbs: [HOME, CR_CALC, { name: 'Ground Plane', path: '/calculators/ground-plane/' }],
  },
  '/calculators/rf-exposure/': {
    title: 'RF Exposure Check — FCC OET-65 | HamFirst',
    description:
      'Estimate MPE compliance distance from power, frequency, antenna gain and duty cycle under the FCC OET-65 method before you run high power.',
    crumbs: [HOME, CR_CALC, { name: 'RF Exposure', path: '/calculators/rf-exposure/' }],
  },
  '/calculators/coax-loss/': {
    title: 'Coax Loss Calculator (dB per 100 ft) | HamFirst',
    description:
      'See what actually reaches your antenna: coax loss per 100 ft for common cables, plus total run loss and the watts delivered at the far end.',
    crumbs: [HOME, CR_CALC, { name: 'Coax Loss', path: '/calculators/coax-loss/' }],
  },
  // —— 频率簇 ——
  '/ham-radio/frequencies/': {
    title: 'Ham Radio Frequencies & Band Chart | HamFirst',
    description:
      'Every US ham band at a glance — privileges by license class, permitted modes, and where Technicians can operate right away, from 160 m through 70 cm.',
    crumbs: [HOME, CR_FREQ],
  },
  '/ham-radio/band-plan/': {
    title: 'US Ham Radio Band Plan Chart | HamFirst',
    description:
      'The full US amateur band plan — band edges, license privileges and mode segments from 160 meters to 70 centimeters, printable for the shack wall.',
    crumbs: [HOME, CR_FREQ, { name: 'Band Plan', path: '/ham-radio/band-plan/' }],
  },
  // —— /ham-radio/outlet/：HRO 购买指南（study article 模式；title/description 与 content md frontmatter 同源收口）——
  '/ham-radio/outlet/': {
    title: 'Ham Radio Outlet — Stores, Hours & Alternatives | HamFirst',
    description:
      'What Ham Radio Outlet is, where its US stores are (per the official hamradio.com store locator), and trustworthy alternatives for buying ham radio gear.',
    crumbs: [HOME, CR_STUDY, { name: 'Ham Radio Outlet', path: '/ham-radio/outlet/' }],
  },
  '/ham-radio/frequencies/2-meter/': {
    title: '2 Meter Band Plan (144–148 MHz) | HamFirst',
    description:
      'The 2 meter band laid out segment by segment — repeater sub-bands, the 600 kHz offset rule, simplex calling, and what each license class can use.',
    crumbs: [HOME, CR_FREQ, { name: '2 Meters', path: '/ham-radio/frequencies/2-meter/' }],
  },
  '/ham-radio/frequencies/2-meter-aprs/': {
    title: '2 meter APRS frequency — 144.390 MHz | HamFirst',
    description:
      'The 2 meter APRS frequency is 144.390 MHz in the US. See regional variations worldwide, how digipeaters relay positions, and where to set your tracker.',
    crumbs: [HOME, CR_FREQ, { name: '2 meter APRS', path: '/ham-radio/frequencies/2-meter-aprs/' }],
  },
  '/ham-radio/frequencies/70-centimeter/': {
    title: '70 cm Band Plan (420–450 MHz) | HamFirst',
    description:
      'The 70 centimeter band segment by segment — repeater outputs, the +5.0 MHz offset rule, simplex and FM/ATV slices, and where each class can operate.',
    crumbs: [HOME, CR_FREQ, { name: '70 Centimeters', path: '/ham-radio/frequencies/70-centimeter/' }],
  },
  '/ham-radio/frequencies/10-meter/': {
    title: '10 Meter Band Plan (28–29.7 MHz) | HamFirst',
    description:
      'The 10 meter band segment by segment — the Technician SSB window at 28.300–28.500 MHz, CW and data slices, and how the band opens with the sun.',
    crumbs: [HOME, CR_FREQ, { name: '10 Meters', path: '/ham-radio/frequencies/10-meter/' }],
  },
  '/ham-radio/frequencies/6-meter/': {
    title: '6 Meter Band Plan (50–54 MHz) | HamFirst',
    description:
      'The magic band segment by segment — CW and SSB windows near 50.1 MHz, FM and repeater slices, and why 6 meters rewards the patient operator.',
    crumbs: [HOME, CR_FREQ, { name: '6 Meters', path: '/ham-radio/frequencies/6-meter/' }],
  },
  '/ham-radio/frequencies/60-meter/': {
    title: '60 Meter Band Plan — Four Channels + Slice | HamFirst',
    description:
      '60 meters: four channels plus a 5351.5–5366.5 kHz continuous slice — new rules effective 2026-02-13, with power and mode limits per ARRL.',
    crumbs: [HOME, CR_FREQ, { name: '60 Meters', path: '/ham-radio/frequencies/60-meter/' }],
  },
  // —— 摩斯簇 ——
  '/morse-code/': {
    title: 'Morse Code & CW Trainer, Chart & Tools | HamFirst',
    description:
      'Learn Morse code the ham way — a CW trainer, printable code chart, translator, abbreviations and a step-by-step learn track from first dit to solid copy.',
    crumbs: [HOME, CR_MORSE],
  },
  '/morse-code/learn/': {
    title: 'Learn Morse Code Step by Step | HamFirst',
    description:
      'A guided path from the alphabet to full words — grouped practice, prosigns and numbers, with the Morse code chart one click away.',
    crumbs: [HOME, CR_MORSE, { name: 'Learn', path: '/morse-code/learn/' }],
  },
  '/morse-code/trainer/': {
    title: 'CW Trainer — Practice Morse Code by Ear | HamFirst',
    description:
      'Generate random character and word groups at your target WPM, tune tone and spacing, and build real copy speed with timed practice sessions.',
    crumbs: [HOME, CR_MORSE, { name: 'CW Trainer', path: '/morse-code/trainer/' }],
  },
  '/morse-code/chart/': {
    title: 'Morse Code Chart (Printable) | HamFirst',
    description:
      'The full Morse code chart — letters, numbers, punctuation and prosigns — in a clean printable layout for the shack wall.',
    crumbs: [HOME, CR_MORSE, { name: 'Chart', path: '/morse-code/chart/' }],
  },
  '/morse-code/translator/': {
    title: 'Morse Code Translator — Text to Morse & Back | HamFirst',
    description:
      'Free morse code translator: convert English to Morse code and back instantly, with the full letter and number chart, common phrases and audio practice.',
    crumbs: [HOME, CR_MORSE, { name: 'Translator', path: '/morse-code/translator/' }],
  },
  '/morse-code/abbreviations/': {
    title: 'CW Abbreviations & Q-Codes | HamFirst',
    description:
      'The shorthand of the air — common CW abbreviations, Q-codes and procedural signals hams actually use, with an ear check to test your copy.',
    crumbs: [HOME, CR_MORSE, { name: 'Abbreviations', path: '/morse-code/abbreviations/' }],
  },
  '/morse-code/alphabet/': {
    title: 'Morse Code Alphabet — Letters & Numbers | HamFirst',
    description:
      'Every letter and number in Morse code with dit-dah patterns, sized for quick scans between practice runs.',
    crumbs: [HOME, CR_MORSE, { name: 'Alphabet', path: '/morse-code/alphabet/' }],
  },
  '/morse-code/radio/': {
    title: 'Morse Code Radio — CW on the Ham Bands | HamFirst',
    description:
      'Morse code radio explained — how CW is sent and copied by ear, which ham bands carry it, and how beginners start, with free ear training built in.',
    crumbs: [HOME, CR_MORSE, { name: 'Radio', path: '/morse-code/radio/' }],
  },
  // —— 其他工具 ——
  '/phonetic-alphabet/': {
    title: 'NATO Phonetic Alphabet for Ham Radio | HamFirst',
    description:
      'Alpha, Bravo, Charlie — the full NATO phonetic alphabet hams use on phone, plus standard number pronunciations and saved callsign practice.',
    crumbs: [HOME, { name: 'Phonetic Alphabet', path: '/phonetic-alphabet/' }],
  },
  '/propagation/': {
    title: 'Ham Radio Propagation Band Board | HamFirst',
    description:
      'A band-by-band propagation board — which ham bands tend to be open by day and by night, and where your signal can realistically go today.',
    crumbs: [HOME, { name: 'Propagation', path: '/propagation/' }],
  },
  // —— 定价/付款/账号 ——
  '/pricing/': {
    title: "Pricing — Basic, Pro & What's Included | HamFirst",
    description:
      'Simple pricing for the exam simulator and logbook: what each tier includes, how the trial works, and what stays available when a plan ends.',
  },
  '/checkout/': {
    title: 'Checkout | HamFirst',
    description:
      'Review your plan and pay securely — upgrade or renew your HamFirst subscription in a few clicks.',
  },
  '/account/': {
    title: 'Your Account | HamFirst',
    description: 'Manage your callsign, email and sign-in settings for your HamFirst account.',
  },
  '/account/subscription/': {
    title: 'Your Subscription | HamFirst',
    description: 'See your current plan and renewal status, and manage your HamFirst subscription.',
  },
  // —— 日志工作台 ——
  '/logbook/': {
    title: 'Online Ham Radio Logbook | HamFirst',
    description:
      'Log contacts, track bands and modes, and watch your log grow — a clean workbench for every contact from your first QSO onward.',
    crumbs: [HOME, CR_LOG],
  },
  '/logbook/new-entry/': {
    title: 'Log a Ham Radio Contact | HamFirst',
    description:
      'Enter a QSO in seconds — callsign, band, mode, signal report and notes, with instant validation and ADIF-ready fields.',
    crumbs: [HOME, CR_LOG, { name: 'New Entry', path: '/logbook/new-entry/' }],
  },
  '/logbook/adif/': {
    title: 'ADIF Import & Export | HamFirst',
    description:
      'Bring your log from any program and take it anywhere — standard ADIF import and export keeps your ham radio logbook portable.',
    crumbs: [HOME, CR_LOG, { name: 'ADIF', path: '/logbook/adif/' }],
  },
  '/logbook/sync/': {
    title: 'Logbook Sync Services | HamFirst',
    description:
      'One status board for syncing your log with partner services — connect accounts and see the state of every sync job.',
    crumbs: [HOME, CR_LOG, { name: 'Sync', path: '/logbook/sync/' }],
  },
  '/logbook/stats/': {
    title: 'Logbook Stats & Trends | HamFirst',
    description:
      'Where your log has been — contacts by band, mode and month, plus the numbers behind your operating habits.',
    crumbs: [HOME, CR_LOG, { name: 'Stats', path: '/logbook/stats/' }],
  },
  '/logbook/awards/': {
    title: 'Ham Radio Awards Progress | HamFirst',
    description:
      'Track progress toward WAS, DXCC and other classic ham radio awards, straight from the contacts already in your log.',
    crumbs: [HOME, CR_LOG, { name: 'Awards', path: '/logbook/awards/' }],
  },
  '/logbook/first-30-days/': {
    title: 'Your First 30 Days on the Air | HamFirst',
    description:
      'A guided first month for new hams — what to do each week after the license arrives, from first contact to first award check.',
    crumbs: [HOME, CR_LOG, { name: 'First 30 Days', path: '/logbook/first-30-days/' }],
  },
  // —— 考试模拟器（动态路由：页面按 level 传 overrides）——
  '/practice-exam/:level/': {
    title: 'Practice Exam | HamFirst',
    description:
      'Take a full ham radio practice exam built from the current NCVEC question pool — timed, instantly scored, with review of every question.',
  },
  '/practice-exam/:level/review/': {
    title: 'Exam Review | HamFirst',
    description:
      'Review every question from your practice exam — what you missed, why, and the explanation behind the right answer.',
  },
  // —— 信任簇 ——
  '/legal/about/': {
    title: 'About | HamFirst',
    description: 'Who builds HamFirst, why it exists, and what ships next on the roadmap.',
    crumbs: [HOME, { name: 'About', path: '/legal/about/' }],
  },
  '/legal/contact/': {
    title: 'Contact | HamFirst',
    description:
      'One inbox, checked by a human — corrections, questions and launch notifications all go to support@hamfirst.com.',
  },
  '/legal/disclaimers/': {
    title: 'Disclaimers | HamFirst',
    description:
      'Exam-simulator and calculator limitations, external-link policy and the fine print that keeps HamFirst honest.',
  },
  '/legal/faq/': {
    title: 'Frequently Asked Questions | HamFirst',
    description:
      'Subscriptions, refunds, your data and the question pools — the questions hams actually ask, answered plainly.',
  },
  '/legal/privacy/': {
    title: 'Privacy Policy | HamFirst',
    description:
      'What HamFirst collects, what stays in your browser, and how your log and account data are handled.',
  },
  '/legal/terms/': {
    title: 'Terms of Service | HamFirst',
    description:
      'The ground rules for using HamFirst — accounts, subscriptions, refunds and acceptable use in plain language.',
  },
  // —— /study/* 内容页（R12.4；H1/正文以 content/study frontmatter 为真源，
  //    此处 title/description 是 ≤60/≤160 的 SEO 收口版，超长者由 frontmatter 压缩而来）——
  '/study/ham-radio-hobby/': {
    title: "Ham Radio Hobby: A Beginner's Guide (2026) | HamFirst",
    description:
      "New to the ham radio hobby? Amateur radio is licensed two-way radio — chat locally, reach the world on HF, bounce signals off satellites. Here's how to start.",
    crumbs: [HOME, CR_STUDY, { name: 'Ham Radio Hobby', path: '/study/ham-radio-hobby/' }],
  },
  '/study/ham-radio-antenna-guide/': {
    title: 'Ham Radio Antenna Guide: Types, Bands & Fit | HamFirst',
    description:
      'Choosing your first ham radio antenna: which type, which band, and whether it fits your yard or apartment — free calculators for all six classic designs.',
    crumbs: [HOME, CR_STUDY, { name: 'Ham Radio Antenna', path: '/study/ham-radio-antenna-guide/' }],
  },
  '/study/what-is-a-ham-radio/': {
    title: "What Is a Ham Radio? The Beginner's Answer | HamFirst",
    description:
      'What a ham radio actually is, what licensed operators do with it, and whether the license is worth it — the plain-English answer to what is a ham radio.',
    crumbs: [HOME, CR_STUDY, { name: 'What Is a Ham Radio?', path: '/study/what-is-a-ham-radio/' }],
  },
  '/study/how-to-get-a-ham-radio-license/': {
    title: 'How to Get a Ham Radio License: 3 Steps + Free Practice (2026)',
    description:
      'Get your ham radio license in three steps: pick your exam level, study the question pool, pass the FCC exam. Free technician, general and extra practice tests.',
    crumbs: [HOME, CR_STUDY],
  },
  '/study/ham-radio-license-test/': {
    title: 'Ham Radio License Test: How to Pass (2026) | HamFirst',
    description:
      'How the ham radio license test works: 35 questions, 26 to pass, from a public pool. Three license levels and fees compared, plus the study method that passes.',
    crumbs: [HOME, CR_STUDY, { name: 'License Test', path: '/study/ham-radio-license-test/' }],
  },
  '/study/ham-radio-testing-near-me/': {
    title: 'Ham Radio Testing Near Me: Where to Get the Test | HamFirst',
    description:
      'Find a ham radio test near you: ARRL VEC exam search by ZIP, club and hamfest sessions, online remote exams, plus the FRN/ID/fee pre-registration checklist.',
    crumbs: [HOME, CR_STUDY, { name: 'Testing Near You', path: '/study/ham-radio-testing-near-me/' }],
  },
  '/study/can-you-take-the-ham-radio-test-online/': {
    title: 'Can You Take the Ham Radio Test Online? (2026) | HamFirst',
    description:
      'Can you take the ham radio test online? Yes — remote-proctored VEC exams let you test from home. Setup checklist, ID rules, how to book, and free practice.',
    crumbs: [HOME, CR_STUDY, { name: 'Testing Online', path: '/study/can-you-take-the-ham-radio-test-online/' }],
  },
  '/study/ham-radio-license-cost/': {
    title: 'Ham Radio License Cost Breakdown (2026) | HamFirst',
    description:
      'The real cost of getting licensed in 2026: the $15 exam fee, the $35 FCC fee, books, prep courses ($0–80), and your first radio. Every line item, no surprises.',
    crumbs: [HOME, CR_STUDY, { name: 'License Cost', path: '/study/ham-radio-license-cost/' }],
  },
  '/study/ham-radio-exam-day/': {
    title: 'Ham Radio Exam Day: What to Expect | HamFirst',
    description:
      'Everything about your ham radio exam session: 35 questions, 26 to pass, what ID to bring, the $15 fee, same-day results, CSCE, and your call sign.',
    crumbs: [HOME, CR_STUDY, { name: 'Exam Day', path: '/study/ham-radio-exam-day/' }],
  },
  '/study/technician-vs-general-license/': {
    title: 'Technician vs. General License: Which to Get | HamFirst',
    description:
      'Technician and General compared honestly: frequency privileges, exam difficulty, study time, and the HF operating General unlocks.',
    crumbs: [
      HOME,
      CR_STUDY,
      { name: 'Technician vs. General', path: '/study/technician-vs-general-license/' },
    ],
  },
  '/study/iss-sstv/': {
    title: 'How to Receive ISS SSTV Images from Space | HamFirst',
    description:
      'Receive picture transmissions from the ISS with a $30 handheld and a free app: frequency, gear, pass timing, decoding, and the ARISS certificate.',
    crumbs: [HOME, CR_STUDY, { name: 'ISS SSTV', path: '/study/iss-sstv/' }],
  },
  '/study/technician/t0-electrical-safety/': {
    title: 'Ham Radio T0 Electrical Safety Study Guide | HamFirst',
    description:
      'T0 safety study guide: station grounding, fuses, tower and power line safety, battery hazards, and RF exposure limits, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T0 Electrical Safety', path: '/study/technician/t0-electrical-safety/' }],
  },
  '/study/technician/t1-rules/': {
    title: 'Ham Radio T1 FCC Rules Study Guide | HamFirst',
    description:
      'T1 FCC rules study guide: licensing, call signs, control operators, station ID, and prohibited transmissions, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T1 FCC Rules', path: '/study/technician/t1-rules/' }],
  },
  '/study/technician/t2-operating/': {
    title: 'Ham Radio T2 Operating Procedures Study Guide | HamFirst',
    description:
      'T2 operating procedures study guide: repeaters, offsets, CTCSS, Q signals, nets, and emergency rules, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T2 Operating Procedures', path: '/study/technician/t2-operating/' }],
  },
  '/study/technician/t3-propagation/': {
    title: 'Ham Radio T3 Radio Wave Propagation Study Guide | HamFirst',
    description:
      'T3 propagation study guide: multipath, polarization, wavelength vs frequency, sporadic E, ducting, and the radio horizon, with real exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T3 Radio Wave Propagation', path: '/study/technician/t3-propagation/' }],
  },
  '/study/technician/t4-practices/': {
    title: 'Ham Radio T4 Amateur Radio Practices Study Guide | HamFirst',
    description:
      'T4 study guide: station setup, DC power wiring, digital mode connections, transceiver controls, and DMR basics, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T4 Amateur Practices', path: '/study/technician/t4-practices/' }],
  },
  '/study/technician/t5-electrical/': {
    title: 'Ham Radio T5 Electrical Principles Study Guide | HamFirst',
    description:
      "T5 electrical principles study guide: units, metric conversions, decibels, Ohm's Law, power, and series vs parallel circuits, with real exam questions.",
    crumbs: [HOME, CR_STUDY, { name: 'T5 Electrical Principles', path: '/study/technician/t5-electrical/' }],
  },
  '/study/technician/t6-components/': {
    title: 'Ham Radio T6 Electronic Components Study Guide | HamFirst',
    description:
      'T6 components study guide: resistors, capacitors, diodes, transistors, schematics, transformers, and resonant circuits, with real exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T6 Electronic Components', path: '/study/technician/t6-components/' }],
  },
  '/study/technician/t7-safety/': {
    title: 'Ham Radio T7 Practical Circuits Study Guide | HamFirst',
    description:
      'T7 practical circuits study guide: receivers, mixers, SWR, dummy loads, test instruments, soldering, and RFI fixes, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T7 Practical Circuits', path: '/study/technician/t7-safety/' }],
  },
  '/study/technician/t8-signals/': {
    title: 'Ham Radio T8 Signals and Emissions Study Guide | HamFirst',
    description:
      'T8 signals study guide: SSB vs FM bandwidth, satellites and Doppler, contesting, and digital modes like FT8 and APRS, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T8 Signals and Emissions', path: '/study/technician/t8-signals/' }],
  },
  '/study/technician/t9-antennas/': {
    title: 'Ham Radio T9 Antennas and Feed Lines Study Guide | HamFirst',
    description:
      'T9 antennas and feed lines study guide: dipole patterns, gain, coax impedance, SWR, tuners, and connectors, with real 2026-2030 exam questions.',
    crumbs: [HOME, CR_STUDY, { name: 'T9 Antennas and Feed Lines', path: '/study/technician/t9-antennas/' }],
  },
  // —— HTML 目录页（R17.2；可索引的站内目录，权重低，入口仅页脚）——
  '/sitemap/': {
    title: 'Site Map — Every HamFirst Page | HamFirst',
    description:
      'Every public HamFirst page in one place: practice exams by license level, antenna calculators, frequency charts, study guides, Morse code tools and legal pages.',
  },
  // —— 404 ——
  '*': {
    title: 'Page Not Found | HamFirst',
    description: "That page isn't built yet — or the address slipped a digit. Head back to the homepage.",
  },
}

/** 站点 origin —— canonical/og:url/og:image 的域名唯一出口（按环境） */
export function siteOrigin(): string {
  const envOrigin = import.meta.env.VITE_SITE_ORIGIN as string | undefined
  if (envOrigin && envOrigin.length > 0) return envOrigin.replace(/\/+$/, '')
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.workers.dev')) {
    return window.location.origin
  }
  return 'https://hamfirst.com'
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function removeHead(selector: string): void {
  document.head.querySelectorAll(selector).forEach((n) => n.remove())
}

/**
 * 路由级 robots meta（仅本模块带 data-seo 标记的实例）：
 * content=null → 移除（正常页不输出 robots，沿用 robots.txt）；否则写入。
 */
function upsertSeoRobots(content: string | null): void {
  const sel = 'meta[name="robots"][data-seo]'
  removeHead(sel)
  if (content === null) return
  const el = document.createElement('meta')
  el.setAttribute('name', 'robots')
  el.setAttribute('data-seo', '')
  el.setAttribute('content', content)
  document.head.appendChild(el)
}

function upsertBreadcrumbLd(meta: SeoMeta, canonical: string): void {
  document.head.querySelectorAll('script[type="application/ld+json"][data-seo="breadcrumb"]').forEach((n) => n.remove())
  if (!meta.crumbs || meta.crumbs.length === 0) return
  const script = document.createElement('script')
  script.setAttribute('type', 'application/ld+json')
  script.setAttribute('data-seo', 'breadcrumb')
  script.textContent = JSON.stringify(breadcrumbJsonLd(meta.crumbs, canonical))
  document.head.appendChild(script)
}

/**
 * 路由 → head 数据（纯函数，无 DOM 依赖）：SEO_ROUTES 取文案，overrides 覆盖动态路由的实际值。
 * useSEO（运行时）与 scripts/prerender.mjs（构建期）共用，确保两态 head 一致。
 */
export function resolveSeo(routeKey: string, overrides?: SeoOverrides): ResolvedSeo {
  const base = SEO_ROUTES[routeKey] ?? SEO_ROUTES['*']
  const meta: SeoMeta = {
    title: overrides?.title ?? base.title,
    description: overrides?.description ?? base.description,
    crumbs: 'crumbs' in (overrides ?? {}) ? overrides?.crumbs : base.crumbs,
  }
  const path = overrides?.path ?? routeKey
  const canonical = /^https?:\/\//.test(path) ? path : siteOrigin() + path
  return {
    title: meta.title,
    description: meta.description,
    canonical,
    crumbs: meta.crumbs ?? [],
    ogImage: siteOrigin() + OG_IMAGE_PATH,
  }
}

function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * head 标签串（纯函数）：title / description / canonical / og 六件套 / twitter card / 面包屑 ld+json。
 * 与 useSEO 写入 DOM 的集合逐项对应；供构建期预渲染注入每路由 HTML 的 <head>。
 */
export function renderHeadTags(seo: ResolvedSeo): string {
  const attr = (s: string) => escapeHtmlAttr(s)
  const ld = JSON.stringify(breadcrumbJsonLd(seo.crumbs, seo.canonical)).replace(/</g, '\\u003c')
  return [
    `<title>${attr(seo.title)}</title>`,
    `<meta name="description" content="${attr(seo.description)}" />`,
    `<link rel="canonical" href="${attr(seo.canonical)}" />`,
    `<meta property="og:title" content="${attr(seo.title)}" />`,
    `<meta property="og:description" content="${attr(seo.description)}" />`,
    `<meta property="og:url" content="${attr(seo.canonical)}" />`,
    `<meta property="og:image" content="${attr(seo.ogImage)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${attr(SITE_NAME)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    seo.crumbs.length > 0
      ? `<script type="application/ld+json" data-seo="breadcrumb">${ld}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ')
}

/**
 * 路由级 SEO 挂载：title / meta description / canonical / og 四件 + 面包屑 ld+json。
 * 动态路由（/practice-exam/:level/ 等）传 overrides 覆盖文案与实际 path。
 */
export function useSEO(routeKey: string, overrides?: SeoOverrides): void {
  useEffect(() => {
    const seo = resolveSeo(routeKey, overrides)
    /* R17.2：404 页（通配 '*' 且无实际 path 覆盖）不输出 canonical / og:url ——
       否则 '*' 拼进 URL 会被编码成 https://hamfirst.com%2A/（畸形 canonical，
       爬虫会把任意死 URL 归并到它）；搜索引擎本就忽略 404 页 canonical。
       SPA 内由正常页跳到 404 时须把上一页残留的 canonical/og:url 一并摘除。
       同时打 noindex：真 404 状态码（R17.1）落地前服务端仍是 200 软 404，
       noindex 是软 404 的正确处置；真 404 落地后无害（页本身不再被索引）。
       预渲染（R17.3）不走 '*'：entry.tsx 对未命中路由直接抛错，不会落 404 产物。 */
    const isNotFound = routeKey === '*' && !overrides?.path
    document.title = seo.title
    upsertMeta('name', 'description', seo.description)
    if (isNotFound) {
      removeHead('link[rel="canonical"]')
      removeHead('meta[property="og:url"]')
      upsertSeoRobots('noindex')
    } else {
      upsertCanonical(seo.canonical)
      upsertMeta('property', 'og:url', seo.canonical)
      upsertSeoRobots(null)
    }
    upsertMeta('property', 'og:title', seo.title)
    upsertMeta('property', 'og:description', seo.description)
    upsertMeta('property', 'og:image', seo.ogImage)
    upsertMeta('property', 'og:type', 'website')
    upsertMeta('property', 'og:site_name', SITE_NAME)
    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertBreadcrumbLd({ title: seo.title, description: seo.description, crumbs: seo.crumbs }, seo.canonical)
  }, [routeKey, overrides?.title, overrides?.description, overrides?.path, JSON.stringify(overrides?.crumbs)])
}

/** FAQPage 结构化数据：问题对直接取页面 FAQ 单源数据（前 8 条），不手抄文案 */
export function faqJsonLd(groups: { items: { q: string; a: string }[] }[]): object {
  const items = groups.flatMap((g) => g.items).slice(0, 8)
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  }
}

/** BreadcrumbList 结构化数据（首页/hub/详情三层） */
export function breadcrumbJsonLd(crumbs: Crumb[], canonical?: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => {
      const item = i === crumbs.length - 1 && canonical ? canonical : siteOrigin() + c.path
      return { '@type': 'ListItem', position: i + 1, name: c.name, item }
    }),
  }
}
