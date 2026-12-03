import {loopClipSegment} from './LoopClip'
import {isVocalCleanup,prepareVocalCleanup} from './VocalCleanup'
import {triggerFactoryVoice} from './FactorySamples'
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
  sampleName?: string
}

export type AudioClip={id:string;name:string;buffer:AudioBuffer;start:number;track:number;offset:number;duration:number;gain:number;region?:'playlist';vocalSource?:number}
const usesVocalBus=(clip:AudioClip)=>clip.region!=='playlist'||(Number.isInteger(clip.vocalSource)&&clip.vocalSource!>=0&&clip.vocalSource!<4)
const clipBus=(clip:AudioClip)=>usesVocalBus(clip)?'vocal-'+(clip.region==='playlist'?clip.vocalSource:clip.track):'playlist-'+clip.track
const clipInStem=(clip:AudioClip,stem?:string)=>!stem||clipBus(clip)===stem||(stem==='vocals'&&usesVocalBus(clip))
export class AudioEngine {
 private audioClips:AudioClip[]=[]
 private audioSources=new Set<AudioBufferSourceNode>()
 setAudioClips(c:AudioClip[]){this.audioClips=c}
 private playlistLoop:{startBar:number;endBar:number}|null=null
 setPlaylistLoop(range:{startBar:number;endBar:number}|null){this.playlistLoop=range}
 private playLoopAudio(startBar:number,endBar:number,time:number,secondsPerBeat:number){
  const windowStart=startBar*4,windowEnd=endBar*4;
  for(const clip of this.audioClips){
   const segment=loopClipSegment(clip,windowStart,windowEnd,secondsPerBeat);
   if(segment)this.playClip({...clip,offset:segment.offset,duration:segment.duration},time+segment.delay)
  }
 }
 private patternLength(p:{channels:DrumChannel[];notes:Note[]}){return Math.max(2,p.channels[0]?.steps.length||16,...p.notes.map(n=>n.step+n.length))}
 private audioLength(){return Math.max(1,...this.clips.map(c=>c.bar+Math.ceil(this.patternLength(this.patterns.find(p=>p.id===c.pattern)||{channels:[],notes:[]})/16)),...this.audioClips.map(c=>Math.ceil((c.start+c.duration*this.bpm/60)/4)))}
 private playClip(c:AudioClip,time:number){const ctx=this.context!;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=c.buffer;g.gain.value=c.gain;src.connect(g);g.connect(this.bus(clipBus(c)));this.audioSources.add(src);src.onended=()=>{this.audioSources.delete(src);src.disconnect();g.disconnect()};src.start(time,c.offset,c.duration)}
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
  private automate(step:number,time:number){
   const solo=Object.entries(this.mix).some(([id,s])=>id!=='master'&&s.solo)
   for(const lane of this.lanes){
    if(!lane||!Array.isArray(lane.points)||typeof lane.target!=='string'||typeof lane.parameter!=='string')continue
    let value=valueAt(lane.points,step);if(value===undefined)continue
    if(Number.isFinite(lane.min))value=Math.max(lane.min!,value)
    if(Number.isFinite(lane.max))value=Math.min(lane.max!,value)
    if(lane.target==='master'&&lane.parameter==='output'){this.master?.gain.setTargetAtTime(Math.max(0,Math.min(1,value/100)),time,.014);continue}
    if(lane.parameter==='level'){
     const id=lane.target, isVocalChild=id.startsWith('vocal-'), childSolo=Object.entries(this.mix).some(([k,v])=>k.startsWith('vocal-')&&v.solo)
     if(this.mix[id]?.mute||(id!=='master'&&solo&&!this.mix[id]?.solo&&!(id==='vocals'&&childSolo)&&!(isVocalChild&&this.mix.vocals?.solo)))continue
    }
    if(lane.parameter.startsWith('voice:'))continue
    const bus=lane.target==='master'?this.masterBus:(this.bus(lane.target),this.buses.get(lane.target))
    bus?.automate(lane.parameter,value,time)
   }
  }
  private instrumentAt(step:number):VoiceSettings{
   let result=this.instrument
   const limits={attack:[.001,1],decay:[.01,2],sustain:[0,1],release:[.01,2],cutoff:[100,18000],drive:[0,1]} as const
   for(const lane of this.lanes){
    if(lane?.target!=='keys'||typeof lane.parameter!=='string'||!lane.parameter.startsWith('voice:')||!Array.isArray(lane.points))continue
    const p=lane.parameter.slice(6) as keyof typeof limits
    const limit=Object.hasOwn(limits,p)?limits[p]:null
    if(!limit)continue
    const v=valueAt(lane.points,step);if(v!==undefined)result={...result,[p]:Math.max(limit[0],Math.min(limit[1],v))}
   }
   return result
  }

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
  private cleanupState:'idle'|'loading'|'ready'|'unavailable'='idle'
  vocalCleanupStatus(){return this.cleanupState}
  async initialize() {
    if (!this.context) {
      this.context = new AudioContext()
      const ctx=this.context
      this.tuneState='loading'
      this.initializing=(async()=>{
       this.cleanupState='loading'
       await Promise.all([
        prepareInferno(ctx).then(()=>{this.tuneState='ready'},()=>{this.tuneState='unavailable'}),
        prepareVocalCleanup(ctx).then(()=>{this.cleanupState='ready'},()=>{this.cleanupState='unavailable'}),
       ])
       if(this.context!==ctx)return
       this.master=ctx.createGain();this.master.gain.value=this.masterLevel
       this.masterBus=new MixerBus(ctx,ctx.destination);this.master.connect(this.masterBus.input);this.refreshMix()
      })()
    }
    if (this.context instanceof AudioContext && this.context.state === 'suspended') await this.context.resume()
    await this.initializing
    return this.context as AudioContext
  }
  private prepareSongBuses(clips:AudioClip[], lanes:Lane[], channels:DrumChannel[], patterns:{channels:DrumChannel[]}[]){
   const ids=new Set(['keys',...channels.map(c=>c.id),...patterns.flatMap(p=>p.channels.map(c=>c.id)),...clips.map(clipBus),...lanes.flatMap(l=>typeof l?.target==='string'&&l.target!=='master'?[l.target]:[])])
   for(const id of ids)this.bus(id)
  }
  setBpm(value: number) { this.bpm = Math.max(40, Math.min(300, value)); this.refreshMix() }
  setMasterVolume(value: number) { this.masterLevel=value; if (this.master) this.master.gain.value = value }
  setBeatListener(callback: (beat: number) => void) { this.onBeat = callback }
  setStepListener(callback: (step: number) => void) { this.onStep = callback }
  setChannels(channels: DrumChannel[]) { this.channels = channels }

  private trigger(channel: DrumChannel, time: number) {
    if (!this.context || !this.master || channel.muted) return
    const ctx = this.context
    if (channel.sample) {
      const src = ctx.createBufferSource(); const gain = ctx.createGain()
      src.buffer = channel.sample; gain.gain.value = channel.volume / 100
      src.connect(gain); gain.connect(this.bus(channel.id)); src.start(time); return
    }
    triggerFactoryVoice(ctx,channel,time,this.bus(channel.id))
  }
  startSequencer(fromBeat?:number,minimumSongBars=0) {
    if (!this.context || this.enabled) return
    if(this.song)this.prepareSongBuses(this.audioClips,this.lanes,this.channels,this.patterns)
    const from=Math.max(0,Math.floor(fromBeat??0))
    let first=Boolean(this.song&&fromBeat!==undefined)
    this.enabled=true; this.step=this.song?from*4:0; this.nextStepAt=this.context.currentTime+.04
    const anchor=this.nextStepAt
    const schedule = () => {
      if (!this.context || !this.enabled) return
      const interval = 60 / this.bpm / 4
      while (this.nextStepAt < this.context.currentTime + 0.12) {
        const loop=this.song?this.playlistLoop:null;
        const cycle=loop?(loop.endBar-loop.startBar)*16:Math.max(this.audioLength(),minimumSongBars,Math.floor(from/4)+1)*16;
        const relativeStep=this.song?this.step%cycle:this.step;
        const songStep=relativeStep+(loop?loop.startBar*16:0);
        const current=this.song?songStep%16:this.step%this.patternLength({channels:this.channels,notes:this.notes});
        const bar=Math.floor(songStep/16);
        if(this.song)this.automate(songStep,this.nextStepAt)
        if(this.song&&(first||relativeStep===0)){
          if(first&&relativeStep!==0){
           for(const c of this.audioClips){
            const segment=loopClipSegment(c,songStep/4,(loop?loop.endBar*16:cycle)/4,interval*4)
            if(segment)this.playClip({...c,offset:segment.offset,duration:segment.duration},this.nextStepAt+segment.delay)
           }
          }else if(loop)this.playLoopAudio(loop.startBar,loop.endBar,this.nextStepAt,interval*4);
          else for(const c of this.audioClips)this.playClip(c,this.nextStepAt+c.start*interval*4);
          first=false
        }
        const parts=this.song?this.clips.flatMap(c=>{const p=this.patterns.find(p=>p.id===c.pattern);const local=(bar-c.bar)*16+current;return p&&local>=0&&local<this.patternLength(p)?[{...p,local}]:[]}):[{channels:this.channels,notes:this.notes,local:current}]
        for(const part of parts){
          part.channels.forEach(channel=>{if(channel.steps[part.local])this.trigger(channel,this.nextStepAt)})
          part.notes.filter(n=>n.step===part.local).forEach(n=>this.playNote(n.pitch,(loop?Math.min(n.length,cycle-relativeStep):n.length)*interval,n.velocity,this.nextStepAt,this.song?bar*16+current:undefined))
        }
        this.onBar?.(this.song?bar:-1)
        this.onStep?.(current); if (current % 4 === 0) this.onBeat?.(current / 4)
        this.step++; this.nextStepAt += interval
      }
      this.timer = window.setTimeout(schedule, 20)
    }
    schedule()
    return anchor
  }
  startMetronome() { this.startSequencer() }
  stop() {
    this.enabled = false
    this.master?.gain.cancelScheduledValues(0);if(this.master)this.master.gain.value=this.masterLevel
    this.masterBus?.clearAutomation();for(const b of this.buses.values())b.clearAutomation()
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
  private playNote(pitch: number, duration: number, velocity: number, time: number, musicalStep?:number) {
    if (!this.context || !this.master) return
    voice(this.context,this.bus("keys"),musicalStep===undefined?this.instrument:this.instrumentAt(musicalStep),pitch,duration,velocity,time,this.instrumentSample)
  }
  async previewMidi(pitch:number,velocity:number){const ctx=await this.initialize();this.playNote(pitch,.35,velocity,ctx.currentTime+.01)}
  private computerNotes=new Map<string,{release?:()=>void}>();
  async startComputerNote(code:string,pitch:number){
    if(this.computerNotes.has(code))return;
    const pending:{release?:()=>void}={};this.computerNotes.set(code,pending);
    try{
      const ctx=await this.initialize();
      if(this.computerNotes.get(code)!==pending||!this.master)return;
      pending.release=voice(ctx,this.bus('keys'),this.instrument,pitch,null,80,ctx.currentTime,this.instrumentSample);
    }catch(error){if(this.computerNotes.get(code)===pending)this.computerNotes.delete(code);throw error}
  }
  endComputerNote(code:string){const note=this.computerNotes.get(code);this.computerNotes.delete(code);note?.release?.()}
  releaseComputerNotes(){for(const code of this.computerNotes.keys())this.endComputerNote(code)}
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
    if(Object.values(this.mix).some(strip=>strip.slots?.some(slot=>slot?.enabled&&isVocalCleanup(slot.kind)))) {
     try{await prepareVocalCleanup(ctx)}catch{throw Error('SILENCE / SIBILANCE unavailable during WAV export in this browser. Bypass those inserts or use a browser with AudioWorklet.')}
    }
    e.context=ctx;e.master=ctx.createGain();e.master.gain.value=this.masterLevel;e.masterBus=new MixerBus(ctx,ctx.destination);e.master.connect(e.masterBus.input);e.bpm=this.bpm;e.mix=stem?Object.fromEntries([...new Set([...Object.keys(this.mix),...this.channels.map(c=>c.id),...this.audioClips.map(clipBus),...this.patterns.flatMap(p=>p.channels.map(c=>c.id)),"keys","vocals","vocal-0","vocal-1","vocal-2","vocal-3","master"])].map(id=>[id,{...defaultStrip(),...this.mix[id],solo:false,mute:id!=="master"&&((id!==stem&&!(stem==="vocals"&&id.startsWith("vocal-"))&&!(stem.startsWith("vocal-")&&id==="vocals"))||!!this.mix[id]?.mute)}])):this.mix;e.lanes=this.lanes;e.instrument=this.instrument;e.instrumentSample=this.instrumentSample;e.refreshMix();
    if(this.song)e.prepareSongBuses(this.audioClips,e.lanes,this.channels,this.patterns);
    for(let i=0;i<total;i++){const step=this.song?i%16:i,bar=Math.floor(i/16),t=i*interval;if(this.song)e.automate(i,t);const parts=this.song?this.clips.flatMap(c=>{const p=this.patterns.find(p=>p.id===c.pattern);const local=(bar-c.bar)*16+step;return p&&local>=0&&local<this.patternLength(p)?[{...p,local}]:[]}):[{channels:this.channels,notes:this.notes,local:step}];for(const p of parts){p.channels.forEach(c=>{if((!stem||stem===c.id)&&c.steps[p.local])e.trigger(c,t)});if(!stem||stem==="keys")p.notes.filter(n=>n.step===p.local).forEach(n=>e.playNote(n.pitch,n.length*interval,n.velocity,t,this.song?i:undefined))}}
    if(this.song)for(const c of this.audioClips)if(clipInStem(c,stem))e.playClip(c,c.start*interval*4);
    return ctx.startRendering();
  }
  dispose() { this.releaseComputerNotes(); this.stop(); if(this.context instanceof AudioContext) void this.context.close(); this.context = null; this.master = null; this.buses.clear();this.masterBus=null }
}
