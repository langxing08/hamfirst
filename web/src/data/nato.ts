/**
 * NATO 音标字母表（ICAO）：26 字母 + 10 数字 + 读法 + 场景三卡
 * ph1/ph2 冻结；数字读法 TREE / FOW-er / FIFE / NIN-er 为 ICAO 标准发音
 */

export interface NatoChar {
  ch: string
  word: string
  pronunciation: string
}

export const NATO_LETTERS: NatoChar[] = [
  { ch: 'A', word: 'Alfa', pronunciation: 'AL-FAH' },
  { ch: 'B', word: 'Bravo', pronunciation: 'BRAH-VOH' },
  { ch: 'C', word: 'Charlie', pronunciation: 'CHAR-LEE' },
  { ch: 'D', word: 'Delta', pronunciation: 'DELL-TAH' },
  { ch: 'E', word: 'Echo', pronunciation: 'ECK-OH' },
  { ch: 'F', word: 'Foxtrot', pronunciation: 'FOKS-TROT' },
  { ch: 'G', word: 'Golf', pronunciation: 'GOLF' },
  { ch: 'H', word: 'Hotel', pronunciation: 'HOH-TELL' },
  { ch: 'I', word: 'India', pronunciation: 'IN-DEE-AH' },
  { ch: 'J', word: 'Juliett', pronunciation: 'JEW-LEE-ETT' },
  { ch: 'K', word: 'Kilo', pronunciation: 'KEY-LOH' },
  { ch: 'L', word: 'Lima', pronunciation: 'LEE-MAH' },
  { ch: 'M', word: 'Mike', pronunciation: 'MIKE' },
  { ch: 'N', word: 'November', pronunciation: 'NO-VEM-BER' },
  { ch: 'O', word: 'Oscar', pronunciation: 'OSS-CAH' },
  { ch: 'P', word: 'Papa', pronunciation: 'PAH-PAH' },
  { ch: 'Q', word: 'Quebec', pronunciation: 'KEH-BECK' },
  { ch: 'R', word: 'Romeo', pronunciation: 'ROW-ME-OH' },
  { ch: 'S', word: 'Sierra', pronunciation: 'SEE-AIR-RAH' },
  { ch: 'T', word: 'Tango', pronunciation: 'TANG-GO' },
  { ch: 'U', word: 'Uniform', pronunciation: 'YOU-NEE-FORM' },
  { ch: 'V', word: 'Victor', pronunciation: 'VIK-TAH' },
  { ch: 'W', word: 'Whiskey', pronunciation: 'WISS-KEY' },
  { ch: 'X', word: 'X-ray', pronunciation: 'ECKS-RAY' },
  { ch: 'Y', word: 'Yankee', pronunciation: 'YANG-KEY' },
  { ch: 'Z', word: 'Zulu', pronunciation: 'ZOO-LOO' },
]

export const NATO_DIGITS: NatoChar[] = [
  { ch: '0', word: 'Zero', pronunciation: 'ZEE-RO' },
  { ch: '1', word: 'One', pronunciation: 'WUN' },
  { ch: '2', word: 'Two', pronunciation: 'TOO' },
  { ch: '3', word: 'Three', pronunciation: 'TREE' },
  { ch: '4', word: 'Four', pronunciation: 'FOW-er' },
  { ch: '5', word: 'Five', pronunciation: 'FIFE' },
  { ch: '6', word: 'Six', pronunciation: 'SIX' },
  { ch: '7', word: 'Seven', pronunciation: 'SEV-en' },
  { ch: '8', word: 'Eight', pronunciation: 'AIT' },
  { ch: '9', word: 'Nine', pronunciation: 'NIN-er' },
]

export const NATO_SCENARIOS = [
  {
    title: 'CHECK-IN',
    body: 'Spell your call the first time - Whiskey One Alfa Bravo Charlie - so net control logs it right.',
  },
  {
    title: 'CONTEST',
    body: 'Give the full words once, then the short form; the logger catches every letter.',
  },
  {
    title: 'WEAK SIGNAL',
    body: 'Spell it twice, slowly. Whole words punch through where single letters blur.',
  },
]

export const PHONETIC_FOOTNOTE =
  'On air, 3 4 5 9 are spoken TREE, FOW-er, FIFE, NIN-er.'
