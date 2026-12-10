/**
 * /morse-code/translator/ 指南页文案单源（strat-2026-12-10-08d88944）
 * ---------------------------------------------------------------
 * 目标关键词：morse code translator（月搜约 90000，KD 60）。
 * 本文件只交付文案与结构（含内链路径），不渲染；由 frontend 任务消费。
 * 内链路径与站内现有路由对齐：/morse-code/trainer/、/study/how-to-get-a-ham-radio-license/、
 * /ham-radio/band-plan/、/practice-exam/technician/ 等。
 * 纪律：FAQ 问答对同源供可见 FAQ 与 FAQPage JSON-LD，不抄两份文案。
 */

export interface MorseTranslatorFaq {
  /** 问题（含目标关键词变体，一句话） */
  q: string
  /** 答案（完整段落，句号结尾） */
  a: string
  /** 答案末尾的相关词内链目标（站内路径） */
  to?: string
  /** 内链锚文本 */
  toLabel?: string
}

export interface MorseTranslatorSection {
  /** 小节锚点 id（页面内跳转用） */
  id: string
  /** 小节标题 */
  heading: string
  /** 小节正文段落 */
  paragraphs: string[]
  /** 可选条目列表（对照表注解、步骤等） */
  bullets?: string[]
  /** 可选末尾内链 */
  link?: { to: string; label: string }
}

export interface MorseTranslatorCta {
  /** 转化区块小标题 */
  heading: string
  /** 引导段落：免费练习题 → 注册/付费完整题库 */
  body: string
  /** 免费档说明 */
  freeTier: string
  /** 付费档说明（完整模拟考试与错题解析在题库付费墙后） */
  paidTier: string
  /** 免费按钮文案与目标（免费练习题） */
  freeAction: { label: string; to: string }
  /** 付费按钮文案与目标（注册/题库定价页） */
  paidAction: { label: string; to: string }
}

export const MORSE_TRANSLATOR = {
  /** 站内路由（带尾斜杠，与 /morse-code/translator/ 预渲染路径一致） */
  slug: '/morse-code/translator/',

  /** SEO 标题（含目标关键词 morse code translator） */
  metaTitle: 'Morse Code Translator — Text ⇄ Morse, Free & Instant | HamFirst',

  /** SEO 描述（含目标关键词 morse code translator） */
  metaDescription:
    'Free morse code translator: convert English to Morse code and Morse code to English instantly, with a full letter-number chart, common phrases, listening drills and a ham radio practice-exam path.',

  /** 页面 H1（含目标关键词） */
  h1: 'Morse Code Translator',

  /** H1 下副标题 */
  subheading:
    'Type English and read it as Morse — or paste dots and dashes and read the message back. Both directions convert as you type, free, no account needed.',

  /** 页首 Quick Answer 段（含目标关键词） */
  quickAnswer:
    'A morse code translator turns plain English into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse back into readable text. This page works both ways: type text to see and hear it in Morse, or paste dots and dashes to read the message as English. Below the converter you will find the full letter and number chart, common ham radio phrases, a listening-practice section, and answers to the questions people ask most.',

  /** 双向转换器使用说明 */
  usage: {
    heading: 'How to use this Morse code translator',
    textToMorse: {
      heading: 'English to Morse code',
      steps: [
        'Choose the TEXT TO MORSE tab.',
        'Type or paste your message — every letter, digit and basic punctuation mark converts instantly as you type.',
        'Word breaks are shown as a slash (/), so the code is ready to send by hand or key.',
        'Press Play to hear the message at your chosen speed, or Copy to grab the code.',
      ],
    },
    morseToText: {
      heading: 'Morse code to English',
      steps: [
        'Choose the MORSE TO TEXT tab.',
        'Paste the dots and dashes — separate letters with a single space and words with a slash (/).',
        'The English text appears instantly; unknown patterns show as # so you can spot typos.',
        'No dots and dashes to paste? Tap the built-in screen key: a short tap sends a dot, a long hold sends a dash.',
      ],
    },
  },

  /** 对照表小节（表体由 frontend 取 morse-ref / chart 数据渲染，此处交付注解文案） */
  chart: {
    heading: 'Morse code alphabet and number chart',
    intro:
      'Every character below the converter follows the international standard: dots (·) are one unit long, dashes (–) are three units, and the space between letters is three units. Read each pattern left to right — the rhythm matters more than the marks.',
    lettersNote:
      'Letters: A through Z, one pattern each. The most common English letters (E, T, A) have the shortest patterns — that is why they come first in the chart.',
    numbersNote:
      'Digits 0–9: all five marks long. 1 through 5 walk from one dot to five dots mixed with dashes; 6 through 0 mirror them.',
    punctuationNote:
      'Punctuation: period (·-·-·-), comma (--··--), question mark (··--··) and slash (-··-) cover almost every message you will send or read.',
    link: { to: '/morse-code/chart/', label: 'See the full printable Morse code chart' },
  },

  /** 常用短语小节 */
  phrases: {
    heading: 'Common Morse code phrases on the air',
    intro:
      'Ham operators compress whole sentences into short abbreviations so contacts stay fast. Try translating these in the converter — you will hear them constantly on the air.',
    items: [
      { phrase: 'CQ', meaning: 'Calling any station — the standard opening call.' },
      { phrase: 'DE', meaning: 'This is … — used before your callsign.' },
      { phrase: 'QTH', meaning: 'My location is … — add ? to ask for theirs.' },
      { phrase: 'RST 599', meaning: 'A perfect signal report: readability, strength, tone.' },
      { phrase: 'TNX 73', meaning: 'Thanks and best regards — how contacts close.' },
      { phrase: 'SK', meaning: 'End of contact — the very last thing you send.' },
    ],
    note:
      'A Q signal with a question mark asks the question; without it, it answers. QTH? asks where you are — QTH answers.',
    link: { to: '/morse-code/trainer/', label: 'Drill these by ear in the Morse code trainer' },
  },

  /** 听音练习小节 */
  listening: {
    heading: 'Learn to hear Morse code, not just read it',
    paragraphs: [
      'Translating on paper is a great start, but real Morse is a sound skill. Play your translation with the button above the chart, set the speed, and listen until the rhythm of each letter feels like one sound instead of a row of dots and dashes.',
      'Start around 12 WPM with Farnsworth spacing on: each letter plays at full speed with a longer pause between letters, so you learn the real sound first. Fifteen to twenty minutes a day of listening drills gets most people through the alphabet in four to eight weeks.',
    ],
    link: { to: '/morse-code/trainer/', label: 'Open the Morse code trainer for guided listening drills' },
  },

  /** FAQ（6-8 条，问答对同源供可见 FAQ 与 FAQPage JSON-LD） */
  faqs: [
    {
      q: 'What is a Morse code translator?',
      a: 'A Morse code translator converts plain text into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse code back into readable text. This page does both directions at once: type English to see and hear it as Morse, or paste dots and dashes to read the message back as English.',
      to: '/morse-code/alphabet/',
      toLabel: 'Browse every letter and its pattern',
    },
    {
      q: 'How do I convert English text to Morse code?',
      a: 'Type or paste your message in the TEXT TO MORSE tab. Every letter, digit and basic punctuation mark converts instantly as you type, with word breaks shown as a slash. Press Play to hear it at your chosen speed, or Copy to grab the code.',
      to: '/morse-code/chart/',
      toLabel: 'See the full pattern chart',
    },
    {
      q: 'How do I translate Morse code back to English?',
      a: 'Switch to the MORSE TO TEXT tab and paste the dots and dashes — separate letters with a space and words with a slash (/). The English text appears instantly, and the built-in screen key lets you tap new code in by hand: short tap for a dot, long hold for a dash.',
    },
    {
      q: 'How do I read Morse code if I only see dots and dashes?',
      a: 'Paste the pattern into this translator to read it instantly. To read it yourself, learn the rhythm of each character as one sound rather than counting marks — the shortest patterns belong to the most common letters (E is a single dot, T a single dash) — then practice hearing them with the trainer until recognition becomes automatic.',
      to: '/morse-code/trainer/',
      toLabel: 'Practice by ear in the Morse code trainer',
    },
    {
      q: 'Is this morse code translator free?',
      a: 'Yes — the converter, the full letter and number chart, the phrase list, audio playback and copying all work free with no account. Paid content lives in the ham radio question bank: full-length simulated exams and the wrong-answer explanations behind them are for registered members on a paid plan. Everything on this page stays free either way.',
    },
    {
      q: 'Why would a Morse code translator page lead me to a ham radio exam?',
      a: 'Because Morse still matters on the ham bands: CW segments are reserved across the US band plan, and operating them well starts with the Technician license. If you enjoy translating here, the fastest next step is a free practice exam — you will know within twenty questions whether the real test is within reach.',
      to: '/ham-radio/band-plan/',
      toLabel: 'See where CW lives on the US band plan',
    },
    {
      q: 'How do I go from free practice questions to the full question bank?',
      a: 'Start with the free Technician practice questions — no account needed, unlimited tries. When you want full-length timed simulations, tracking across every subelement, and explanations for the questions you miss, create a free account and pick a plan; the complete question bank and wrong-answer review sit behind that paid tier. Study guides for the Technician and General exams stay free either way.',
      to: '/practice-exam/technician/',
      toLabel: 'Try the free Technician practice exam',
    },
    {
      q: 'Do I need a ham radio license to use Morse code?',
      a: 'You can translate, learn and practice Morse code freely without any license. To transmit Morse on the amateur bands you need at least a Technician license — no Morse test is required anymore, just a 35-question multiple-choice exam. Our getting-licensed guide walks the whole path, and free practice exams get you ready.',
      to: '/study/how-to-get-a-ham-radio-license/',
      toLabel: 'Read the getting-licensed guide',
    },
  ],

  /** 转化区块（页面底部：免费练习题 → 注册/付费完整题库） */
  cta: {
    heading: 'From translator to license: take a free practice exam',
    body:
      'Translating Morse is step one of the fun — the licensed part is a multiple-choice exam, not a Morse test. Start with free practice questions drawn from the official Technician question pool. No account, no timer pressure: just see how close you already are.',
    freeTier: 'FREE: practice questions for Technician, General and Extra — unlimited tries, no account needed.',
    paidTier:
      'MEMBER: full-length simulated exams for all three license classes, plus wrong-answer explanations that show why each right answer is right — available in the paid question bank after you register.',
    freeAction: { label: 'Start the free Technician practice exam', to: '/practice-exam/technician/' },
    paidAction: { label: 'See plans and pricing', to: '/pricing/' },
  },

  /** 相关旧页内链（KEEP GOING 页脚区，新页内链回相关页） */
  relatedLinks: [
    { to: '/morse-code/trainer/', label: 'Morse Code Trainer', note: 'Hear a character, pick what you heard.' },
    { to: '/ham-radio/band-plan/', label: 'US Ham Radio Band Plan', note: 'Where CW lives on the bands.' },
    { to: '/study/how-to-get-a-ham-radio-license/', label: 'How to Get a Ham Radio License', note: 'The complete getting-licensed path.' },
    { to: '/morse-code/chart/', label: 'Morse Code Chart', note: 'Every pattern on a printable page.' },
    { to: '/practice-exam/technician/', label: 'Technician Practice Exam', note: 'Free practice questions from the official pool.' },
  ],
} as const

export type MorseTranslatorContent = typeof MORSE_TRANSLATOR
