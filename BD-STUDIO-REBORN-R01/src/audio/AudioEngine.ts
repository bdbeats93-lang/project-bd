import {prepareInferno} from './LiveTune'
import {valueAt,type Lane} from './Automation'
import type {SinkContext} from './Devices'
import {voice,defaultVoice,type VoiceSettings} from './Instruments'
import { MixerBus, defaultStrip, type StripSettings } from './Mixer'
import type { Note } from '../PianoRoll'
export type DrumChannel = {
  id: string
  name: string
  volume: number
  muted: boolean
  steps: boolean[]
  sample?: AudioBuffer
}

export type AudioClip={id:string;name:string;buffer:AudioBuffer;start:number;track:number;offset:number;duration:number;gain:number}
export class AudioEngine {
 private audioClips:AudioClip[]=[]
 private audioSources=new Set<AudioBufferSourceNode>()
 setAudioClips(c:AudioClip[]){this.audioClips=c}
 private patternLength(p:{channels:DrumChannel[];notes:Note[]}){return Math.max(2,p.channels[0]?.steps.length||16,...p.notes.map(n=>n.step+n.length))}
 private audioLength(){return Math.max(1,...this.clips.map(c=>c.bar+Math.ceil(this.patternLength(this.patterns.find(p=>p.id===c.pattern)||{channels:[],notes:[]})/16)),...this.audioClips.map(c=>Math.ceil((c.start+c.duration*this.bpm/60)/4)))}
 private playClip(c:AudioClip,time:number){const ctx=this.context!;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=c.buffer;g.gain.value=c.gain;src.connect(g);g.connect(this.bus("vocal-"+c.track));this.audioSources.add(src);src.onended=()=>{this.audioSources.delete(src);src.disconnect();g.disconnect()};src.start(time,c.offset,c.duration)}
  private instrument=defaultVoice
  private instrumentSample?:AudioBuffer
  setInstrument(s:VoiceSettings){this.instrument=s}
  setInstrumentSample(s?:AudioBuffer){this.instrumentSample=s}
  getInstrumentSample(){return this.instrumentSample}
  private buses=new Map<string,MixerBus>()
  private mix:Record<string,StripSettings>={}
  private masterBus:MixerBus|null=null
  private masterLevel=.78
  private lanes:Lane[]=[]
  setAutomation(lanes:Lane[]){this.lanes=lanes}
  private automate(step:number,time:number){for(const lane of this.lanes){const v=valueAt(lane.points,step);if(v===undefined)continue;const bus=lane.target==='master'?this.masterBus:(this.bus(lane.target),this.buses.get(lane.target));if(lane.parameter!=="level"||(!this.mix[lane.target]?.mute&&!(lane.target!=="master"&&Object.entries(this.mix).some(([id,s])=>id!=="master"&&s.solo)&&!this.mix[lane.target]?.solo)))bus?.automate(lane.parameter,v,time)}}
  setMix(mix:Record<string,StripSettings>){this.mix=mix;this.refreshMix()}
  private refreshMix(){const solo=Object.entries(this.mix).some(([id,s])=>id!=='master'&&s.solo);for(const [id,b] of this.buses){const s=this.mix[id]||defaultStrip();b.apply(s,solo&&!s.solo&&!(id==="vocals"&&Object.entries(this.mix).some(([k,v])=>k.startsWith("vocal-")&&v.solo))&&!(id.startsWith("vocal-")&&this.mix.vocals?.solo),this.bpm)}this.masterBus?.apply(this.mix.master||defaultStrip(),false,this.bpm)}
  private bus(id:string):GainNode{let b=this.buses.get(id);if(!b){b=new MixerBus(this.context!,id.startsWith("vocal-")?this.bus("vocals"):this.master!);this.buses.set(id,b);this.refreshMix()}return b.input}
  spectrum(id:string){return (id==='master'?this.masterBus:this.buses.get(id))?.spectrum()||[]}
  slotReduction(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotReduction(index)??0}
  slotPitch(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotPitch(index)??null}
  tempo(){return this.bpm}
  masterWaveform(){return this.masterBus?.waveform()??[]}
  channelPeak(id:string){return (id==='master'?this.masterBus:this.buses.get(id))?.peak()??0}
  private responseContext:OfflineAudioContext|null=null
  eqResponse(id:string,bands:import('./Mixer').EQBand[]){void id;const ctx=this.context??(typeof OfflineAudioContext!=='undefined'?(this.responseContext??=new OfflineAudioContext(1,1,48000)):null);if(!ctx)return Array(180).fill(0) as number[];const f=Float32Array.from({length:180},(_,i)=>20*Math.pow(1000,i/179));const out=Array(180).fill(0) as number[];for(const b of bands){if(!b.enabled)continue;const n=ctx.createBiquadFilter();n.type=b.type;n.frequency.value=Math.min(b.frequency,ctx.sampleRate/2-1);n.gain.value=b.gain;n.Q.value=b.q;const m=new Float32Array(180),p=new Float32Array(180);n.getFrequencyResponse(f,m,p);m.forEach((v,i)=>{if(Number.isFinite(v))out[i]+=20*Math.log10(Math.max(v,1e-8))})}return out}
  meters(){return Object.fromEntries([...Array.from(this.buses,([id,b])=>[id,b.peak()]),['master',this.masterBus?.peak()||0]]) as Record<string,number>}
  private context: BaseAudioContext | null = null
  private master: GainNode | null = null
  private timer: number | null = null
  private nextStepAt = 0
  private step = 0
  private bpm = 130
  private enabled = false
  private notes: Note[] = []
  setNotes(notes: Note[]) { this.notes = notes }
  private song=false
  private patterns: {id:string;channels:DrumChannel[];notes:Note[]}[]=[]
  private clips:{bar:number;pattern:string}[]=[]
  private onBar?:(bar:number)=>void
  setBarListener(fn:(bar:number)=>void){this.onBar=fn}
  setArrangement(song:boolean,patterns:{id:string;channels:DrumChannel[];notes:Note[]}[],clips:{bar:number;pattern:string}[]){this.song=song;this.patterns=patterns;this.clips=clips}
  private channels: DrumChannel[] = []
  private onBeat?: (beat: number) => void
  private onStep?: (step: number) => void

  async selectOutput(id:string){const c=await this.initialize() as SinkContext;if(c.setSinkId)await c.setSinkId(id);else if(id)throw Error("Output selection unsupported; use macOS Sound settings.")}
  deviceInfo(){const c=this.context;return c?`${c.sampleRate} Hz · base latency ${Math.round((c as AudioContext).baseLatency*1000)} ms (not round-trip)` : "Audio inactive"}
  private initializing?:Promise<void>
  private tuneState: 'idle'|'loading'|'ready'|'unavailable'='idle'
  infernoStatus(){return this.tuneState}
  async initialize() {
    if (!this.context) {
      this.context = new AudioContext()
      const ctx=this.context
      this.tuneState='loading'
      this.initializing=(async()=>{
       try{await prepareInferno(ctx);this.tuneState='ready'}catch{this.tuneState='unavailable'}
       if(this.context!==ctx)return
       this.master=ctx.createGain();this.master.gain.value=this.masterLevel
       this.masterBus=new MixerBus(ctx,ctx.destination);this.master.connect(this.masterBus.input);this.refreshMix()
      })()
    }
    if (this.context instanceof AudioContext && this.context.state === 'suspended') await this.context.resume()
    await this.initializing
    return this.context as AudioContext
  }
  setBpm(value: number) { this.bpm = Math.max(40, Math.min(300, value)); this.refreshMix() }
  setMasterVolume(value: number) { this.masterLevel=value; if (this.master) this.master.gain.value = value }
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
      src.connect(gain); gain.connect(this.bus(channel.id)); src.start(time); return
    }
    const gain = ctx.createGain(); gain.gain.value = 1
    gain.connect(this.bus(channel.id))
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
        const current = this.step % (this.song?16:this.patternLength({channels:this.channels,notes:this.notes}))
        const bar=Math.floor(this.step/16)%this.audioLength()
        if(this.song)this.automate(bar*16+current,this.nextStepAt)
        if(this.song&&this.step%(this.audioLength()*16)===0)for(const c of this.audioClips)this.playClip(c,this.nextStepAt+c.start*interval*4);
        const parts=this.song?this.clips.flatMap(c=>{const p=this.patterns.find(p=>p.id===c.pattern);const local=(bar-c.bar)*16+current;return p&&local>=0&&local<this.patternLength(p)?[{...p,local}]:[]}):[{channels:this.channels,notes:this.notes,local:current}]
        for(const part of parts){
          part.channels.forEach(channel=>{if(channel.steps[part.local])this.trigger(channel,this.nextStepAt)})
          part.notes.filter(n=>n.step===part.local).forEach(n=>this.playNote(n.pitch,n.length*interval,n.velocity,this.nextStepAt))
        }
        this.onBar?.(this.song?bar:-1)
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
    for(const s of this.audioSources){try{s.stop()}catch{}}this.audioSources.clear()
    if (this.timer !== null) window.clearTimeout(this.timer)
    this.refreshMix(); this.timer = null; this.step = 0; this.onStep?.(-1); this.onBar?.(-1)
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
  private playNote(pitch: number, duration: number, velocity: number, time: number) {
    if (!this.context || !this.master) return
    voice(this.context,this.bus("keys"),this.instrument,pitch,duration,velocity,time,this.instrumentSample)
  }
  async previewMidi(pitch:number,velocity:number){const ctx=await this.initialize();this.playNote(pitch,.35,velocity,ctx.currentTime+.01)}
  async previewNote(pitch: number) { const ctx = await this.initialize(); this.playNote(pitch,.3,80,ctx.currentTime+.01) }
  async previewTone(frequency = 440, duration = 0.45) {
    const context = await this.initialize(); const osc = context.createOscillator(); const gain = context.createGain()
    osc.type = 'triangle'; osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration)
    osc.connect(gain); gain.connect(this.master!); osc.start(); osc.stop(context.currentTime + duration + 0.02)
  }
  async previewInferno(channel:string){
    const ctx=await this.initialize(),start=ctx.currentTime+.03,span=2.3
    const osc=ctx.createOscillator(),amp=ctx.createGain(),vibrato=ctx.createOscillator(),depth=ctx.createGain()
    osc.type='triangle';osc.frequency.setValueAtTime(218,start);osc.frequency.setValueAtTime(252,start+.8);osc.frequency.setValueAtTime(290,start+1.55)
    vibrato.frequency.value=5.1;depth.gain.value=1.5;vibrato.connect(depth).connect(osc.frequency)
    amp.gain.setValueAtTime(0,start);amp.gain.linearRampToValueAtTime(.09,start+.04);amp.gain.setValueAtTime(.09,start+span-.08);amp.gain.linearRampToValueAtTime(0,start+span)
    osc.connect(amp).connect(channel==='master'?this.masterBus!.input:this.bus(channel))
    osc.onended=()=>{osc.disconnect();amp.disconnect();vibrato.disconnect();depth.disconnect()}
    osc.start(start);vibrato.start(start);osc.stop(start+span);vibrato.stop(start+span)
  }
  async renderWav(rate=44100,tail=3,stem?:string){
    const interval=60/this.bpm/4,total=this.song?this.audioLength()*16:this.patternLength({channels:this.channels,notes:this.notes});
    const ctx=new OfflineAudioContext(2,Math.ceil((total*interval+tail)*rate),rate),e=new AudioEngine();
    if(Object.values(this.mix).some(strip=>strip.slots?.some(slot=>slot?.kind==='tune'&&slot.enabled&&slot.amount>0))) {
     try{await prepareInferno(ctx)}catch{throw Error('INFERNO is not available during export in this browser. Bypass its inserts or try Chromium.') }
    }
    e.context=ctx;e.master=ctx.createGain();e.master.gain.value=this.masterLevel;e.masterBus=new MixerBus(ctx,ctx.destination);e.master.connect(e.masterBus.input);e.bpm=this.bpm;e.mix=stem?Object.fromEntries([...new Set([...Object.keys(this.mix),...this.channels.map(c=>c.id),...this.patterns.flatMap(p=>p.channels.map(c=>c.id)),"keys","vocals","vocal-0","vocal-1","vocal-2","vocal-3","master"])].map(id=>[id,{...defaultStrip(),...this.mix[id],solo:false,mute:id!=="master"&&((id!==stem&&!(stem==="vocals"&&id.startsWith("vocal-"))&&!(stem.startsWith("vocal-")&&id==="vocals"))||!!this.mix[id]?.mute)}])):this.mix;e.lanes=this.lanes;e.instrument=this.instrument;e.instrumentSample=this.instrumentSample;e.refreshMix();
    for(let i=0;i<total;i++){const step=this.song?i%16:i,bar=Math.floor(i/16),t=i*interval;if(this.song)e.automate(i,t);const parts=this.song?this.clips.flatMap(c=>{const p=this.patterns.find(p=>p.id===c.pattern);const local=(bar-c.bar)*16+step;return p&&local>=0&&local<this.patternLength(p)?[{...p,local}]:[]}):[{channels:this.channels,notes:this.notes,local:step}];for(const p of parts){p.channels.forEach(c=>{if((!stem||stem===c.id)&&c.steps[p.local])e.trigger(c,t)});if(!stem||stem==="keys")p.notes.filter(n=>n.step===p.local).forEach(n=>e.playNote(n.pitch,n.length*interval,n.velocity,t))}}
    if(this.song)for(const c of this.audioClips)if(!stem||stem==="vocals"||stem==="vocal-"+c.track)e.playClip(c,c.start*interval*4);
    return ctx.startRendering();
  }
  dispose() { this.stop(); if(this.context instanceof AudioContext) void this.context.close(); this.context = null; this.master = null; this.buses.clear();this.masterBus=null }
}
