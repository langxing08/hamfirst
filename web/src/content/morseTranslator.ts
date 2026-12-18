/**
 * /morse-code/translator/ 指南页文案单源（strat-2026-12-18-08f80400 重排）
 * ---------------------------------------------------------------
 * 目标关键词：morse code translator（月搜约 90000）。
 * 页面定位：翻译页专属内容——小标题固定 8 条、严格按增长单给定顺序排列，
 * 已去重与练习页（trainer）/字母表页（alphabet）重复的小节标题；
 * 首段先给答案；FAQ 与内链锚文本自然补足完整短语 "morse code translator" 覆盖；
 * trainer 内链锚文本统一为 "morse code trainer"；alphabet/chart/learn 相关内链
 * 用不与小标题重复的自然措辞。页面不出现价格/付费墙/升级话术
 * （价格只由站点 plan contract 渲染）。
 * 内链路径与站内现有路由对齐：/morse-code/trainer/、/morse-code/alphabet/、
 * /morse-code/chart/、/morse-code/abbreviations/、
 * /study/how-to-get-a-ham-radio-license/、/practice-exam/technician/ 等。
 * 纪律：本文件只交付文案与结构（含内链路径），不渲染；页面交互件
 * （对照表/短语表/听音练习）由 TranslatorPage 自持。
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
  /** 小节标题（8 条按给定顺序，勿重排/增删） */
  heading: string
  /** 小节正文段落 */
  paragraphs: string[]
  /** 可选条目列表（字符表注解等） */
  bullets?: string[]
  /** 可选末尾内链 */
  link?: { to: string; label: string }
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

  /** H1 下唯一一条短提示（工具页允许 H1 后一条短提示） */
  subheading:
    'Text ⇄ Morse instant conversion — play your translation at 12 WPM, click any letter to hear its pattern, then copy the code or share it as a link. Free, no account.',

  /** 首段答案（渲染在工具下方）：先答这个工具是什么、能做什么 */
  quickAnswer:
    'A morse code translator converts text to Morse code and Morse code back to text in both directions as you type. This one plays your message at 12 WPM — with Farnsworth spacing if you want extra time between letters — lets you click any character in the chart to hear its dot-and-dash pattern on its own, and copies the result or shares it as a link in one tap. Free, no account.',

  /** 小节（严格 8 条、按给定顺序排列） */
  sections: [
    {
      id: 'translator-overview',
      heading: 'Morse code translator: from text to dots and dashes',
      paragraphs: [
        'A morse code translator turns plain English into Morse code — every letter and digit becomes its own dot-and-dash pattern — and turns dots and dashes back into readable English. This page does both directions at once: the TEXT TO MORSE tab encodes what you type, and the MORSE TO TEXT tab decodes any code you paste, marking anything it cannot recognize so typos are easy to spot.',
        'Everything runs free in the browser, no account: the conversion is instant, playback is one button, and the result is one Copy or Share link away. Below the converter: which characters the tool recognizes, how dot-and-dash timing works (with HELLO as the worked example), how to read Morse back into English, and the questions people ask most.',
      ],
    },
    {
      id: 'translator-characters',
      heading: 'What the translator converts — letters, digits, punctuation',
      paragraphs: [
        'The translator accepts the 26 letters, the digits 0–9 and the punctuation marks period, comma, question mark, slash and equals (=, the BT break when sent alone). Anything else in your text is skipped, so a stray symbol never breaks the conversion — and every pattern in the chart is exactly what the morse code translator uses under the hood. Click any character to hear it on its own.',
      ],
      bullets: [
        'Letters: A through Z, one pattern each. The most common English letters (E, T, A) have the shortest patterns — that is why they come first in the chart.',
        'Digits 0–9: all five marks long. 1 through 5 walk from one dot to five dots mixed with dashes; 6 through 0 mirror them.',
        'Punctuation and special sends: period (·-·-·-), comma (--··--), question mark (··--··), slash (-··-) and equals (-...-, the BT break when sent alone). SOS and SK are ordinary letters to the translator — what makes them distinctive on the air is that operators send each as one unbroken symbol.',
      ],
      link: {
        to: '/morse-code/chart/',
        label: 'Every pattern the morse code translator uses, on the printable chart',
      },
    },
    {
      id: 'translator-rhythm',
      heading: 'The rhythm of a message: dots, dashes and gaps',
      paragraphs: [
        'Morse timing is all ratios of one unit — the length of a dot. A dash is 3 units, the gap between the dots and dashes inside one letter is 1 unit, the gap between letters is 3 units, and the gap between words is 7 units — which written Morse shows as a slash (/).',
        'Take HELLO: the translator renders it as .... . .-.. .-.. ---. H is four dots, E is a single dot — the shortest letter in the alphabet — L is dit-dah-dit-dit, twice over, and O is three dashes. Press Play with Farnsworth spacing on: every letter keeps its full-speed rhythm while the gaps between letters stretch, and that stretched gap is what your ear eventually uses to hear where one letter ends and the next begins.',
      ],
    },
    {
      id: 'translator-playback',
      heading: 'Play it back: 12 WPM, Farnsworth spacing and per-letter audio',
      paragraphs: [
        'Press Play under the converter to hear your translation out loud. The speed slider sits at 12 WPM — the standard comfortable pace — and the Farnsworth switch stretches the gaps between letters while every character keeps its full-speed rhythm. Per-letter audio is one click away: press ▶ on any character in the chart to hear just that pattern.',
        'Real on-air traffic is full of shorthand. High-frequency phrases like CQ, 73, QTH and RST 599 go out as tight, run-together strings — the letter gaps shrink — because both sides already know what is coming, and every saved unit is time off the contact. Translate any of them above, then press ▶ in the table to hear it at your current speed.',
      ],
      link: { to: '/morse-code/abbreviations/', label: 'The full shorthand — abbreviations and Q-codes' },
    },
    {
      id: 'translator-reading-back',
      heading: 'Reading Morse back into English: slashes, spacing and word breaks',
      paragraphs: [
        'Reading Morse back into English runs the same converter in reverse: paste dots and dashes into the MORSE TO TEXT tab, separating letters with a single space and words with a slash (/) — the slash is how written Morse marks the seven-unit word break. The English appears instantly, and any pattern the translator does not recognize shows as # so a typo is easy to spot.',
        'No code to paste? Tap the built-in screen key in that tab: a short tap sends a dot, a long hold sends a dash, and each group you key is appended to the input and translated as you go.',
      ],
    },
    {
      id: 'translator-faq',
      heading: 'Morse code translator FAQ',
      paragraphs: [],
    },
    {
      id: 'translator-first-contact',
      heading: 'From first translation to first contact',
      paragraphs: [
        'Translating Morse is step one of the fun — the licensed part is a written multiple-choice exam, not a Morse test. There has been no Morse requirement on US amateur exams since 2007: you pick your level, study the published question pool, and pass — and the CW you can already send and hear is what makes the bands fun afterwards.',
        'Start with free practice questions drawn from the official Technician pool — unlimited tries, no account, no timer pressure: just see how close you already are.',
      ],
    },
    {
      id: 'translator-trainer',
      heading: 'Try the morse code trainer next',
      paragraphs: [
        'The morse code translator shows you the code and plays it; the morse code trainer teaches your ear to copy it without looking. Try the drill below — one hidden phrase plays and your only job is to say what you heard — then keep going in the trainer with Koch-method pacing, from single letters to QSO phrases.',
      ],
      link: { to: '/morse-code/trainer/', label: 'Open the morse code trainer' },
    },
  ],

  /** FAQ：问答对同源供可见 FAQ 与 FAQPage JSON-LD；问答自然覆盖 "morse code translator" */
  faqs: [
    {
      q: 'What is a morse code translator?',
      a: 'A morse code translator converts plain text into Morse code — each letter and digit becomes its dot-and-dash pattern — and turns Morse code back into readable text. This page is that translator: type English in the TEXT TO MORSE tab to see and hear it, or paste dots and dashes in the MORSE TO TEXT tab to read the message.',
    },
    {
      q: 'How do I convert English text to Morse code?',
      a: 'Type or paste your message in the TEXT TO MORSE tab and the morse code translator converts every letter, digit and basic punctuation mark instantly as you type, with word breaks shown as a slash. Press Play to hear it at your chosen speed, or Copy to grab the code.',
      to: '/morse-code/chart/',
      toLabel: 'See every pattern on the printable chart',
    },
    {
      q: 'How do I translate Morse code back to English?',
      a: 'Switch to the MORSE TO TEXT tab and paste the dots and dashes — separate letters with a space and words with a slash (/). The translator turns them back into English instantly, and the built-in screen key lets you tap new code in by hand: a short tap sends a dot, a long hold sends a dash.',
    },
    {
      q: 'Which characters does the morse code translator recognize?',
      a: 'The 26 letters, the digits 0–9 and the punctuation marks . , ? / =. Anything else is skipped, so a stray symbol never breaks the translation. SOS and SK are ordinary letters here — what makes them special on the air is that operators send each as one unbroken symbol; type SOS and press Play to hear the ... ... ... run with no gap between letters.',
    },
    {
      q: 'Is this morse code translator free?',
      a: 'Yes — this morse code translator is free: both translation directions, audio playback from 5 to 25 WPM, the click-to-hear character table, copying and the share link all work with no account needed.',
    },
    {
      q: 'How do I copy or share a translation?',
      a: 'Use the Copy button under the converter to grab the Morse (or the English, in MORSE TO TEXT mode), or Share link on the TEXT TO MORSE tab to copy a URL that reopens this page with your text already translated.',
    },
    {
      q: 'Where do I learn the alphabet itself?',
      a: 'That is what the alphabet page is for: every letter and digit with its pattern, the confusable pairs and the digit rhythms laid out for learning. This page is for translating a message, not studying the characters.',
      to: '/morse-code/alphabet/',
      toLabel: 'Browse the alphabet, one character at a time',
    },
  ],

  /** 相关页内链（页脚区；trainer 锚文本=morse code trainer，其余自然措辞、不与小标题重复） */
  relatedLinks: [
    { to: '/morse-code/trainer/', label: 'Morse code trainer', note: 'Hear a character, pick what you heard.' },
    { to: '/morse-code/learn/', label: 'How to Learn Morse Code', note: 'The method that works, step by step.' },
    { to: '/morse-code/alphabet/', label: 'Morse Code Alphabet', note: 'Learn each character on its own page.' },
    { to: '/ham-radio/band-plan/', label: 'US Ham Radio Band Plan', note: 'Where CW lives on the bands.' },
    { to: '/morse-code/chart/', label: 'Morse Code Chart', note: 'Every pattern on a printable page.' },
    {
      to: '/practice-exam/technician/',
      label: 'Technician Practice Exam',
      note: 'Free practice questions from the official pool.',
    },
  ],
} as const

export type MorseTranslatorContent = typeof MORSE_TRANSLATOR
