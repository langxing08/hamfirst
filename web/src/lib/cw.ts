/**
 * CW 音频引擎 + 摩斯编解码 · 唯一真源（ITU-R M.1677 字符表）
 * 时序：dit=1 单位、dah=3、元素间 1、字符间 3、词间 7（PARIS：单位=1.2s/WPM）
 * Farnsworth：字符速度不变，字符间/词间按加长系数拉开。
 * 无第三方依赖；音频为 WebAudio 正弦侧音（屏面零音频规格文案，禁词纪律）。
 */

export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.',
  H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.',
  O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-',
  V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '=': '-...-',
}

export const CHAR_LIST = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')

/** 文本 → 点划串：字母间空格分隔，词间用 " / "（摩斯簇 v2 冻结口径） */
export function textToMorse(text: string): string {
  return text
    .toUpperCase()
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        .split('')
        .map((ch) => MORSE[ch] ?? '')
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean)
    .join(' / ')
}

/** 点划串 → 文本："/" 与多空格断词，其余按空格分字符 */
export function morseToText(morse: string): string {
  return morse
    .trim()
    .split(/\s*\/\s*|\s{2,}/)
    .map((word) => {
      const lookup = reverseMorse()
      return word
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => lookup[code] ?? '')
        .join('')
    })
    .filter(Boolean)
    .join(' ')
}

let rev: Record<string, string> | null = null
function reverseMorse(): Record<string, string> {
  if (!rev) {
    rev = {}
    for (const [ch, code] of Object.entries(MORSE)) rev[code] = ch
  }
  return rev
}

export interface PlayTimelineItem {
  /** 该字符开始时刻（相对播放起点，秒） */
  at: number
  char: string
  morse: string
}

export interface PlayHandle {
  stop(): void
}

interface PlayOpts {
  text: string
  wpm?: number
  /** Farnsworth：字符速度不变，字符/词间隔加长（默认 true 对齐设计稿 ON 态） */
  farnsworth?: boolean
  /** 每个字符开始播放时回调（用于高亮当前 chip/行） */
  onChar?: (char: string, index: number) => void
  onDone?: () => void
}

const TONE_HZ = 600

class CwEngine {
  private ctx: AudioContext | null = null
  private timers: number[] = []
  private nodes: (OscillatorNode | GainNode)[] = []
  private playing = false

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!this.ctx) this.ctx = new AC()
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  isPlaying() {
    return this.playing
  }

  /** 计算一条文本的播放时间线（秒）——供 UI 展示/断言复用 */
  timeline(text: string, wpm: number, farnsworth: boolean): { items: PlayTimelineItem[]; total: number } {
    const unit = 1.2 / wpm
    const fs = farnsworth ? 1.6 : 1.0 // 字符间 3→~4.8、词间 7→~11.2 单位的温和档
    let t = 0
    const items: PlayTimelineItem[] = []
    const chars = text.toUpperCase().split('')
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]
      if (ch === ' ') {
        t += unit * 7 * fs - unit * 3 * fs
        continue
      }
      const code = MORSE[ch]
      if (!code) continue
      items.push({ at: t, char: ch, morse: code })
      for (const el of code) {
        t += (el === '.' ? 1 : 3) * unit + unit
      }
      t += unit * 3 * fs - unit // 字符间（减去已计的元素间 1）
    }
    return { items, total: t }
  }

  play(opts: PlayOpts): PlayHandle {
    this.stop()
    const ctx = this.ensure()
    const wpm = opts.wpm ?? 12
    const farnsworth = opts.farnsworth ?? true
    const text = opts.text ?? ''
    if (!ctx || !text) {
      opts.onDone?.()
      return { stop: () => {} }
    }
    const { items, total } = this.timeline(text, wpm, farnsworth)
    const t0 = ctx.currentTime + 0.06
    this.playing = true

    for (const it of items) {
      this.schedule(ctx, t0 + it.at, it.morse, wpm)
      if (opts.onChar) {
        const idx = items.indexOf(it)
        this.timers.push(
          window.setTimeout(() => opts.onChar?.(it.char, idx), Math.max(0, it.at * 1000)),
        )
      }
    }
    this.timers.push(
      window.setTimeout(() => {
        this.playing = false
        opts.onDone?.()
      }, Math.max(0, total * 1000 + 150)),
    )
    return {
      stop: () => {
        this.stop()
        opts.onDone?.()
      },
    }
  }

  private schedule(ctx: AudioContext, at: number, morse: string, wpm: number) {
    const unit = 1.2 / wpm
    let t = at
    for (const el of morse) {
      const dur = (el === '.' ? 1 : 3) * unit
      this.tone(ctx, t, dur)
      t += dur + unit
    }
  }

  private tone(ctx: AudioContext, at: number, dur: number) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = TONE_HZ
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.5, at + 0.005)
    gain.gain.setValueAtTime(0.5, at + Math.max(0.006, dur - 0.005))
    gain.gain.linearRampToValueAtTime(0, at + dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + dur + 0.02)
    this.nodes.push(osc, gain)
  }

  stop() {
    for (const t of this.timers) window.clearTimeout(t)
    this.timers = []
    for (const n of this.nodes) {
      try {
        ;(n as OscillatorNode).stop?.()
      } catch {
        /* 已停止 */
      }
    }
    this.nodes = []
    this.playing = false
  }
}

/** 单例（页面共用一个 AudioContext） */
export const cw = new CwEngine()
