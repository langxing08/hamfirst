/**
 * /morse-code/translator/ 工具页文案单源（增长 12-28 重写：form=guide → 纯工具页承接）
 * ---------------------------------------------------------------
 * 目标关键词：morse code translator（Semrush 月搜约 90000，KD 60，ring1）。
 * 结构化区块：intro（什么是摩斯电码）、howTo（如何使用本工具，分步）、
 * chart（字母/数字对照速览——单源派生自 lib/cw 的 MORSE + CHAR_LIST，不抄第二份码表）、
 * faqs（可见问答与 FAQPage JSON-LD 同源）、relatedLinks（页脚内链区）。
 * 内链契约：正文自然覆盖 /morse-code/、/morse-code/alphabet/ 与 / 三个内链；
 * trainer/chart/abbreviations 等其余内链用自然措辞，锚文本不与 intro/howTo 小标题重复。
 * 文案针对 "morse code translator" 意图撰写，无占位模板文；不出现价格/付费墙/升级话术。
 * 纪律：本文件只交付文案与结构（含内链路径与码表派生），不渲染；页面交互件由 TranslatorPage 自持。
 */

import { MORSE, CHAR_LIST } from '../lib/cw'

/** 字母/数字分组：与 TranslatorPage、AlphabetIndexPage 同一单源派生方式 */
const LETTERS = CHAR_LIST.slice(0, 26)
const DIGITS = CHAR_LIST.slice(26)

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

export interface MorseTranslatorLink {
  /** 站内路径（带尾斜杠，与现有路由对齐） */
  to: string
  /** 锚文本 */
  label: string
  /** 一句补充说明 */
  note?: string
}

export interface MorseTranslatorStep {
  /** 步骤名（短，祈使句） */
  title: string
  /** 步骤说明（完整句） */
  body: string
}

export interface MorseTranslatorChartEntry {
  /** 字符（字母或数字） */
  ch: string
  /** 点划码式（单源派生，勿手抄） */
  code: string
}

const toChartEntry = (ch: string): MorseTranslatorChartEntry => ({ ch, code: MORSE[ch] ?? '' })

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

  /** intro 区块：什么是摩斯电码（先给答案，再给背景） */
  intro: {
    id: 'translator-intro',
    heading: 'What is Morse code?',
    paragraphs: [
      'Morse code is a way of writing any message with just two sounds: a short mark (a dot, or dit) and a long mark (a dash, or dah). Every letter and every digit gets its own pattern — A is dit-dah, B is dah-dit-dit-dit — and a message is spelled out character by character, the way it has been since Samuel Morse and Alfred Vail first put it on a wire in the 1840s. The version used worldwide today is International Morse Code (ITU-R M.1677), and it is still very much alive on the amateur radio bands.',
      'A morse code translator is the bridge between that dot-and-dash world and plain English: type text and it encodes every character into its pattern; paste dots and dashes and it decodes them back into words. Timing is built into the writing — a dash lasts three times as long as a dot, the gap between letters is three units, and the gap between words is seven units, which written Morse marks as a slash (/). This page runs both directions instantly in your browser, plays the result out loud at 12 WPM, and never asks for an account.',
    ],
  },

  /** how-to 区块：如何使用本工具（分步，工具页核心说明） */
  howTo: {
    id: 'translator-how-to',
    heading: 'How to use this morse code translator',
    intro:
      'The whole tool is two tabs, one slider and two buttons. Here is the shortest path from a blank box to a finished translation:',
    steps: [
      {
        title: 'Pick a direction',
        body: 'The TEXT TO MORSE tab encodes English into dots and dashes; the MORSE TO TEXT tab decodes them back into words. Both tabs convert as you type — there is no submit button to hunt for.',
      },
      {
        title: 'Type or paste your message',
        body: 'Type plain English in the first tab, or paste Morse in the second — letters separated by a single space and words by a slash (/). Anything the tool cannot recognize is skipped or shown as #, so a typo never silently corrupts the translation.',
      },
      {
        title: 'Press Play to hear it',
        body: 'The speed slider sits at 12 WPM, the comfortable standard pace. Switch Farnsworth spacing on and every letter keeps its full-speed rhythm while the gaps between letters stretch — the version most beginners learn by ear fastest.',
      },
      {
        title: 'Copy or share the result',
        body: 'One Copy button grabs the Morse (or the English, in the decode tab), and Share link copies a URL that reopens this page with your text already translated — handy for sending a pattern to a study partner.',
      },
      {
        title: 'Practice what you just translated',
        body: 'A translator shows you the code; only listening drills teach your ear to copy it without looking. The trainer below and on its own page runs the same phrases as hidden audio with instant right-or-wrong feedback.',
      },
    ],
    link: { to: '/morse-code/trainer/', label: 'Open the morse code trainer' },
  },

  /** chart 区块：字母/数字对照速览（码式由 lib/cw 单源派生，页面不抄第二份码表） */
  chart: {
    id: 'translator-chart',
    heading: 'Letter and number quick reference',
    paragraphs: [
      'Here is the whole working set in one glance — the same 26 letters and 10 digits the converter encodes with, straight from the table it uses under the hood. Two habits make the chart easy to read: the shortest patterns belong to the most common English letters (E is a single dot, T a single dash), and every digit is exactly five marks long, walking from mostly dots (1) through all dots (5) and back up to all dashes (0). Click any character in the converter above to hear its rhythm on its own.',
      'Want more than a glance? Each character gets its own sound, rhythm chant and memory hook on the alphabet page, and the printable chart lays every pattern out on one page for the shack wall.',
    ],
    letters: LETTERS.map(toChartEntry),
    digits: DIGITS.map(toChartEntry),
    note: 'International Morse Code (ITU-R M.1677) · dot = 1 unit · dash = 3 units',
    links: [
      {
        to: '/morse-code/alphabet/',
        label: 'Learn each character with its rhythm chant — Morse Code Alphabet',
      },
      { to: '/morse-code/chart/', label: 'Open the printable Morse code chart' },
    ],
  },

  /** FAQ：问答对同源供可见 FAQ 与 FAQPage JSON-LD；问答自然覆盖三个契约内链 */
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
      a: 'The 26 letters, the digits 0–9 and the punctuation marks . , ? / =. Anything else is skipped, so a stray symbol never breaks the translation. SOS and SK are ordinary letters here — what makes them special on the air is that operators send each as one unbroken symbol; type SOS and press Play to hear the three-dots, three-dashes run with no gap between letters.',
    },
    {
      q: 'Is this morse code translator free?',
      a: 'Yes — this morse code translator is free: both translation directions, audio playback from 5 to 25 WPM, the click-to-hear character table, copying and the share link all work with no account needed.',
    },
    {
      q: 'What is SOS in Morse code?',
      a: 'SOS is three dots, three dashes, three dots (···———···) sent as one unbroken symbol — no pause between the letters — which is exactly why it cuts through noise so cleanly. It has been the international distress call since 1906, and you can hear the rhythm by typing SOS above and pressing Play.',
    },
    {
      q: 'Where do I learn the alphabet itself?',
      a: 'That is what the alphabet page is for: every letter and digit with its pattern, a rhythm chant, the confusable pairs and the digit rhythms laid out for learning. This page is for translating a message, not studying the characters.',
      to: '/morse-code/alphabet/',
      toLabel: 'Browse the alphabet, one character at a time',
    },
    {
      q: 'Where do I find more Morse code tools and guides?',
      a: 'Everything lives together on the Morse code hub: the trainer for ear practice, the alphabet, the printable chart and the full CW shorthand — all free, no account.',
      to: '/morse-code/',
      toLabel: 'Open the Morse Code hub',
    },
    {
      q: 'I am new to ham radio — where do I start?',
      a: 'Start with the license: there has been no Morse requirement on US amateur exams since 2007, so translating here is a head start, not a prerequisite. HamFirst is built around that path — free study guides and unlimited practice exams drawn from the official question pools.',
      to: '/',
      toLabel: 'Start from the HamFirst homepage',
    },
  ] as readonly MorseTranslatorFaq[], // 显式标注：as const 的窄化字面量并集会让 TranslatorPage 读取可选 to/toLabel 时报 TS2339（无链接的成员没有该属性）

  /** 相关页内链（页脚区；三个契约路径在此再次覆盖，锚文本自然、不与小标题重复） */
  relatedLinks: [
    { to: '/morse-code/', label: 'Morse Code Hub', note: 'Every CW tool and guide on one page.' },
    { to: '/morse-code/trainer/', label: 'Morse code trainer', note: 'Hear a character, pick what you heard.' },
    { to: '/morse-code/alphabet/', label: 'Morse Code Alphabet', note: 'Learn each character on its own page.' },
    { to: '/morse-code/chart/', label: 'Morse Code Chart', note: 'Every pattern on a printable page.' },
    { to: '/', label: 'HamFirst Home', note: 'Free study guides and practice exams for the ham license.' },
    {
      to: '/practice-exam/technician/',
      label: 'Technician Practice Exam',
      note: 'Free practice questions from the official pool.',
    },
  ],
} as const

export type MorseTranslatorContent = typeof MORSE_TRANSLATOR
