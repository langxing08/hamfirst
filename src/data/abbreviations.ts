/**
 * CW 缩语 + Q 简语 + Prosigns
 * 唯一真源：moying-morse-abbrev-design-package-v1.md（R5 冻结白话含义，逐条照抄不改写）
 * 学科溯源：Q 简语官方出处 ITU Radio Regulations Appendix 15；CW 缩语为百年业余惯例（ARRL Operating Aids 收录）
 */

export interface AbbrevEntry { code: string; meaning: string }
export interface ProsignEntry { sign: string; morse: string; meaning: string; usage: string }

/** 区 1 · CW ABBREVIATIONS（28 条，双栏 14 行） */
export const CW_ABBREVIATIONS: AbbrevEntry[] = [
  { code: "CQ", meaning: "Calling any station" }, { code: "DE", meaning: "This is … (from)" },
  { code: "K", meaning: "Go ahead" }, { code: "TNX", meaning: "Thanks" },
  { code: "TU", meaning: "Thank you" }, { code: "73", meaning: "Best regards" },
  { code: "88", meaning: "Love and kisses" }, { code: "UR", meaning: "Your; you are" },
  { code: "R", meaning: "Received (Roger)" }, { code: "RST", meaning: "Signal report: Readability, Strength, Tone" },
  { code: "PSE", meaning: "Please" }, { code: "SRI", meaning: "Sorry" },
  { code: "BK", meaning: "Break — back to you" }, { code: "CL", meaning: "Closing my station" },
  { code: "AGN", meaning: "Again" }, { code: "RPT", meaning: "Repeat, please" },
  { code: "CFM", meaning: "Confirm" }, { code: "NIL", meaning: "I have nothing for you" },
  { code: "ES", meaning: "And" }, { code: "HR", meaning: "Here" },
  { code: "FB", meaning: "Fine business (great!)" }, { code: "OM", meaning: "Old Man — any fellow operator" },
  { code: "YL", meaning: "Young Lady — any woman operator" }, { code: "ANT", meaning: "Antenna" },
  { code: "RIG", meaning: "Station equipment" }, { code: "WID", meaning: "With" },
  { code: "DX", meaning: "Long distance" }, { code: "WX", meaning: "Weather" },
];

/** 区 2 · Q SIGNALS（16 条） */
export const Q_SIGNALS: AbbrevEntry[] = [
  { code: "QRL", meaning: "Is this frequency busy?" }, { code: "QRM", meaning: "I'm getting interference" },
  { code: "QRN", meaning: "I'm troubled by static" }, { code: "QRZ", meaning: "Who is calling me?" },
  { code: "QSB", meaning: "Your signals are fading" }, { code: "QSK", meaning: "I can hear you between my signals" },
  { code: "QSL", meaning: "I acknowledge receipt" }, { code: "QSO", meaning: "A two-way contact" },
  { code: "QSP", meaning: "I will relay your message" }, { code: "QST", meaning: "General call to all amateurs" },
  { code: "QSY", meaning: "Let's change frequency" }, { code: "QTH", meaning: "My location is …" },
  { code: "QRS", meaning: "Please send more slowly" }, { code: "QRT", meaning: "Stop sending" },
  { code: "QRV", meaning: "I am ready" }, { code: "QRX", meaning: "Wait — I will call again" },
];

export const Q_SIGNAL_NOTE = "A Q signal with a ? asks the question; without it, it answers.";

/** 区 3 · PROSIGNS（4 条；上划线 = 一个不间断符号） */
export const PROSIGNS: ProsignEntry[] = [
  { sign: "SK (VA)", morse: "...-.-", meaning: "End of contact", usage: "The very last thing you send, after your 73" },
  { sign: "KN", morse: "-.--.", meaning: "Go ahead — named station only", usage: "Use instead of K when only one station should reply" },
  { sign: "AR", morse: ".-.-.", meaning: "End of message", usage: "Marks one complete message" },
  { sign: "BT", morse: "-...-", meaning: "New paragraph", usage: "A pause in the text, like a new line" },
];

export const PROSIGN_NOTE = "A bar over the letters means one unbroken symbol — sent with no pause between letters.";

export const ABBREV_SOURCES = [
  "Site-frozen plain-language meanings: moying-morse-abbrev-design-package-v1.md (R5, 2026-10) — wording copied verbatim",
  "Q signals: ITU Radio Regulations, Appendix 15 (official Q-code); ARRL Operating Aids 'Q Signals' for amateur usage",
  "CW abbreviations: long-standing amateur operating practice (ARRL Operating Aids 'CW Abbreviations')",
];
