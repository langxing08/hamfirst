/**
 * 首页快测卡 mock 题池（阶段一：与 R8.1 API 并行，先用 mock）。
 * 题目照 R8-v1 首页快测卡（01-home.html POOLS）；
 * R8.1 模拟器 API 就绪后换 /api 抽题，UI 状态机不变。
 * 首题为零门槛常识可猜（老板 2026-10-24 指令）。
 */

export interface QuizQuestion {
  q: string
  o: string[]
  a: number
}

export type Level = 'technician' | 'general' | 'extra'

export const LEVELS: { id: Level; label: string }[] = [
  { id: 'technician', label: 'Technician' },
  { id: 'general', label: 'General' },
  { id: 'extra', label: 'Extra' },
]

export const POOLS: Record<Level, QuizQuestion[]> = {
  technician: [
    {
      q: 'How fast do radio waves travel in free space?',
      o: [
        'About 150,000 meters per second',
        'About 300,000,000 meters per second',
        'About 3,000,000 meters per second',
        'Radio waves stay still',
      ],
      a: 1,
    },
    {
      q: 'Which of the following is part of the Basis and Purpose of the Amateur Radio Service?',
      o: [
        'Providing personal radio communications for as many citizens as possible',
        'Providing communications for international contesting',
        'Advancing skills in the technical and communication phases of the radio art',
        'All these choices are correct',
      ],
      a: 2,
    },
    {
      q: 'Electrical current is measured in which of the following units?',
      o: ['Volts', 'Watts', 'Ohms', 'Amperes'],
      a: 3,
    },
    {
      q: 'What is the unit of frequency?',
      o: ['The hertz', 'The farad', 'The henry', 'The coulomb'],
      a: 0,
    },
    {
      q: 'What does the abbreviation “RF” stand for?',
      o: ['Radio frequency', 'Resonant feed', 'Ratio of field', 'Reverse flow'],
      a: 0,
    },
    {
      q: 'What frequency range is referred to as HF?',
      o: ['300 to 3000 MHz', '30 to 300 MHz', '3 to 30 MHz', '300 to 3000 kHz'],
      a: 2,
    },
    {
      q: 'What is the formula for converting frequency to wavelength in meters?',
      o: [
        'Wavelength = 300 ÷ frequency in MHz',
        'Wavelength = 150 ÷ frequency in MHz',
        'Wavelength = frequency × 300',
        'Wavelength = 468 ÷ frequency in MHz',
      ],
      a: 0,
    },
    {
      q: 'What is the purpose of a fuse in an electrical circuit?',
      o: [
        'To reduce the voltage',
        'To filter out noise',
        'To interrupt power in case of excessive current',
        'To measure current',
      ],
      a: 2,
    },
    {
      q: 'Which instrument is used to measure electric potential, or voltage?',
      o: ['An ammeter', 'An ohmmeter', 'A wattmeter', 'A voltmeter'],
      a: 3,
    },
    {
      q: 'What is the most common repeater frequency split in the 2-meter band?',
      o: ['600 kHz', '5 MHz', '1 MHz', '100 kHz'],
      a: 0,
    },
  ],
  general: [
    {
      q: 'Which amateur band is known as 20 meters?',
      o: ['14.000–14.350 MHz', '7.000–7.300 MHz', '21.000–21.450 MHz', '28.000–29.700 MHz'],
      a: 0,
    },
    {
      q: 'What does the abbreviation PTT stand for?',
      o: ['Push to talk', 'Press to transmit', 'Power to terminal', 'Pass to tune'],
      a: 0,
    },
    {
      q: 'Which ionospheric layer mainly carries long-distance HF signals during the day?',
      o: ['The F layer', 'The D layer', 'The E layer', 'The C layer'],
      a: 0,
    },
  ],
  extra: [
    {
      q: 'What value is used for the speed of light in amateur wavelength formulas?',
      o: [
        '300 million meters per second',
        '150 million meters per second',
        '30 million meters per second',
        '3 million meters per second',
      ],
      a: 0,
    },
    {
      q: 'What type of emission is CW?',
      o: [
        'Continuous wave, used for Morse code',
        'Amplitude-modulated voice',
        'Frequency-modulated voice',
        'Single-sideband voice',
      ],
      a: 0,
    },
    {
      q: 'What does a Smith chart plot?',
      o: [
        'Impedance and resistance on one chart',
        'Current against time',
        'Voltage against distance',
        'Power against frequency',
      ],
      a: 0,
    },
  ],
}
