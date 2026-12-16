/**
 * /morse-code/translator/ 指南页文案单源（strat-2026-12-16-08f80400 重写）
 * ---------------------------------------------------------------
 * 目标关键词：morse code translator（月搜约 90000，KD 60）。
 * 页面定位：翻译页专属内容——不与字母页争小节标题，学习类问题让给
 * /morse-code/alphabet/；FAQ 只留翻译问题；页面不出现价格/付费墙/升级话术
 * （价格只由站点 plan contract 渲染）。
 * 本文件只交付文案与结构（含内链路径），不渲染；由 frontend 任务消费。
 * 内链路径与站内现有路由对齐：/morse-code/trainer/、/morse-code/alphabet/、
 * /study/how-to-get-a-ham-radio-license/、/ham-radio/band-plan/、
 * /practice-exam/technician/ 等。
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
  /** 引导段落：翻译器 → 免费练习题 */
  body: string
  /** 免费档说明 */
  freeTier: string
  /** 备用说明（本页纪律：不含任何付费/定价话术） */
  paidTier: string
  /** 免费按钮文案与目标（免费练习题） */
  freeAction: { label: string; to: string }
  /** 备用按钮文案与目标（本页纪律：指向站内考证指南，非定价页） */
  paidAction: { label: string; to: string }
}

export const MORSE_TRANSLATOR = {
  /** 站内路由（带尾斜杠，与 /morse-code/translator/ 预渲染路径一致） */
  slug: '/morse-code/translator/',

  /** SEO 标题（含目标关键词 morse code translator） */
  metaTitle: 'Morse Code Translator — Text ⇄ Morse, Free & Instant | HamFirst',

  /** SEO 描述（含目标关键词 morse code translator） */
  metaDescription:
    'Free morse code translator: convert English to Morse code and Morse code to English instantly, hear it at 12 WPM, click any character to hear its pattern, copy or share the result — then start a free ham radio practice exam.',

  /** 页面 H1（含目标关键词） */
  h1: 'Morse Code Translator',

  /** H1 下副标题：直通站内互译工具能力（即时转换 / 12 WPM 试听 / 点击发音表 / 复制与分享） */
  subheading:
    'Text ⇄ Morse instant conversion — play your translation at 12 WPM, click any letter to hear its pattern, then copy the code or share it as a link. Free, no account.',

  /** 页首 Quick Answer 段（含目标关键词与工具能力） */
  quickAnswer:
    'A morse code translator turns plain English into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse back into readable text. This page works both ways as you type: play the result at 12 WPM, click any character in the chart to hear its pattern on its own, and copy the code or share it as a link. Below the converter: how dot-and-dash timing works (with HELLO as the worked example), exactly which characters the translator recognizes, why common phrases like 73 and CQ are sent run together, a three-step path from reading Morse to hearing it, and answers to the questions people ask most.',

  /** 双向转换器使用说明（互译工具首屏保留：输入框、播放、复制） */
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

  /** 点划怎么计时：拿 HELLO 的翻译结果举例 */
  timing: {
    heading: 'How Morse code timing works',
    paragraphs: [
      'Morse timing is all ratios of one unit — the length of a dot. A dash is 3 units, the gap between the dots and dashes inside one letter is 1 unit, the gap between letters is 3 units, and the gap between words is 7 units — which written Morse shows as a slash (/).',
      'Take HELLO: the translator renders it as .... . .-.. .-.. ---. H is four dots, E is a single dot — the shortest letter in the alphabet — L is dit-dah-dit-dit, twice over, and O is three dashes. Press Play with Farnsworth spacing on: every letter keeps its full-speed rhythm while the gaps between letters stretch, and that stretched gap is what your ear eventually uses to hear where one letter ends and the next begins.',
    ],
  },

  /** 翻译器认哪些字符（表体由 frontend 取 morse-ref / chart 数据渲染，此处交付注解文案） */
  chart: {
    heading: 'What characters the translator recognizes',
    intro:
      'The translator accepts the 26 letters, the digits 0–9 and the punctuation marks period, comma, question mark, slash and equals. Anything else in your text is skipped, so a stray symbol never breaks the conversion — and every pattern below is exactly what the translator uses under the hood. Click any character to hear it on its own.',
    lettersNote:
      'Letters: A through Z, one pattern each. The most common English letters (E, T, A) have the shortest patterns — that is why they come first in the chart.',
    numbersNote:
      'Digits 0–9: all five marks long. 1 through 5 walk from one dot to five dots mixed with dashes; 6 through 0 mirror them.',
    punctuationNote:
      'Punctuation and special sends: period (·-·-·-), comma (--··--), question mark (··--··), slash (-··-) and equals (-...-, the BT break when sent alone). SOS and SK are ordinary letters to the translator — what makes them distinctive on the air is that operators send each as one unbroken symbol.',
    link: { to: '/morse-code/chart/', label: 'See the full printable Morse code chart' },
  },

  /** 常用语为什么连发：73、CQ、QTH、RST 599 */
  phrases: {
    heading: 'Common Morse code phrases — and why they are sent run together',
    intro:
      'Ham operators compress whole sentences into short abbreviations so contacts stay fast. High-frequency phrases like CQ, 73, QTH and RST 599 go out as tight, run-together strings — the letter gaps shrink — because both sides already know what is coming, and every saved unit is time off the contact. Try translating them here, then press Play.',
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

  /** 从看着读到闭眼听：三步 */
  listening: {
    heading: 'From reading to hearing Morse code: three steps',
    paragraphs: [
      'Step 1 — read and play: translate a phrase, press Play, and follow the dots and dashes with your eyes while you hear them.',
      'Step 2 — listen to your own text: same phrase, eyes off the output. Around 12 WPM with Farnsworth spacing keeps every letter at full speed while the gaps between letters do the teaching.',
      'Step 3 — hear and pick: one hidden phrase plays and your only job is to say what you heard. The CW Trainer runs this same drill character by character with Koch-method pacing.',
    ],
    link: { to: '/morse-code/trainer/', label: 'Open the Morse code trainer for guided listening drills' },
  },

  /** FAQ：只留翻译问题；学习问题让给 /morse-code/alphabet/（问答对同源供可见 FAQ 与 FAQPage JSON-LD） */
  faqs: [
    {
      q: 'What is a Morse code translator?',
      a: 'A Morse code translator converts plain text into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse code back into readable text. This page does both at once: type English in the TEXT TO MORSE tab to see and hear it, or paste dots and dashes in the MORSE TO TEXT tab to read the message.',
    },
    {
      q: 'How do I convert English text to Morse code?',
      a: 'Type or paste your message in the TEXT TO MORSE tab. Every letter, digit and basic punctuation mark converts instantly as you type, with word breaks shown as a slash. Press Play to hear it at your chosen speed, or Copy to grab the code.',
      to: '/morse-code/chart/',
      toLabel: 'See every pattern on the printable chart',
    },
    {
      q: 'How do I translate Morse code back to English?',
      a: 'Switch to the MORSE TO TEXT tab and paste the dots and dashes — separate letters with a space and words with a slash (/). The English text appears instantly, and the built-in screen key lets you tap new code in by hand: a short tap sends a dot, a long hold sends a dash.',
    },
    {
      q: 'Which characters does the translator recognize?',
      a: 'The 26 letters, the digits 0–9 and the punctuation marks . , ? / =. Anything else is skipped, so a stray symbol never breaks the translation. SOS and SK are ordinary letters here — what makes them special on the air is that operators send each as one unbroken symbol; type SOS and press Play to hear the ... ... ... run with no gap between letters.',
    },
    {
      q: 'Is this morse code translator free?',
      a: 'Yes — both translation directions, audio playback from 5 to 25 WPM, the click-to-hear character table, copying and the share link all work free, with no account needed.',
    },
    {
      q: 'How do I copy or share a translation?',
      a: 'Use the Copy button under the converter to grab the Morse (or the English, in MORSE TO TEXT mode), or Share link on the TEXT TO MORSE tab to copy a URL that reopens this page with your text already translated.',
    },
    {
      q: 'Where do I learn the alphabet itself?',
      a: 'That is what the alphabet page is for: every letter and digit with its pattern, the confusable pairs and the digit rhythms laid out for learning. This page is for translating a message, not studying the characters.',
      to: '/morse-code/alphabet/',
      toLabel: 'Open the Morse code alphabet page',
    },
  ],

  /** 转化区块（页面底部：翻译器 → 免费模拟题开始考证；无价格/付费墙/升级话术） */
  cta: {
    heading: 'From translator to license: take a free practice exam',
    body:
      'Translating Morse is step one of the fun — the licensed part is a written multiple-choice exam, not a Morse test. Start with free practice questions drawn from the official Technician question pool. No account, no timer pressure: just see how close you already are.',
    freeTier:
      'FREE: practice questions for Technician, General and Extra — unlimited tries, no account needed.',
    paidTier:
      'Every license class has a free practice exam: Technician, General and Extra — all three pools are open to practice without an account.',
    freeAction: { label: 'Start the free Technician practice exam', to: '/practice-exam/technician/' },
    paidAction: { label: 'Read the getting-licensed guide', to: '/study/how-to-get-a-ham-radio-license/' },
  },

  /** 相关旧页内链（KEEP GOING 页脚区，新页内链回相关页） */
  relatedLinks: [
    { to: '/morse-code/trainer/', label: 'Morse Code Trainer', note: 'Hear a character, pick what you heard.' },
    { to: '/morse-code/alphabet/', label: 'Morse Code Alphabet', note: 'Learn each character on its own page.' },
    { to: '/ham-radio/band-plan/', label: 'US Ham Radio Band Plan', note: 'Where CW lives on the bands.' },
    { to: '/study/how-to-get-a-ham-radio-license/', label: 'How to Get a Ham Radio License', note: 'The complete getting-licensed path.' },
    { to: '/morse-code/chart/', label: 'Morse Code Chart', note: 'Every pattern on a printable page.' },
    { to: '/practice-exam/technician/', label: 'Technician Practice Exam', note: 'Free practice questions from the official pool.' },
  ],
} as const

export type MorseTranslatorContent = typeof MORSE_TRANSLATOR
