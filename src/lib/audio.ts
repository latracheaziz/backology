/**
 * Procedural café / kitchen ambience — no audio files. Room tone (brown noise), distant murmur
 * (band-passed pink noise with slow modulation), cup clinks (inharmonic bells) and the odd steam wand.
 * Off by default; started from a user gesture.
 */
class Ambience {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private timers: number[] = []
  private on = false

  private noiseBuffer(kind: 'brown' | 'pink' | 'white', seconds = 4) {
    const ctx = this.ctx!
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      let last = 0
      let b0 = 0
      let b1 = 0
      let b2 = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        if (kind === 'brown') {
          last = (last + 0.02 * w) / 1.02
          d[i] = last * 3.5
        } else if (kind === 'pink') {
          b0 = 0.99765 * b0 + w * 0.099046
          b1 = 0.963 * b1 + w * 0.2965164
          b2 = 0.57 * b2 + w * 1.0526913
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12
        } else d[i] = w * 0.5
      }
    }
    return buf
  }

  private build() {
    const ctx = new AudioContext()
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    this.master = master

    // Room tone
    const room = ctx.createBufferSource()
    room.buffer = this.noiseBuffer('brown')
    room.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 360
    const roomGain = ctx.createGain()
    roomGain.gain.value = 0.2
    room.connect(lp).connect(roomGain).connect(master)
    room.start()

    // Murmur — two "voice" formant bands with slow, independent swells
    const pink = this.noiseBuffer('pink', 6)
    ;[
      { f: 480, q: 0.9, g: 0.05, lfo: 0.13 },
      { f: 1150, q: 1.4, g: 0.022, lfo: 0.29 },
    ].forEach(({ f, q, g, lfo }) => {
      const src = ctx.createBufferSource()
      src.buffer = pink
      src.loop = true
      src.playbackRate.value = 0.9 + Math.random() * 0.2
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = f
      bp.Q.value = q
      const gain = ctx.createGain()
      gain.gain.value = g
      const osc = ctx.createOscillator()
      osc.frequency.value = lfo
      const depth = ctx.createGain()
      depth.gain.value = g * 0.6
      osc.connect(depth).connect(gain.gain)
      src.connect(bp).connect(gain).connect(master)
      src.start()
      osc.start()
    })
  }

  private clink() {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = ctx.currentTime + 0.02
    const f = 2300 + Math.random() * 1900
    const amp = 0.018 + Math.random() * 0.03
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.random() * 1.4 - 0.7
    pan.connect(this.master)
    ;[1, 2.76, 5.4].forEach((p, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = f * p
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(amp / (i + 1), t + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 / (i + 1))
      osc.connect(g).connect(pan)
      osc.start(t)
      osc.stop(t + 1)
    })
  }

  private steam() {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = ctx.currentTime + 0.05
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer('white', 3)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2600
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.35)
    g.gain.setValueAtTime(0.012, t + 1.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6)
    src.connect(hp).connect(g).connect(this.master)
    src.start(t)
    src.stop(t + 2.8)
  }

  private schedule() {
    const clinkLoop = () => {
      if (!this.on) return
      this.clink()
      if (Math.random() < 0.3)
        this.timers.push(window.setTimeout(() => this.clink(), 110 + Math.random() * 90))
      this.timers.push(window.setTimeout(clinkLoop, 1800 + Math.random() * 5200))
    }
    const steamLoop = () => {
      if (!this.on) return
      this.steam()
      this.timers.push(window.setTimeout(steamLoop, 18000 + Math.random() * 22000))
    }
    this.timers.push(window.setTimeout(clinkLoop, 900))
    this.timers.push(window.setTimeout(steamLoop, 7000))
  }

  async start() {
    if (!this.ctx) this.build()
    await this.ctx!.resume()
    this.on = true
    const t = this.ctx!.currentTime
    this.master!.gain.cancelScheduledValues(t)
    this.master!.gain.setTargetAtTime(0.85, t, 0.5)
    this.schedule()
  }

  stop() {
    this.on = false
    this.timers.forEach((id) => clearTimeout(id))
    this.timers = []
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(0, t, 0.15)
    const ctx = this.ctx
    window.setTimeout(() => {
      if (!this.on) void ctx.suspend()
    }, 900)
  }
}

export const ambience = new Ambience()
