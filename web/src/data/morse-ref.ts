/**
 * 摩斯参考数据（冻结真源：moying-morse-abbrev-design-package-v1.md + cqgen-copy-v1）
 * CW 缩语 28 / Q 简语 16 / Prosigns 4（点划逐字核对过）
 */

export interface Abbrev {
  word: string
  meaning: string
}

/** 28 条 CW 缩语（桌面双栏各 14，手机单列；meaning 一句白话，冻结） */
export const CW_ABBREVIATIONS: Abbrev[] = [
  { word: 'CQ', meaning: 'Calling any station' },
  { word: 'DE', meaning: 'This is … (from)' },
  { word: 'K', meaning: 'Go ahead' },
  { word: 'TNX', meaning: 'Thanks' },
  { word: 'TU', meaning: 'Thank you' },
  { word: '73', meaning: 'Best regards' },
  { word: '88', meaning: 'Love and kisses' },
  { word: 'UR', meaning: 'Your; you are' },
  { word: 'R', meaning: 'Received (Roger)' },
  { word: 'RST', meaning: 'Signal report: Readability, Strength, Tone' },
  { word: 'PSE', meaning: 'Please' },
  { word: 'SRI', meaning: 'Sorry' },
  { word: 'BK', meaning: 'Break — back to you' },
  { word: 'CL', meaning: 'Closing my station' },
  { word: 'AGN', meaning: 'Again' },
  { word: 'RPT', meaning: 'Repeat, please' },
  { word: 'CFM', meaning: 'Confirm' },
  { word: 'NIL', meaning: 'I have nothing for you' },
  { word: 'ES', meaning: 'And' },
  { word: 'HR', meaning: 'Here' },
  { word: 'FB', meaning: 'Fine business (great!)' },
  { word: 'OM', meaning: 'Old Man — any fellow operator' },
  { word: 'YL', meaning: 'Young Lady — any woman operator' },
  { word: 'ANT', meaning: 'Antenna' },
  { word: 'RIG', meaning: 'Station equipment' },
  { word: 'WID', meaning: 'With' },
  { word: 'DX', meaning: 'Long distance' },
  { word: 'WX', meaning: 'Weather' },
]

/** 16 条 Q 简语（含义冻结，表下注：A Q signal with a ? asks the question; without it, it answers.） */
export const Q_SIGNALS: Abbrev[] = [
  { word: 'QRL', meaning: 'Is this frequency busy?' },
  { word: 'QRM', meaning: "I'm getting interference" },
  { word: 'QRN', meaning: "I'm troubled by static" },
  { word: 'QRZ', meaning: 'Who is calling me?' },
  { word: 'QSB', meaning: 'Your signals are fading' },
  { word: 'QSK', meaning: 'I can hear you between my signals' },
  { word: 'QSL', meaning: 'I acknowledge receipt' },
  { word: 'QSO', meaning: 'A two-way contact' },
  { word: 'QSP', meaning: 'I will relay your message' },
  { word: 'QST', meaning: 'General call to all amateurs' },
  { word: 'QSY', meaning: "Let's change frequency" },
  { word: 'QTH', meaning: 'My location is …' },
  { word: 'QRS', meaning: 'Please send more slowly' },
  { word: 'QRT', meaning: 'Stop sending' },
  { word: 'QRV', meaning: 'I am ready' },
  { word: 'QRX', meaning: 'Wait — I will call again' },
]

export const Q_NOTE = 'A Q signal with a ? asks the question; without it, it answers.'

export interface Prosign {
  sign: string
  morse: string
  meaning: string
  use: string
}

/** 4 条 Prosign（上划线=连发成一个不可分符号） */
export const PROSIGNS: Prosign[] = [
  {
    sign: 'SK (VA)',
    morse: '...-.-',
    meaning: 'End of contact',
    use: 'The very last thing you send, after your 73',
  },
  {
    sign: 'KN',
    morse: '-.--.',
    meaning: 'Go ahead — named station only',
    use: 'Use instead of K when only one station should reply',
  },
  {
    sign: 'AR',
    morse: '.-.-.',
    meaning: 'End of message',
    use: 'Marks one complete message',
  },
  {
    sign: 'BT',
    morse: '-...-',
    meaning: 'New paragraph',
    use: 'A pause in the text, like a new line',
  },
]

export const PROSIGN_NOTE =
  'A bar over the letters means one unbroken symbol — sent with no pause between letters.'

/** First CQ 生成器：7 chip 序列（CQ CQ CQ DE {CALL} {CALL} K），逐词白话表冻结 */
export const CQ_TABLE = [
  { word: 'CQ', meaning: 'Calling any station — said three times so listeners catch it' },
  { word: 'DE', meaning: 'This is … (from)' },
  { word: '{CALL}', meaning: 'Your callsign — sent twice' },
  { word: 'K', meaning: 'Over — anyone may answer' },
]
