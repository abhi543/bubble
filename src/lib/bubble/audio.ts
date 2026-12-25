import { CharacterId, pick } from './constants'

/* ═══════════════════════════════════════════════════════════════════════
   📳 HAPTIC ENGINE — Web Vibration API tactile clicks & rumbles for mobile
   ═══════════════════════════════════════════════════════════════════════ */
export class GameHaptics {
  enabled = true

  vibrate(pattern: number | number[]) {
    if (!this.enabled) return
    if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern)
      } catch {
        /* safely ignore browser permission or platform blocks */
      }
    }
  }

  pop() {
    this.vibrate(12)
  }

  dash() {
    this.vibrate([15, 30, 20])
  }

  nearMiss() {
    this.vibrate([18, 25, 22])
  }

  bossHit() {
    this.vibrate([35, 20, 30])
  }

  bossPhase() {
    this.vibrate([45, 30, 60])
  }

  ultimate() {
    this.vibrate([60, 40, 80, 50, 110])
  }

  hurt() {
    this.vibrate([45, 60, 45])
  }

  celebrate() {
    this.vibrate([25, 35, 30, 40, 50])
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   🔊 SOUND ENGINE — Web Audio API synthesizer (no audio files required)
   ═══════════════════════════════════════════════════════════════════════ */
export class GameAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private musicGain: GainNode | null = null
  private musicTimer: ReturnType<typeof setInterval> | null = null
  private step = 0
  private nextTime = 0
  private stepDur = 0.25
  private bossMode = false
  muted = false

  init() {
    if (typeof window === 'undefined') return
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        this.ctx = new AC()
        this.master = this.ctx.createGain()
        this.master.gain.value = this.muted ? 0 : 0.9
        this.master.connect(this.ctx.destination)
        this.musicGain = this.ctx.createGain()
        this.musicGain.gain.value = 0.5
        this.musicGain.connect(this.master)
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      /* no audio available — the game still works silently */
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02)
  }

  private f(midi: number) {
    return 440 * Math.pow(2, (midi - 69) / 12)
  }

  private tone(o: {
    freq: number
    time: number
    dur: number
    type?: OscillatorType
    vol?: number
    glide?: number
    dest?: GainNode | null
  }) {
    if (!this.ctx || !this.master) return
    const { freq, time, dur, type = 'sine', vol = 0.2, glide, dest = this.master } = o
    if (!dest) return
    const t = Math.max(time, this.ctx.currentTime)
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t)
    const stopTime = t + dur + 0.05
    osc.stop(stopTime)
    osc.onended = () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {}
    }
  }

  click() {
    this.init()
    if (!this.ctx) return
    this.tone({ freq: 750, time: this.ctx.currentTime, dur: 0.07, vol: 0.12, glide: 980 })
  }

  shoot() {
    this.init()
    if (!this.ctx) return
    this.tone({ freq: 340, time: this.ctx.currentTime, dur: 0.11, vol: 0.14, glide: 640 })
  }

  pop(streak = 0) {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0]
    const base = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, streak))]
    this.tone({ freq: base, time: t, dur: 0.18, type: 'triangle', vol: 0.22 })
    this.tone({ freq: base * 2, time: t + 0.04, dur: 0.12, vol: 0.09 })
  }

  popFor(char: CharacterId, streak = 0) {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const PENTATONIC_MULTS = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52, 2.996, 3.364]
    const mul = PENTATONIC_MULTS[Math.min(PENTATONIC_MULTS.length - 1, Math.max(0, streak))]

    if (char === 'rocky') {
      this.tone({ freq: 784 * mul, time: t, dur: 0.14, type: 'triangle', vol: 0.22 })
      this.tone({ freq: 1568 * mul, time: t + 0.04, dur: 0.1, vol: 0.08 })
    } else if (char === 'dolly') {
      this.tone({ freq: 300 * mul, time: t, dur: 0.16, type: 'sine', vol: 0.22, glide: 620 * mul })
      this.tone({ freq: 520 * mul, time: t + 0.07, dur: 0.1, type: 'sine', vol: 0.1, glide: 740 * mul })
    } else if (char === 'bunny') {
      this.tone({ freq: 440 * mul, time: t, dur: 0.18, type: 'triangle', vol: 0.22, glide: 660 * mul })
    } else if (char === 'panda') {
      // Warm woody bamboo marimba plink
      this.tone({ freq: 392 * mul, time: t, dur: 0.13, type: 'sine', vol: 0.24, glide: 440 * mul })
      this.tone({ freq: 587.33 * mul, time: t + 0.03, dur: 0.09, type: 'triangle', vol: 0.12 })
    } else if (char === 'kitty') {
      // Bright sparkly bell chime
      this.tone({ freq: 1046.5 * mul, time: t, dur: 0.14, type: 'sine', vol: 0.18, glide: 1318.5 * mul })
      this.tone({ freq: 1567.98 * mul, time: t + 0.035, dur: 0.11, type: 'triangle', vol: 0.11 })
    } else {
      this.tone({ freq: 660 * mul, time: t, dur: 0.08, type: 'square', vol: 0.1 })
      this.tone({ freq: 990 * mul, time: t + 0.06, dur: 0.1, type: 'square', vol: 0.08 })
    }
  }

  oops() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 392, time: t, dur: 0.15, type: 'triangle', vol: 0.18 })
    this.tone({ freq: 311, time: t + 0.16, dur: 0.28, type: 'triangle', vol: 0.18 })
  }

  giggle() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 880, time: t, dur: 0.09, type: 'triangle', vol: 0.15, glide: 1175 })
    this.tone({ freq: 1175, time: t + 0.1, dur: 0.12, type: 'triangle', vol: 0.15, glide: 1568 })
  }

  newFriend() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    ;[523.25, 659.25, 783.99].forEach((f, i) =>
      this.tone({ freq: f, time: t + i * 0.09, dur: 0.15, type: 'triangle', vol: 0.16 })
    )
  }

  powerUp() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    ;[659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone({ freq: f, time: t + i * 0.07, dur: 0.14, type: 'triangle', vol: 0.18 })
    )
    this.tone({ freq: 2093, time: t + 0.21, dur: 0.12, vol: 0.07 })
  }

  shieldPop() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 520, time: t, dur: 0.1, type: 'sine', vol: 0.2, glide: 300 })
    this.tone({ freq: 880, time: t + 0.08, dur: 0.16, type: 'triangle', vol: 0.16, glide: 1320 })
  }

  giantPop() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 180, time: t, dur: 0.4, type: 'sine', vol: 0.3, glide: 70 })
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone({ freq: f, time: t + 0.08 + i * 0.06, dur: 0.2, type: 'triangle', vol: 0.16 })
    )
  }

  bossHit() {
    this.init()
    if (!this.ctx) return
    this.tone({ freq: 220, time: this.ctx.currentTime, dur: 0.16, type: 'triangle', vol: 0.2, glide: 392 })
  }

  bossDown() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => {
      this.tone({ freq: f, time: t + i * 0.12, dur: 0.22, type: 'triangle', vol: 0.2 })
      this.tone({ freq: f * 2, time: t + i * 0.12 + 0.03, dur: 0.12, vol: 0.07 })
    })
  }

  frenzyStart() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
    notes.forEach((f, i) => {
      this.tone({ freq: f, time: t + i * 0.06, dur: 0.16, type: 'triangle', vol: 0.22 })
      this.tone({ freq: f * 1.5, time: t + i * 0.06 + 0.02, dur: 0.1, type: 'sine', vol: 0.1 })
    })
  }

  frenzyShoot() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const base = pick([880, 1046.5, 1174.66, 1318.51])
    this.tone({ freq: base, time: t, dur: 0.08, type: 'triangle', vol: 0.18, glide: base * 1.5 })
  }

  levelUp() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const notes = [72, 76, 79, 84]
    notes.forEach((n, i) =>
      this.tone({ freq: this.f(n), time: t + i * 0.1, dur: i === 3 ? 0.45 : 0.18, type: 'triangle', vol: 0.2 })
    )
  }

  win() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const seq: Array<[number, number, number]> = [
      [72, 0, 0.14],
      [76, 0.12, 0.14],
      [79, 0.24, 0.14],
      [84, 0.36, 0.3],
      [79, 0.6, 0.12],
      [84, 0.72, 0.14],
      [88, 0.9, 0.6],
    ]
    seq.forEach(([n, dt, dur]) =>
      this.tone({ freq: this.f(n), time: t + dt, dur, type: 'triangle', vol: 0.2 })
    )
  }

  gameOverJingle() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: this.f(64), time: t, dur: 0.22, type: 'triangle', vol: 0.16 })
    this.tone({ freq: this.f(60), time: t + 0.2, dur: 0.22, type: 'triangle', vol: 0.16 })
    this.tone({ freq: this.f(57), time: t + 0.42, dur: 0.5, type: 'triangle', vol: 0.16 })
  }

  nearMiss() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 880, time: t, dur: 0.24, type: 'sine', vol: 0.22, glide: 240 })
    this.tone({ freq: 1320, time: t + 0.04, dur: 0.16, type: 'triangle', vol: 0.16, glide: 440 })
  }

  dash() {
    this.init()
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tone({ freq: 360, time: t, dur: 0.14, type: 'sine', vol: 0.26, glide: 1100 })
    this.tone({ freq: 720, time: t + 0.03, dur: 0.12, type: 'triangle', vol: 0.18, glide: 1500 })
  }

  setClimax(active: boolean) {
    this.stepDur = active ? 0.185 : 0.23
  }

  setTempo(bpm: number) {
    const safeBpm = Math.max(60, Math.min(200, bpm || 110))
    this.stepDur = 60 / safeBpm / 2
  }

  setBossMode(active: boolean) {
    this.bossMode = active
  }

  startMusic(fast = false) {
    this.init()
    if (!this.ctx || this.musicTimer) return
    this.stepDur = fast ? 0.227 : 0.25
    this.step = 0
    this.nextTime = this.ctx.currentTime + 0.1
    this.musicTimer = setInterval(() => this.scheduleMusic(), 100)
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer)
      this.musicTimer = null
    }
  }

  private scheduleMusic() {
    if (!this.ctx) return
    const STEP = this.stepDur
    if (this.nextTime < this.ctx.currentTime - 0.5) {
      this.nextTime = this.ctx.currentTime + 0.05
    }
    let safetyCounter = 0
    while (this.nextTime < this.ctx.currentTime + 0.4 && safetyCounter < 16) {
      this.playMusicStep(this.step, this.nextTime)
      this.step = (this.step + 1) % 32
      this.nextTime += STEP
      safetyCounter++
    }
  }

  private playMusicStep(s: number, t: number) {
    if (!this.musicGain) return
    const MEL = [72, 0, 76, 0, 79, 0, 76, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0, 76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0]
    const BASS = [48, 45, 41, 43]
    if (MEL[s]) this.tone({ freq: this.f(MEL[s]), time: t, dur: 0.22, type: 'triangle', vol: 0.15, dest: this.musicGain })
    if (s % 8 === 0) this.tone({ freq: this.f(BASS[(s / 8) | 0]), time: t, dur: 0.5, type: 'sine', vol: 0.2, dest: this.musicGain })
    if (s % 8 === 4) this.tone({ freq: this.f(BASS[(s / 8) | 0]) + 12, time: t, dur: 0.3, type: 'sine', vol: 0.1, dest: this.musicGain })
    if (s % 2 === 1) this.tone({ freq: 2100, time: t, dur: 0.03, vol: 0.025, dest: this.musicGain })

    if (this.bossMode) {
      const bossRoot = BASS[(s / 8) | 0] - 12
      if (s % 2 === 0) {
        this.tone({ freq: this.f(bossRoot + (s % 4 === 2 ? 12 : 0)), time: t, dur: 0.14, type: 'sawtooth', vol: 0.08, dest: this.musicGain })
      }
      if (s % 4 === 2) {
        this.tone({ freq: this.f(bossRoot + 19), time: t, dur: 0.11, type: 'square', vol: 0.05, dest: this.musicGain })
      }
    }
  }
}
