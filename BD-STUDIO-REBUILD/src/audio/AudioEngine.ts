export type DrumChannel = {
  id: string
  name: string
  volume: number
  muted: boolean
  steps: boolean[]
  sample?: AudioBuffer
}

export class AudioEngine {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private timer: number | null = null
  private nextStepAt = 0
  private step = 0
  private bpm = 130
  private enabled = false
  private channels: DrumChannel[] = []
  private onBeat?: (beat: number) => void
  private onStep?: (step: number) => void

  async initialize() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.gain.value = 0.78
      this.master.connect(this.context.destination)
    }
    if (this.context.state === 'suspended') await this.context.resume()
    return this.context
  }
  setBpm(value: number) { this.bpm = Math.max(40, Math.min(300, value)) }
  setMasterVolume(value: number) { if (this.master) this.master.gain.value = value }
  setBeatListener(callback: (beat: number) => void) { this.onBeat = callback }
  setStepListener(callback: (step: number) => void) { this.onStep = callback }
  setChannels(channels: DrumChannel[]) { this.channels = channels }

  private envelope(gain: GainNode, time: number, peak: number, duration: number) {
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
  }
  private noiseBuffer() {
    const ctx = this.context!
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }
  private trigger(channel: DrumChannel, time: number) {
    if (!this.context || !this.master || channel.muted) return
    const ctx = this.context
    if (channel.sample) {
      const src = ctx.createBufferSource(); const gain = ctx.createGain()
      src.buffer = channel.sample; gain.gain.value = channel.volume / 100
      src.connect(gain); gain.connect(this.master); src.start(time); return
    }
    const gain = ctx.createGain(); gain.gain.value = 1
    gain.connect(this.master)
    const name = channel.name.toLowerCase()
    if (name.includes('kick') || name.includes('808')) {
      const osc = ctx.createOscillator(); osc.type = 'sine'
      const is808 = name.includes('808')
      osc.frequency.setValueAtTime(is808 ? 90 : 155, time)
      osc.frequency.exponentialRampToValueAtTime(is808 ? 38 : 48, time + (is808 ? 0.22 : 0.12))
      const amp = ctx.createGain(); this.envelope(amp, time, (is808 ? 0.55 : 0.75) * channel.volume / 100, is808 ? 0.48 : 0.2)
      osc.connect(amp); amp.connect(gain); osc.start(time); osc.stop(time + (is808 ? 0.5 : 0.23))
    } else {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer()
      const filter = ctx.createBiquadFilter(); filter.type = 'highpass'
      filter.frequency.value = name.includes('hat') ? 6500 : name.includes('clap') ? 1100 : 1600
      const amp = ctx.createGain(); const duration = name.includes('hat') ? 0.055 : name.includes('clap') ? 0.16 : 0.13
      this.envelope(amp, time, (name.includes('hat') ? 0.22 : 0.38) * channel.volume / 100, duration)
      src.connect(filter); filter.connect(amp); amp.connect(gain); src.start(time); src.stop(time + duration + 0.02)
    }
  }
  startSequencer() {
    if (!this.context || this.enabled) return
    this.enabled = true; this.step = 0; this.nextStepAt = this.context.currentTime + 0.04
    const schedule = () => {
      if (!this.context || !this.enabled) return
      const interval = 60 / this.bpm / 4
      while (this.nextStepAt < this.context.currentTime + 0.12) {
        const current = this.step % 16
        this.channels.forEach(channel => { if (channel.steps[current]) this.trigger(channel, this.nextStepAt) })
        this.onStep?.(current); if (current % 4 === 0) this.onBeat?.(current / 4)
        this.step++; this.nextStepAt += interval
      }
      this.timer = window.setTimeout(schedule, 20)
    }
    schedule()
  }
  startMetronome() { this.startSequencer() }
  stop() {
    this.enabled = false
    if (this.timer !== null) window.clearTimeout(this.timer)
    this.timer = null; this.step = 0; this.onStep?.(-1)
  }
  async loadSample(file: File) {
    const ctx = await this.initialize()
    return ctx.decodeAudioData(await file.arrayBuffer())
  }
  async previewFile(file: File) {
    const ctx = await this.initialize(); const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
    const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(this.master!); source.start()
  }
  async previewChannel(channel: DrumChannel) { await this.initialize(); this.trigger(channel, this.context!.currentTime + 0.01) }
  async previewTone(frequency = 440, duration = 0.45) {
    const context = await this.initialize(); const osc = context.createOscillator(); const gain = context.createGain()
    osc.type = 'triangle'; osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration)
    osc.connect(gain); gain.connect(this.master!); osc.start(); osc.stop(context.currentTime + duration + 0.02)
  }
  dispose() { this.stop(); void this.context?.close(); this.context = null; this.master = null }
}
