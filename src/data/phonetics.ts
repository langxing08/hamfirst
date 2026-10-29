/**
 * 字母解释法（国际无线电报读拼写字母表，ICAO 1956 定版；流行名 "NATO phonetic alphabet"）
 * 站内口径（moying-phonetics-terminology-v1）：全站 ICAO 正字——Alfa（非 Alpha）、
 * Juliett（非 Juliet）、X-ray（连字符，非 NATO 自版 Xray）；数字改读 One…Niner 属 ICAO 附件 10 惯例。
 */

export type PhoneticEntry = { letter: string; word: string };

export const ICAO_ALPHABET: PhoneticEntry[] = [
  { letter: "A", word: "Alfa" }, { letter: "B", word: "Bravo" }, { letter: "C", word: "Charlie" },
  { letter: "D", word: "Delta" }, { letter: "E", word: "Echo" }, { letter: "F", word: "Foxtrot" },
  { letter: "G", word: "Golf" }, { letter: "H", word: "Hotel" }, { letter: "I", word: "India" },
  { letter: "J", word: "Juliett" }, { letter: "K", word: "Kilo" }, { letter: "L", word: "Lima" },
  { letter: "M", word: "Mike" }, { letter: "N", word: "November" }, { letter: "O", word: "Oscar" },
  { letter: "P", word: "Papa" }, { letter: "Q", word: "Quebec" }, { letter: "R", word: "Romeo" },
  { letter: "S", word: "Sierra" }, { letter: "T", word: "Tango" }, { letter: "U", word: "Uniform" },
  { letter: "V", word: "Victor" }, { letter: "W", word: "Whiskey" }, { letter: "X", word: "X-ray" },
  { letter: "Y", word: "Yankee" }, { letter: "Z", word: "Zulu" },
];

/** ICAO 数字改读（航空口径 Nine→Niner 防与 Five 混淆） */
export const NUMBER_WORDS: Record<string, string> = {
  "0": "Zero", "1": "One", "2": "Two", "3": "Three", "4": "Four",
  "5": "Five", "6": "Six", "7": "Seven", "8": "Eight", "9": "Niner",
};

const WORD_MAP: Record<string, string> = Object.fromEntries(ICAO_ALPHABET.map((e) => [e.letter, e.word]));

/** 呼号/文本 → 逐字符报读词（字母用 ICAO 词、数字用改读、'/' 读 stroke 常例） */
export function spellPhonetics(text: string): { spelled: string; parts: { char: string; word: string }[]; skipped: string[] } {
  const parts: { char: string; word: string }[] = [];
  const skipped = new Set<string>();
  for (const raw of text.toUpperCase()) {
    if (raw === " ") continue;
    if (raw === "/") { parts.push({ char: "/", word: "stroke" }); continue; }
    if (WORD_MAP[raw]) { parts.push({ char: raw, word: WORD_MAP[raw] }); continue; }
    if (NUMBER_WORDS[raw]) { parts.push({ char: raw, word: NUMBER_WORDS[raw] }); continue; }
    skipped.add(raw);
  }
  return { spelled: parts.map((p) => p.word).join(" "), parts, skipped: [...skipped] };
}

export const PHONETIC_SOURCES = [
  "ICAO radiotelephony spelling alphabet (International Civil Aviation Organization, 1956; popularly 'NATO phonetic alphabet') — spellings Alfa/Juliett/X-ray per ICAO",
  "Digit pronunciations incl. 'Niner': ICAO Annex 10 radiotelephony convention",
];
