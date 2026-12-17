/**
 * The soundtrack, synthesised live with the Web Audio API (no audio files).
 *
 *   wind ───────────────► ambience ┐
 *   celesta, pads, lead ► music ───┤ (ducked by big moments)
 *   chuffs, whistle ────► train ───┼─► compressor ─► master ─► speakers
 *   bells, sparkles ────► effects ─┘ (train level follows camera distance)
 *                     └─► shared hall reverb
 *
 * Every call is a no-op while sound is off, so scene code can call freely.
 */

export type Mood = 'title' | 'journey' | 'village' | 'wish' | 'dusk' | 'finale' | 'reveal'
type Bus = 'ambience' | 'music' | 'train' | 'effects'

const LEVEL: Record<Bus, number> = { ambience: 0.13, music: 1.45, train: 0.8, effects: 0.95 }
const MASTER = 0.9

class Mixer {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private buses!: Record<Bus, GainNode>
  private duckGain!: GainNode
  private hall!: ConvolverNode
  private noiseData: AudioBuffer | null = null
  private sleep = 0
  private trainLevel = -1
  on = false
  /** Post-mix tap, for level checks in development. */
  meter: AnalyserNode | null = null

  /** Live context, only while sound is enabled. */
  get live() {
    return this.on ? this.ctx : null
  }

  private build() {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -16
    glue.ratio.value = 4
    glue.attack.value = 0.008
    glue.release.value = 0.28
    glue.connect(this.master).connect(ctx.destination)
    if (import.meta.env.DEV) {
      this.meter = ctx.createAnalyser()
      this.meter.fftSize = 4096
      this.master.connect(this.meter)
    }
    const bus = (name: Bus, to: AudioNode) => {
      const g = ctx.createGain()
      g.gain.value = LEVEL[name]
      g.connect(to)
      return g
    }
    this.duckGain = ctx.createGain()
    this.duckGain.connect(glue)
    this.buses = { ambience: bus('ambience', glue), music: bus('music', this.duckGain), train: bus('train', glue), effects: bus('effects', glue) }

    // A wide, snowy hall: decaying stereo noise as the impulse.
    const len = Math.floor(ctx.sampleRate * 2.8)
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = impulse.getChannelData(c)
      let low = 0
      for (let i = 0; i < len; i++) {
        const k = i / len
        low += ((Math.random() * 2 - 1) - low) * (0.75 - 0.6 * k) // highs fade first
        d[i] = low * Math.pow(1 - k, 2.6)
      }
    }
    this.hall = ctx.createConvolver()
    this.hall.buffer = impulse
    const wet = ctx.createGain()
    wet.gain.value = 1
    this.hall.connect(wet).connect(this.duckGain)
    this.wind(ctx)
    document.addEventListener('visibilitychange', () => this.rest(document.hidden))
  }

  /** Nothing should keep playing in a background tab. */
  private rest(hidden: boolean) {
    if (!this.ctx || !this.on) return
    void (hidden ? this.ctx.suspend() : this.ctx.resume())
  }

  private wind(ctx: AudioContext) {
    const len = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02 // brown noise
      data[i] = last * 3.2
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 420
    band.Q.value = 0.6
    const gust = ctx.createOscillator()
    gust.frequency.value = 0.07
    const depth = ctx.createGain()
    depth.gain.value = 220
    gust.connect(depth).connect(band.frequency)
    src.connect(band).connect(this.buses.ambience)
    src.start()
    gust.start()
  }

  noise(ctx: AudioContext) {
    if (!this.noiseData) {
      this.noiseData = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = this.noiseData.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    return this.noiseData
  }

  /** Envelope gain wired to a bus, with an optional reverb send. */
  voice(bus: Bus, send = 0) {
    const g = this.ctx!.createGain()
    g.gain.value = 0
    g.connect(this.buses[bus])
    if (send) {
      const s = this.ctx!.createGain()
      s.gain.value = send
      g.connect(s).connect(this.hall)
    }
    return g
  }

  /** Dip the music so a big moment can speak. */
  duck(depth: number, hold: number) {
    const ctx = this.live
    if (!ctx) return
    const t = ctx.currentTime
    const g = this.duckGain.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(depth, t, 0.08)
    g.setTargetAtTime(1, t + hold, 0.7)
  }

  /** The train is loud beside the track and a murmur from the air. */
  setTrainDistance(metres: number) {
    const ctx = this.live
    if (!ctx) return
    const level = LEVEL.train * Math.max(0.05, 1 / (1 + (metres / 32) ** 2))
    if (Math.abs(level - this.trainLevel) < 0.01) return
    this.trainLevel = level
    this.buses.train.gain.setTargetAtTime(level, ctx.currentTime, 0.15)
  }

  async setEnabled(on: boolean) {
    if (on === this.on) return
    this.on = on
    if (!on && !this.ctx) return
    try {
      if (!this.ctx) this.build()
      const ctx = this.ctx!
      window.clearTimeout(this.sleep)
      if (on) await ctx.resume()
      this.master.gain.cancelScheduledValues(ctx.currentTime)
      this.master.gain.setTargetAtTime(this.on ? MASTER : 0, ctx.currentTime, on ? 0.6 : 0.2)
      if (!on) this.sleep = window.setTimeout(() => !this.on && void ctx.suspend(), 1400)
      score.run(on)
    } catch (err) {
      console.warn('[audio] unavailable', err)
    }
  }
}
export const mixer = new Mixer()

/* ------------------------------------------------------------------ */
/* Score: one original theme in D, re-orchestrated as the story moves    */
/* ------------------------------------------------------------------ */

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Chords as [bass, ...voicing] in MIDI notes. */
const D = [38, 57, 62, 66, 69]
const A = [37, 57, 61, 64, 69]
const Bm = [35, 59, 62, 66, 71]
const G = [31, 55, 59, 62, 67]
const Em = [40, 55, 59, 64, 67]
const DF = [42, 57, 62, 66, 69]
/** Theme: one phrase per bar as [beat, note, beats]. */
type Phrase = [number, number, number][]
const THEME: Phrase[] = [
  [[0, 74, 1.5], [1.5, 76, 0.5], [2, 78, 2]],
  [[0, 76, 1.5], [1.5, 73, 0.5], [2, 69, 2]],
  [[0, 71, 1], [1, 74, 1], [2, 78, 2]],
  [[0, 79, 1.5], [1.5, 78, 0.5], [2, 74, 2]],
  [[0, 78, 1], [1, 81, 1], [2, 81, 2]],
  [[0, 83, 1.5], [1.5, 81, 0.5], [2, 79, 2]],
  [[0, 78, 1], [1, 76, 1], [2, 73, 1], [3, 76, 1]],
  [[0, 74, 4]],
]
const FULL = [D, A, Bm, G, DF, G, A, D]

interface Arrangement {
  bpm: number
  chords: number[][]
  pad: number
  bass: number
  celesta: number
  busy: number // chance of each celesta note
  bells: number // sleigh bells
  lead: number
  octave: number
}
const MOODS: Record<Mood, Arrangement> = {
  title: { bpm: 66, chords: [D, G, Bm, A], pad: 0.5, bass: 0.25, celesta: 0.5, busy: 0.35, bells: 0, lead: 0, octave: 12 },
  journey: { bpm: 104, chords: [D, G, A, D, Bm, G, A, A], pad: 0.4, bass: 0.6, celesta: 0.75, busy: 0.8, bells: 0.8, lead: 0, octave: 12 },
  village: { bpm: 76, chords: [D, A, Bm, G], pad: 0.5, bass: 0.4, celesta: 0.7, busy: 0.5, bells: 0, lead: 0, octave: 12 },
  wish: { bpm: 58, chords: [G, D, Em, D], pad: 0.7, bass: 0.2, celesta: 0.45, busy: 0.4, bells: 0, lead: 0, octave: 24 },
  dusk: { bpm: 66, chords: [Bm, G], pad: 0.5, bass: 0.35, celesta: 0.25, busy: 0.15, bells: 0, lead: 0, octave: 12 },
  finale: { bpm: 92, chords: FULL, pad: 1, bass: 0.9, celesta: 0.8, busy: 0.9, bells: 0.75, lead: 1, octave: 12 },
  reveal: { bpm: 69, chords: FULL, pad: 0.65, bass: 0.45, celesta: 0.45, busy: 0.45, bells: 0, lead: 0.55, octave: 12 },
}

class Score {
  private mood: Mood = 'title'
  private timer = 0
  private next = 0
  private step = 0 // eighth notes since the mood began

  setMood(mood: Mood) {
    if (mood === this.mood) return
    this.mood = mood
    this.step = 0
    const ctx = mixer.live
    if (ctx) this.next = Math.max(this.next, ctx.currentTime + 0.05)
  }

  run(on: boolean) {
    window.clearInterval(this.timer)
    if (!on) return
    this.next = 0
    this.timer = window.setInterval(() => this.schedule(), 90)
  }

  private schedule() {
    const ctx = mixer.live
    if (!ctx || ctx.state !== 'running') return
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.08
    while (this.next < ctx.currentTime + 0.35) {
      const a = MOODS[this.mood]
      const beat = 60 / a.bpm
      this.play(ctx, a, this.next, beat)
      this.next += beat / 2
      this.step++
    }
  }

  private play(ctx: AudioContext, a: Arrangement, t: number, beat: number) {
    const inBar = this.step % 8
    const bar = Math.floor(this.step / 8)
    const [root, ...notes] = a.chords[bar % a.chords.length]
    if (inBar === 0) {
      this.pad(ctx, notes, t, beat * 4, a.pad)
      this.bass(ctx, root, t, beat * (a.bells ? 1.8 : 3.8), a.bass)
      if (a.lead) for (const [b, n, d] of THEME[bar % THEME.length]) this.lead(ctx, n, t + b * beat, d * beat, a.lead)
    } else if (inBar === 4 && a.bells) this.bass(ctx, root + 7, t, beat * 1.8, a.bass * 0.8)
    if (a.bells) this.sleigh(ctx, t, a.bells * (inBar % 2 ? 0.5 : 1))
    if (inBar === 0 || Math.random() < a.busy) {
      const n = notes[[0, 2, 1, 3, 2, 3, 1, 2][inBar] % notes.length] + a.octave
      this.celesta(ctx, n, t + Math.random() * 0.012, a.celesta * (inBar === 0 ? 1 : 0.7))
    }
  }

  private pad(ctx: AudioContext, notes: number[], t: number, dur: number, level: number) {
    const out = mixer.voice('music', 0.5)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(500, t)
    lp.frequency.linearRampToValueAtTime(700 + level * 900, t + dur * 0.5)
    lp.connect(out)
    const swell = Math.min(1.1, dur * 0.4)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.034 * level, t + swell)
    out.gain.setValueAtTime(0.034 * level, t + dur)
    out.gain.linearRampToValueAtTime(0, t + dur + 1.1)
    for (const n of notes)
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator()
        o.type = 'sawtooth'
        o.frequency.value = hz(n)
        o.detune.value = det
        o.connect(lp)
        o.start(t)
        o.stop(t + dur + 1.15)
      }
  }

  private bass(ctx: AudioContext, n: number, t: number, dur: number, level: number) {
    const out = mixer.voice('music')
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.17 * level, t + 0.04)
    out.gain.exponentialRampToValueAtTime(0.0005, t + dur)
    // the octave above keeps the line audible on phone speakers
    for (const [mult, type] of [[1, 'sine'], [2, 'triangle']] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = hz(n) * mult
      const g = ctx.createGain()
      g.gain.value = mult === 1 ? 1 : 0.35
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + dur)
    }
  }

  private celesta(ctx: AudioContext, n: number, t: number, level: number) {
    const f = hz(n)
    for (const [mult, amp, d] of [[1, 0.075, 2.2], [3, 0.018, 1], [5.4, 0.006, 0.5]] as const) {
      if (f * mult > 12000) continue
      const out = mixer.voice('music', 0.6)
      out.gain.setValueAtTime(0, t)
      out.gain.linearRampToValueAtTime(amp * level, t + 0.006)
      out.gain.exponentialRampToValueAtTime(0.0001, t + d)
      const o = ctx.createOscillator()
      o.frequency.value = f * mult
      o.connect(out)
      o.start(t)
      o.stop(t + d)
    }
  }

  /** A warm horn-like line for the theme. */
  private lead(ctx: AudioContext, n: number, t: number, dur: number, level: number) {
    const out = mixer.voice('music', 0.7)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.075 * level, t + 0.09)
    out.gain.setValueAtTime(0.065 * level, t + dur * 0.85)
    out.gain.linearRampToValueAtTime(0, t + dur + 0.25)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2100
    lp.connect(out)
    const vib = ctx.createOscillator()
    vib.frequency.value = 5.1
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(0, t)
    depth.gain.linearRampToValueAtTime(7, t + Math.min(0.6, dur))
    vib.connect(depth)
    vib.start(t)
    vib.stop(t + dur + 0.3)
    for (const [oct, type, det] of [[0, 'triangle', 0], [-12, 'sawtooth', 4]] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = hz(n + oct)
      o.detune.value = det
      depth.connect(o.detune)
      const g = ctx.createGain()
      g.gain.value = oct ? 0.3 : 1
      o.connect(g).connect(lp)
      o.start(t)
      o.stop(t + dur + 0.3)
    }
  }

  private sleigh(ctx: AudioContext, t: number, level: number) {
    const out = mixer.voice('music', 0.2)
    out.gain.setValueAtTime(0.035 * level, t)
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
    const src = ctx.createBufferSource()
    src.buffer = mixer.noise(ctx)
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.value = 7600
    hp.Q.value = 2.2
    src.connect(hp).connect(out)
    src.start(t, Math.random())
    src.stop(t + 0.12)
  }
}
export const score = new Score()

/* ------------------------------------------------------------------ */
/* Foley and effects                                                    */
/* ------------------------------------------------------------------ */

interface Burst {
  freq: number
  to?: number // sweep the filter to here
  q: number
  attack: number
  decay: number
  gain: number
  type?: BiquadFilterType
  delay?: number
  bus?: Bus
  send?: number
}

class Foley {
  private burst(b: Burst) {
    const ctx = mixer.live
    if (!ctx) return
    const t = ctx.currentTime + (b.delay ?? 0)
    const end = t + b.attack + b.decay
    const src = ctx.createBufferSource()
    src.buffer = mixer.noise(ctx)
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = b.type ?? 'bandpass'
    f.frequency.setValueAtTime(b.freq, t)
    if (b.to) f.frequency.exponentialRampToValueAtTime(b.to, t + b.attack)
    f.Q.value = b.q
    const g = mixer.voice(b.bus ?? 'train', b.send)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(b.gain, t + b.attack)
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    src.connect(f).connect(g)
    src.start(t, Math.random())
    src.stop(end + 0.05)
  }

  /** Ringing partials: the building block for bells and sparkles. */
  private ring(f: number, at: number, partials: readonly (readonly [number, number, number])[], send = 0.4) {
    const ctx = mixer.live
    if (!ctx) return
    const t = ctx.currentTime + at
    for (const [r, a, d] of partials) {
      const o = ctx.createOscillator()
      o.frequency.value = f * r
      const g = mixer.voice('effects', send)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(a, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g)
      o.start(t)
      o.stop(t + d + 0.05)
    }
  }

  /** One exhaust beat. Faster running = shorter, brighter, lighter chuffs. */
  chuff(effort: number, speed: number) {
    const k = Math.min(1, speed / 24)
    this.burst({ freq: 260 + 320 * k, q: 0.9, attack: 0.012, decay: 0.22 - 0.12 * k, gain: 0.5 * (1 - k * 0.55) + effort * 0.1 })
    this.burst({ freq: 95, q: 1.2, attack: 0.01, decay: 0.16, gain: 0.35 * (1 - k * 0.5), type: 'lowpass' })
  }

  /** Three-chime whistle with a breathy onset and a falling tail. */
  whistle(duration = 1.6, delay = 0) {
    const ctx = mixer.live
    if (!ctx) return
    if (!delay) mixer.duck(0.55, duration)
    const t = ctx.currentTime + delay
    // through the effects bus: a whistle carries across the whole valley
    const g = mixer.voice('effects', 0.5)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.18)
    g.gain.setValueAtTime(0.1, t + duration * 0.75)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration + 0.35)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2600
    lp.connect(g)
    // F# A D: in tune with the score
    for (const f of [370, 440, 587.3])
      for (const det of [-4, 5]) {
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.setValueAtTime(f * 0.94, t)
        o.frequency.exponentialRampToValueAtTime(f, t + 0.22)
        o.frequency.setValueAtTime(f, t + duration * 0.8)
        o.frequency.exponentialRampToValueAtTime(f * 0.9, t + duration + 0.35)
        o.detune.value = det
        o.connect(lp)
        o.start(t)
        o.stop(t + duration + 0.4)
      }
    this.burst({ freq: 1900, q: 0.8, attack: 0.1, decay: duration, gain: 0.05, delay })
  }

  /** Brake hiss and steam release on arrival. */
  hiss(delay = 0) {
    this.burst({ freq: 4200, q: 0.4, attack: 0.15, decay: 2.8, gain: 0.16, type: 'highpass', delay })
  }

  /** Bright station bell: inharmonic partials with long decay. */
  bell(times = 3, delay = 0) {
    for (let i = 0; i < times; i++) this.ring(880, delay + i * 0.62, [[1, 0.12, 1.8], [2.76, 0.05, 1.1], [5.4, 0.02, 0.6]])
  }

  /** Magical sparkle for gestures and discoveries. */
  sparkle(delay = 0) {
    ;[1174.7, 1480, 1760, 2349.3].forEach((f, i) => this.ring(f, delay + i * 0.07, [[1, 0.055, 1.4]]))
  }

  /** Rising air before something wonderful. */
  swell(seconds: number, delay = 0) {
    this.burst({ freq: 260, to: 5200, q: 0.8, attack: seconds, decay: 0.5, gain: 0.2, delay, bus: 'effects', send: 0.4 })
  }

  /** The wonderful thing: a deep soft boom under a chord of bells. */
  bloom(delay = 0) {
    const ctx = mixer.live
    if (!ctx) return
    const t = ctx.currentTime + delay
    const g = mixer.voice('effects', 0.35)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.4, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2)
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(92, t)
    o.frequency.exponentialRampToValueAtTime(36.7, t + 0.5)
    o.connect(g)
    o.start(t)
    o.stop(t + 2.3)
    ;[587.3, 740, 880, 1174.7, 1480].forEach((f, i) => this.ring(f, delay + i * 0.035, [[1, 0.06, 3.2], [2.76, 0.014, 1.4]], 0.7))
  }
}
export const trainAudio = new Foley()
