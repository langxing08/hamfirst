/**
 * 国际摩斯电码码表 — ITU-R M.1677-1（International Morse code）
 * 站内口径：moying-morse-glossary-v1（chart 页可写一行标准出处 ITU-R M.1677）
 * 含 26 字母 + 10 数字 + 常用标点（ITU 表）；prosigns 在 abbreviations.ts
 */

export type MorseEntry = { char: string; code: string };

export const MORSE_LETTERS: MorseEntry[] = [
  { char: "A", code: ".-" }, { char: "B", code: "-..." }, { char: "C", code: "-.-." },
  { char: "D", code: "-.." }, { char: "E", code: "." }, { char: "F", code: "..-." },
  { char: "G", code: "--." }, { char: "H", code: "...." }, { char: "I", code: ".." },
  { char: "J", code: ".---" }, { char: "K", code: "-.-" }, { char: "L", code: ".-.." },
  { char: "M", code: "--" }, { char: "N", code: "-." }, { char: "O", code: "---" },
  { char: "P", code: ".--." }, { char: "Q", code: "--.-" }, { char: "R", code: ".-." },
  { char: "S", code: "..." }, { char: "T", code: "-" }, { char: "U", code: "..-" },
  { char: "V", code: "...-" }, { char: "W", code: ".--" }, { char: "X", code: "-..-" },
  { char: "Y", code: "-.--" }, { char: "Z", code: "--.." },
];

export const MORSE_DIGITS: MorseEntry[] = [
  { char: "0", code: "-----" }, { char: "1", code: ".----" }, { char: "2", code: "..---" },
  { char: "3", code: "...--" }, { char: "4", code: "....-" }, { char: "5", code: "....." },
  { char: "6", code: "-...." }, { char: "7", code: "--..." }, { char: "8", code: "---.." },
  { char: "9", code: "----." },
];

export const MORSE_PUNCTUATION: MorseEntry[] = [
  { char: ".", code: ".-.-.-" }, { char: ",", code: "--..--" }, { char: "?", code: "..--.." },
  { char: "/", code: "-..-." }, { char: ":", code: "---..." }, { char: ";", code: "-.-.-." },
  { char: "-", code: "-....-" }, { char: "=", code: "-...-" }, { char: "+", code: ".-.-." },
  { char: "'", code: ".----." }, { char: "(", code: "-.--." }, { char: ")", code: "-.--.-" },
  { char: "&", code: ".-..." }, { char: "@", code: ".--.-." }, { char: '"', code: ".-..-." },
  { char: "!", code: "-.-.--" },
];

const MORSE_MAP: Record<string, string> = Object.fromEntries(
  [...MORSE_LETTERS, ...MORSE_DIGITS, ...MORSE_PUNCTUATION].map((e) => [e.char, e.code]),
);

/** 编码文本 → 摩斯（字母间空格、词间 " / "）；未知字符跳过并列出 */
export function encodeMorse(text: string): { encoded: string; skipped: string[] } {
  const skipped = new Set<string>();
  const words = text
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      [...word]
        .filter((ch) => {
          if (MORSE_MAP[ch] !== undefined) return true;
          if (/[A-Z0-9]/.test(ch)) return true; // unreachable, defensive
          skipped.add(ch);
          return false;
        })
        .map((ch) => MORSE_MAP[ch] ?? "")
        .filter(Boolean)
        .join(" "),
    );
  return { encoded: words.join(" / "), skipped: [...skipped] };
}

export const MORSE_SOURCES = [
  "ITU-R Recommendation M.1677-1: International Morse code (letters, digits, punctuation as listed)",
  "Prosigns (AR/BT/KN/SK): common operating practice, sent as one unbroken symbol",
];
