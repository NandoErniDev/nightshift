/**
 * Fully synthesised audio: engine, tyres, rain, wind, city bed and a slow
 * ambient pad. No asset downloads, so the game stays a single static bundle.
 */

class AudioEngine {
  ctx: AudioContext | null = null
  master: GainNode | null = null
  private noise: AudioBuffer | null = null

  private engineOsc: OscillatorNode[] = []
  private engineFilter: BiquadFilterNode | null = null
  private engineGain: GainNode | null = null
  private screechGain: GainNode | null = null
  private rainGain: GainNode | null = null
  private windGain: GainNode | null = null
  private padGain: GainNode | null = null
  private padOsc: OscillatorNode[] = []
  private padFilter: BiquadFilterNode | null = null
  private cityGain: GainNode | null = null
  private chordIndex = 0
  private nextChord = 0
  volume = 0.7
  music = true
  rain = 0
  started = false

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = this.volume
    master.connect(ctx.destination)
    this.master = master
    this.renderNoise()

    /* engine */
    const engineFilter = ctx.createBiquadFilter()
    engineFilter.type = 'lowpass'
    engineFilter.frequency.value = 800
    engineFilter.Q.value = 3.4
    const engineGain = ctx.createGain()
    engineGain.gain.value = 0
    engineFilter.connect(engineGain)
    engineGain.connect(master)
    const specs: [OscillatorType, number, number][] = [
      ['sawtooth', 1, 0.5],
      ['sawtooth', 1.5, 0.28],
      ['square', 0.5, 0.35],
      ['sine', 0.25, 0.4],
    ]
    for (const [type, mult, gain] of specs) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = 60 * mult
      const g = ctx.createGain()
      g.gain.value = gain
      osc.connect(g)
      g.connect(engineFilter)
      osc.start()
      this.engineOsc.push(osc)
    }
    this.engineFilter = engineFilter
    this.engineGain = engineGain

    /* tyres */
    const screech = ctx.createBufferSource()
    screech.buffer = this.noise
    screech.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 2100
    bp.Q.value = 2.6
    const sg = ctx.createGain()
    sg.gain.value = 0
    screech.connect(bp)
    bp.connect(sg)
    sg.connect(master)
    screech.start()
    this.screechGain = sg

    /* rain */
    const rain = ctx.createBufferSource()
    rain.buffer = this.noise
    rain.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 5200
    const rg = ctx.createGain()
    rg.gain.value = 0
    rain.connect(lp)
    lp.connect(rg)
    rg.connect(master)
    rain.start()
    this.rainGain = rg

    /* wind */
    const wind = ctx.createBufferSource()
    wind.buffer = this.noise
    wind.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 700
    const wg = ctx.createGain()
    wg.gain.value = 0
    wind.connect(hp)
    hp.connect(wg)
    wg.connect(master)
    wind.start()
    this.windGain = wg

    /* city bed — low rumble of distant traffic */
    const city = ctx.createBufferSource()
    city.buffer = this.noise
    city.loop = true
    const clp = ctx.createBiquadFilter()
    clp.type = 'lowpass'
    clp.frequency.value = 220
    const cg = ctx.createGain()
    cg.gain.value = 0.05
    city.connect(clp)
    clp.connect(cg)
    cg.connect(master)
    city.start()
    this.cityGain = cg

    /* ambient pad */
    const padFilter = ctx.createBiquadFilter()
    padFilter.type = 'lowpass'
    padFilter.frequency.value = 900
    const padGain = ctx.createGain()
    padGain.gain.value = 0
    padFilter.connect(padGain)
    padGain.connect(master)
    for (const [freq, detune] of [
      [110, 0],
      [164.81, 6],
      [220, -5],
      [329.63, 3],
    ]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = freq
      osc.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = 0.16
      osc.connect(g)
      g.connect(padFilter)
      osc.start()
      this.padOsc.push(osc)
    }
    this.padFilter = padFilter
    this.padGain = padGain
    this.started = true
    this.nextChord = ctx.currentTime + 6
  }

  private renderNoise() {
    const ctx = this.ctx!
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.noise = buffer
  }

  setVolume(v: number) {
    this.volume = v
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1)
  }

  setMusic(on: boolean) {
    this.music = on
  }

  setRain(amount: number) {
    this.rain = amount
  }

  update(p: { rpm: number; throttle: number; speed: number; slip: number; handbrake: boolean; active: boolean }) {
    const ctx = this.ctx
    if (!ctx || !this.started) return
    const now = ctx.currentTime
    const f = 26 + p.rpm * 0.028
    this.engineOsc.forEach((osc, i) => {
      const mult = [1, 1.5, 0.5, 0.25][i]
      osc.frequency.setTargetAtTime(f * mult, now, 0.06)
    })
    if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime(420 + p.throttle * 1900 + p.rpm * 0.16, now, 0.1)
    if (this.engineGain) {
      const target = p.active ? 0.035 + p.throttle * 0.05 + Math.min(0.03, p.speed * 0.0006) : p.active ? 0.02 : 0
      this.engineGain.gain.setTargetAtTime(target, now, 0.12)
    }
    if (this.screechGain) {
      const slip = Math.max(0, p.slip - 1.6)
      const target = Math.min(0.13, slip * 0.028 + (p.handbrake ? 0.03 : 0))
      this.screechGain.gain.setTargetAtTime(target, now, 0.08)
    }
    if (this.windGain) this.windGain.gain.setTargetAtTime(Math.min(0.05, p.speed * 0.0012), now, 0.2)
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(this.rain * 0.06, now, 0.4)
    if (this.padGain) this.padGain.gain.setTargetAtTime(this.music ? 0.035 : 0, now, 0.6)
    if (this.cityGain) this.cityGain.gain.setTargetAtTime(0.045, now, 0.6)

    if (this.music && now > this.nextChord) {
      const chords = [
        [110, 164.81, 220, 277.18],
        [98, 146.83, 196, 246.94],
        [123.47, 185, 246.94, 311.13],
        [87.31, 130.81, 174.61, 220],
      ]
      const chord = chords[this.chordIndex % chords.length]
      this.chordIndex++
      this.padOsc.forEach((osc, i) => osc.frequency.setTargetAtTime(chord[i] ?? 110, now, 1.4))
      this.nextChord = now + 9
    }
  }

  private burst(freq: number, type: OscillatorType, duration: number, gain: number, sweepTo?: number) {
    const ctx = this.ctx
    if (!ctx) return
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, ctx.currentTime + duration)
    g.gain.setValueAtTime(gain, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    osc.connect(g)
    g.connect(this.master!)
    osc.start()
    osc.stop(ctx.currentTime + duration + 0.05)
  }

  playCrash(intensity: number) {
    if (!this.ctx) return
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1200
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.35 * intensity, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    src.connect(filter)
    filter.connect(g)
    g.connect(this.master!)
    src.start()
    src.stop(ctx.currentTime + 0.55)
    this.burst(70, 'sine', 0.35, 0.3 * intensity, 40)
  }

  playGate() {
    this.burst(880, 'triangle', 0.16, 0.12, 1320)
    setTimeout(() => this.burst(1320, 'triangle', 0.18, 0.1, 1760), 90)
  }

  playUi(kind: 'hover' | 'select' | 'back' = 'select') {
    if (kind === 'hover') this.burst(1200, 'sine', 0.05, 0.02)
    else if (kind === 'back') this.burst(420, 'sine', 0.12, 0.05, 260)
    else this.burst(720, 'triangle', 0.12, 0.06, 1080)
  }

  playCountdown(step: number) {
    this.burst(step === 0 ? 1200 : 520, 'square', step === 0 ? 0.3 : 0.14, 0.07)
  }

  playFinish() {
    ;[523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.burst(f, 'triangle', 0.5, 0.08), i * 130))
  }

  suspend() {
    void this.ctx?.suspend()
  }
  resume() {
    void this.ctx?.resume()
  }
}

let engine: AudioEngine | null = null
export function getVehicleAudio() {
  if (!engine) engine = new AudioEngine()
  return engine
}
export const audio = () => getVehicleAudio()
