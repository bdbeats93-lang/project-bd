import {bdVintageRoomTail} from './BDVintageRoom'
import {MasterClipMonitor} from './ClipMonitor'
import type {VocalWaveMetadata} from './VocalWaveEdits'
import {infernoSpatialTail} from './InfernoSpatial';
import {notePitchWindow,resolveNoteGlides,type NotePitchEnvelope} from './NoteGlide'
import {defaultClipMixerDestination,effectiveClipMixerDestination,playlistMixerDestination} from './ClipMixerDestination'
import {MASTER_PITCH_LATENCY,createMasterPitch,masterSemitones,type MasterPitchStatus} from './MasterPitch'
import {clipEffectBuffer,clipPan,type ClipSampleEffects} from './ClipEffects'
import {auditionMixerRoutes,compileMixerRoutes} from './MixerRoutes'
import {midiReceivers} from './MidiRoutes'
import {bassKnobs} from './Subforge'
import {channelTrapVoice,findTrapPatch,voiceKnobs,type TrapVoiceOverrides} from './TrapBank'
import {hasPitchStretch,prepareStretch,readyStretch} from './PitchStretch'
import {createPatternTimeline,patternSteps,type PatternClip,type TimelinePattern} from './PatternTimeline'
import {holdPitchedSample,pitchedSampleBuffer,playPitchedSample,preparePitchedSample,type PitchedSampleSettings} from './PitchedSample'
import {loopClipSegment} from './LoopClip'
import {isVocalCleanup,prepareVocalCleanup} from './VocalCleanup'
import {triggerFactoryVoice} from './FactorySamples'
import {prepareInferno} from './LiveTune'
import {valueAt,type Lane} from './Automation'
import type {SinkContext} from './Devices'
import {voice,defaultVoice,type VoiceSettings} from './Instruments'
import { MixerBus, defaultStrip, type StripSettings } from './Mixer'
import type { Note } from '../PianoRoll'
export type DrumChannel = PitchedSampleSettings & {
  id: string
  name: string
  volume: number
  pan?: number
  muted: boolean
  steps: boolean[]
  stepVelocity?: number[]
  midiReceiveFrom?: string
  rackColor?: string
  rackIcon?: 'none'|'drum'|'piano'|'audio'|'mic'|'disc'|'synth'
  sample?: AudioBuffer
  sampleName?: string
  nativeVst?: true
  instrumentPresetId?: string
  instrumentVoice?: TrapVoiceOverrides
}

export type AudioClip={id:string;name:string;buffer:AudioBuffer;start:number;track:number;offset:number;duration:number;gain:number;region?:'playlist';vocalSource?:number;mixerDestination?:string;playbackRate?:number;muted?:boolean;preservePitch?:boolean;sourceBpm?:number;syncTempoBpm?:number;pan?:number;sampleEffects?:ClipSampleEffects;originalVocalBuffer?:AudioBuffer;vocalWave?:VocalWaveMetadata}
type RackStage={id:string;pattern:string|null;gain:GainNode;pan:StereoPannerNode;output:GainNode;volume:number;balance:number;pannerActive:boolean}
import {scheduleRackVst,scheduleVstLive,stopVstTransport} from '../VstLivePreview'

export class AudioEngine {
 private audioClips:AudioClip[]=[]
 private audioSources=new Set<AudioBufferSourceNode>()
 private activeClipGains=new Map<string,Set<GainNode>>()
 private activeClipRoutes=new Map<string,Set<{node:AudioNode;target:GainNode}>>()
 private clipDestinations=new Set<string>()
 private directMasterClipInput?:GainNode
 private clipGainPreview=new Map<string,number>()
 private preparedAudio=new Map<AudioClip,AudioBuffer>()
 private applyClipGain(id:string,gain:number){
  const at=this.context?.currentTime??0;
  for(const node of this.activeClipGains.get(id)??[])node.gain.setTargetAtTime(gain,at,.008);
 }
 previewClipGain(id:string,gain?:number){
  if(gain!==undefined){this.clipGainPreview.set(id,gain);this.applyClipGain(id,gain);return}
  this.clipGainPreview.delete(id);
  const clip=this.audioClips.find(c=>c.id===id);
  if(clip)this.applyClipGain(id,clip.gain);
 }
 setAudioClips(c:AudioClip[]){
  if(c===this.audioClips)return
  const previous=new Map(this.audioClips.map(item=>[item.id,item.gain]));
  const routingChanged=c.length!==this.audioClips.length||c.some((clip,i)=>!this.audioClips[i]||defaultClipMixerDestination(clip)!==defaultClipMixerDestination(this.audioClips[i])||clip.mixerDestination!==this.audioClips[i]?.mixerDestination);
  this.audioClips=c;if(routingChanged)this.refreshMix();for(const old of this.preparedAudio.keys())if(!c.includes(old))this.preparedAudio.delete(old);
  for(const clip of c)if(clip.gain!==previous.get(clip.id)){this.clipGainPreview.delete(clip.id);this.applyClipGain(clip.id,clip.gain)}
  for(const id of this.clipGainPreview.keys())if(!c.some(clip=>clip.id===id))this.clipGainPreview.delete(id);
 }
 async preparePlaylistAudio(force=false){
  if(!this.song&&!force)return
  for(const clip of this.audioClips)if(!clip.muted&&hasPitchStretch(clip)){
   if(this.preparedAudio.has(clip))continue
   const result=await prepareStretch(clip)
   if(result&&this.audioClips.includes(clip))this.preparedAudio.set(clip,result)
  }
 }
 private playbackClip(clip:AudioClip,rendered?:AudioBuffer){
  if(clip.muted)return null
  if(!hasPitchStretch(clip)){
   const buffer=clipEffectBuffer(clip.buffer,clip.sampleEffects)
   return buffer===clip.buffer?clip:{...clip,buffer}
  }
  const buffer=rendered??this.preparedAudio.get(clip)??readyStretch(clip)
  return buffer?{...clip,buffer:clipEffectBuffer(buffer,clip.sampleEffects),offset:0,duration:buffer.duration,playbackRate:1,preservePitch:false}:null
 }
 private playlistLoop:{startBar:number;endBar:number}|null=null
 setPlaylistLoop(range:{startBar:number;endBar:number}|null){this.playlistLoop=range}
 private playLoopAudio(startBar:number,endBar:number,time:number,secondsPerBeat:number){
  const windowStart=startBar*4,windowEnd=endBar*4;
  for(const original of this.audioClips){
   const clip=this.playbackClip(original);if(!clip)continue
   const segment=loopClipSegment(clip,windowStart,windowEnd,secondsPerBeat);
   if(segment)this.playClip({...clip,offset:segment.offset,duration:segment.duration},time+segment.delay)
  }
 }
 private patternLength(p:Pick<TimelinePattern,'channels'|'notes'>){return patternSteps(p)}
 private timeline=createPatternTimeline([],[])
 private audioLength(){return Math.max(this.timeline.bars,...this.audioClips.map(c=>Math.ceil((c.start+c.duration*this.bpm/60)/4)))}
 private clipTarget(clip:AudioClip):GainNode{
  const id=effectiveClipMixerDestination(clip,this.clipDestinations)
  if(id!=='master')return this.bus(id)
  if(!this.directMasterClipInput){
   this.directMasterClipInput=this.context!.createGain();this.directMasterClipInput.connect(this.master!)
   this.directMasterClipInput.gain.value=this.directMasterClipsAudible?1:0
  }
  return this.directMasterClipInput
 }
 private directMasterClipsAudible=true
 private refreshActiveClipRoutes(){
  if(!this.activeClipRoutes.size)return
  for(const clip of this.audioClips){
   const links=this.activeClipRoutes.get(clip.id)
   if(!links?.size)continue
   const target=this.clipTarget(clip)
   for(const link of links)if(link.target!==target){
    link.node.disconnect(link.target);link.node.connect(target);link.target=target
   }
  }
 }
 private playClip(c:AudioClip,time:number){
  if(c.muted)return
  const ctx=this.context!,src=ctx.createBufferSource(),g=ctx.createGain(),rate=Math.max(.125,Math.min(8,c.playbackRate??1)),sourceLength=Math.min(c.buffer.duration-c.offset,c.duration*rate)
  if(sourceLength<=0)return
  src.buffer=c.buffer;src.playbackRate.value=rate;g.gain.value=this.clipGainPreview.get(c.id)??c.gain;src.connect(g);
  const pan=clipPan(c.pan),panner=pan?ctx.createStereoPanner():undefined;
  if(panner){panner.pan.value=pan/100;g.connect(panner)}
  const node=panner??g,target=this.clipTarget(c),link={node,target}
  node.connect(target)
  const links=this.activeClipRoutes.get(c.id)??new Set();links.add(link);this.activeClipRoutes.set(c.id,links)
  this.audioSources.add(src);
  const gains=this.activeClipGains.get(c.id)??new Set<GainNode>();
  gains.add(g);this.activeClipGains.set(c.id,gains);
  src.onended=()=>{this.audioSources.delete(src);gains.delete(g);links.delete(link);if(!links.size&&this.activeClipRoutes.get(c.id)===links)this.activeClipRoutes.delete(c.id);if(!gains.size&&this.activeClipGains.get(c.id)===gains)this.activeClipGains.delete(c.id);src.disconnect();g.disconnect();panner?.disconnect()}
  src.start(time,c.offset,sourceLength)
 }

  private instrument=defaultVoice
  private instrumentSample?:AudioBuffer
  setInstrument(s:VoiceSettings){this.instrument=s}
  setInstrumentSample(s?:AudioBuffer){this.instrumentSample=s}
  getInstrumentSample(){return this.instrumentSample}
  private buses=new Map<string,MixerBus>()
  private mix:Record<string,StripSettings>={}
  private masterBus:MixerBus|null=null
  private sends=new Map<string,Map<string,GainNode>>()
  private mixerAudible=new Set<string>()
  private renderStem?:string
  private masterLevel=.78
  private lanes:Lane[]=[]
  setAutomation(lanes:Lane[]){
   const now=this.context?.currentTime??0
   for(const rack of this.rackStages.values()){
    for(const [key,param,base] of [['rack:volume',rack.gain.gain,rack.volume],['rack:pan',rack.pan.pan,rack.balance]] as const){
     if(this.lanes.some(l=>l?.target===rack.id&&l.parameter===key)&&!lanes.some(l=>l?.target===rack.id&&l.parameter===key)){
      param.cancelScheduledValues(now);param.setTargetAtTime(base,now,.014)
     }
    }
   }
   this.lanes=lanes
   for(const rack of this.rackStages.values())this.wireRackPan(rack)
  }
  private automate(step:number,time:number){
   for(const lane of this.lanes){
    if(!lane||!Array.isArray(lane.points)||typeof lane.target!=='string'||typeof lane.parameter!=='string')continue
    let value=valueAt(lane.points,step);if(value===undefined)continue
    if(Number.isFinite(lane.min))value=Math.max(lane.min!,value)
    if(Number.isFinite(lane.max))value=Math.min(lane.max!,value)
    if(lane.target==='master'&&lane.parameter==='output'){this.master?.gain.setTargetAtTime(Math.max(0,Math.min(1,value/100)),time,.014);continue}
    if(lane.parameter==='rack:volume'||lane.parameter==='rack:pan'){
     for(const rack of this.rackStages.values()){
      if(rack.id!==lane.target||rack.pattern===null)continue
      if(lane.parameter==='rack:volume')rack.gain.gain.setTargetAtTime(Math.max(0,Math.min(1,value/100)),time,.014)
      else rack.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,value/100)),time,.014)
     }
     continue
    }
    if(lane.parameter==='level'){
     if(this.mix[lane.target]?.mute)continue
     if(lane.target!=='master'){this.bus(lane.target);if(!this.mixerAudible.has(lane.target))continue}
    }
    if(lane.parameter.startsWith('voice:'))continue
    const bus=lane.target==='master'?this.masterBus:(this.bus(lane.target),this.buses.get(lane.target))
    bus?.automate(lane.parameter,value,time)
   }
  }
  private instrumentAt(step:number,target='keys',base=this.instrument):VoiceSettings{
   let result=base
   for(const lane of this.lanes){
    if(lane?.target!==target||typeof lane.parameter!=='string'||!lane.parameter.startsWith('voice:')||!Array.isArray(lane.points))continue
    const key=lane.parameter.slice(6),knob=voiceKnobs.find(([p])=>p===key)??(base.instrument==='BD 808 LAB'?bassKnobs.find(([p])=>p===key):undefined)
    if(!knob)continue
    const [p,min,max]=knob,v=valueAt(lane.points,step);if(v!==undefined)result={...result,[p]:Math.max(min,Math.min(max,v))}
   }
   return result
  }

  setMix(mix:Record<string,StripSettings>){this.mix=mix;this.refreshMix()}
  private makeMixerBus(id:string){
   let bus=this.buses.get(id)
   if(!bus){bus=new MixerBus(this.context!);this.buses.set(id,bus)}
   return bus
  }
  private refreshMix(){
   const ctx=this.context,master=this.master
   if(!ctx||!master)return
   const compiled=compileMixerRoutes(this.mix,[...this.channels.map(c=>c.id),...this.patterns.flatMap(p=>p.channels.map(c=>c.id)),...this.audioClips.map(defaultClipMixerDestination),...this.audioClips.flatMap(c=>c.region==='playlist'&&playlistMixerDestination(c.mixerDestination)?[c.mixerDestination]:[])])
   this.clipDestinations=new Set(Object.keys(compiled))
   // Retired runtime buses still retain their AudioNodes while scheduled notes finish,
   // but they are not valid send destinations unless their insert definition still exists.
   const focus=this.renderStem&&this.renderStem!=='master'?[this.renderStem]:this.renderStem?[]:Object.keys(compiled).filter(id=>id!=='master'&&this.mix[id]?.solo)
   const {graph,audible,inputs}=auditionMixerRoutes(compiled,focus)
   this.mixerAudible=audible
   this.directMasterClipsAudible=focus.length===0
   if(this.directMasterClipInput){
    const value=this.directMasterClipsAudible?1:0
    if(ctx instanceof OfflineAudioContext)this.directMasterClipInput.gain.setValueAtTime(value,ctx.currentTime)
    else this.directMasterClipInput.gain.setTargetAtTime(value,ctx.currentTime,.015)
   }
   // First remove every retired connection so rewiring cannot create even a transient cycle.
   for(const [id,destinations] of this.sends){
    const from=this.buses.get(id)
    for(const [dest,send] of destinations)if(!(graph[id]?.[dest]>0)){
     from?.meter.disconnect(send);send.disconnect();destinations.delete(dest)
    }
    if(!destinations.size)this.sends.delete(id)
   }
   const pending=[...this.buses.keys()],seen=new Set<string>()
   while(pending.length){
    const id=pending.pop()!
    if(seen.has(id))continue
    seen.add(id)
    const bus=this.buses.get(id)!
    const destinations=this.sends.get(id)??new Map<string,GainNode>()
    for(const [dest,amount] of Object.entries(graph[id]??{})){
     if(amount<=0)continue
     let send=destinations.get(dest)
     if(!send){
      const target=dest==='master'?master:this.makeMixerBus(dest).input
      if(dest!=='master')pending.push(dest)
      send=ctx.createGain();send.gain.value=amount/100
      bus.meter.connect(send);send.connect(target);destinations.set(dest,send)
     }else{
      const now=ctx.currentTime
      send.gain.cancelScheduledValues(now)
      if(ctx instanceof OfflineAudioContext)send.gain.setValueAtTime(amount/100,now)
      else send.gain.setTargetAtTime(amount/100,now,.015)
     }
    }
    if(destinations.size)this.sends.set(id,destinations)
    const direct=inputs.has(id)?1:0
    if(ctx instanceof OfflineAudioContext)bus.source.gain.setValueAtTime(direct,ctx.currentTime)
    else bus.source.gain.setTargetAtTime(direct,ctx.currentTime,.015)
    bus.apply(this.mix[id]||defaultStrip(),!audible.has(id),this.bpm)
   }
   this.masterBus?.apply(this.mix.master||defaultStrip(),false,this.bpm)
   this.refreshActiveClipRoutes()
  }
  private bus(id:string):GainNode{
   if(id==='master')return this.master!
   const existing=this.buses.get(id)
   if(existing)return existing.source
   const newBus=this.makeMixerBus(id)
   this.refreshMix()
   return newBus.source
  }
  private rackStages=new Map<string,RackStage>()
  private wireRackPan(rack:RackStage){
   const active=rack.balance!==0||rack.pattern!==null&&this.lanes.some(l=>l?.target===rack.id&&l.parameter==='rack:pan'&&l.points?.length)
   if(active===rack.pannerActive)return
   rack.gain.disconnect()
   rack.gain.connect(active?rack.pan:rack.output)
   rack.pannerActive=active
  }
  private rackLevels(channel:DrumChannel){
   return {volume:Number.isFinite(channel.volume)?Math.max(0,Math.min(1,channel.volume/100)):0.8,
    balance:Number.isFinite(channel.pan)?Math.max(-1,Math.min(1,channel.pan!/100)):0}
  }
  private rackInput(channel:DrumChannel,pattern:string|null=null){
   const key=JSON.stringify([pattern,channel.id])
   const match=this.rackStages.get(key);if(match)return match.gain
   const ctx=this.context!,gain=ctx.createGain(),pan=ctx.createStereoPanner()
   const levels=this.rackLevels(channel)
   const output=this.bus(channel.id)
   gain.gain.value=levels.volume;pan.pan.value=levels.balance
   // Leave mono/stereo untouched at center for pre-Rack sessions. The Mixer has
   // its own panner farther downstream, after its inserts and dynamics.
   gain.connect(output);pan.connect(output)
   const rack={id:channel.id,pattern,gain,pan,output,pannerActive:false,...levels}
   this.rackStages.set(key,rack)
   this.wireRackPan(rack)
   return gain
  }
  private refreshRack(patterns=this.patterns,channels=this.channels){
   const now=this.context?.currentTime??0
   for(const [key,rack] of this.rackStages){
    const channel=(rack.pattern===null?channels:patterns.find(p=>p.id===rack.pattern)?.channels)?.find(c=>c.id===rack.id)
    if(!channel){rack.gain.disconnect();rack.pan.disconnect();this.rackStages.delete(key);continue}
    const levels=this.rackLevels(channel)
    if(rack.volume!==levels.volume){rack.volume=levels.volume;if(!this.enabled||rack.pattern===null||!this.lanes.some(l=>l?.target===rack.id&&l.parameter==='rack:volume'))rack.gain.gain.setTargetAtTime(rack.volume,now,.014)}
    if(rack.balance!==levels.balance){rack.balance=levels.balance;if(!this.enabled||rack.pattern===null||!this.lanes.some(l=>l?.target===rack.id&&l.parameter==='rack:pan'))rack.pan.pan.setTargetAtTime(rack.balance,now,.014);this.wireRackPan(rack)}
   }
  }
  spectrum(id:string){return (id==='master'?this.masterBus:this.buses.get(id))?.spectrum()||[]}
  slotSignal(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.readSlotSignal(index)}
  releaseSlotSignal(id:string,index:number){(id==='master'?this.masterBus:this.buses.get(id))?.releaseSlotSignal(index)}
  slotReduction(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotReduction(index)??0}
  slotPitch(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotPitch(index)??null}
  infernoAutoKey(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.infernoAutoKey(index)??null}
  resetInfernoAutoKey(id:string,index:number){(id==='master'?this.masterBus:this.buses.get(id))?.resetInfernoAutoKey(index)}
  slotInfernoEq(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotInfernoEq(index)??null}
  slotBDProEq(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotBDProEq(index)??null}
  slotBDProFilter(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotBDProFilter(index)??null}
  slotBDGraphic(id:string,index:number){return (id==='master'?this.masterBus:this.buses.get(id))?.slotBDGraphic(index)??null}
  tempo(){return this.bpm}
  masterWaveform(){return this.masterBus?.waveform()??[]}
  private voiceWaveforms=new WeakMap<AnalyserNode,Float32Array<ArrayBuffer>>()
  channelWaveform(id:string){
   const meter=(id==='master'?this.masterBus:this.buses.get(id))?.meter
   if(!meter)return []
   let data=this.voiceWaveforms.get(meter)
   if(!data||data.length!==meter.fftSize){data=new Float32Array(meter.fftSize);this.voiceWaveforms.set(meter,data)}
   meter.getFloatTimeDomainData(data)
   return Array.from({length:160},(_,i)=>data[Math.floor(i*(data.length-1)/159)])
  }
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
  private noteGlides=resolveNoteGlides([])
  setNotes(notes: Note[]) { this.notes = notes;this.noteGlides=resolveNoteGlides(notes) }
  private song=false
  private patterns:TimelinePattern[]=[]
  private clips:PatternClip[]=[]
  private onBar?:(bar:number)=>void
  setBarListener(fn:(bar:number)=>void){this.onBar=fn}
  setArrangement(song:boolean,patterns:TimelinePattern[],clips:PatternClip[]){
   this.song=song
   if(this.patterns!==patterns||this.clips!==clips){this.patterns=patterns;this.clips=clips;this.timeline=createPatternTimeline(patterns,clips);this.refreshRack();this.refreshMix()}
  }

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
  private pitchValue=0
  private pitchStatus:MasterPitchStatus='idle'
  private pitchListener?: (status:MasterPitchStatus)=>void
  private pitchOutput?:GainNode
  private speakerOutput?:GainNode
  private clipMonitor=new MasterClipMonitor()
  masterClipReading(){return this.clipMonitor.read()}
  clearMasterClipReading(){this.clipMonitor.reset()}
  private pitchNode?:AudioWorkletNode
  private pitchLoading?:Promise<void>
  private pitchConnected=false
  setMasterPitchListener(listener?: (status:MasterPitchStatus)=>void){this.pitchListener=listener;listener?.(this.pitchStatus)}
  private reportMasterPitch(status:MasterPitchStatus){this.pitchStatus=status;this.pitchListener?.(status)}
  setMasterPitch(value:number){
   this.pitchValue=masterSemitones(value)
   if(this.pitchNode)this.syncMasterPitch()
   else if(this.pitchValue&&this.context&&this.pitchOutput)void this.loadMasterPitch(this.context)
  }
  private syncMasterPitch(){
   const node=this.pitchNode,output=this.pitchOutput,end=this.speakerOutput
   if(!node||!output||!end)return
   if(this.pitchValue){
    node.parameters.get('semitones')!.value=this.pitchValue
    if(!this.pitchConnected){node.port.postMessage('clear');output.disconnect(end);output.connect(node);this.pitchConnected=true}
   }else if(this.pitchConnected){output.disconnect(node);output.connect(end);node.port.postMessage('clear');this.pitchConnected=false}
  }
  private loadMasterPitch(ctx:BaseAudioContext){
   if(this.pitchLoading||this.pitchStatus==='unavailable')return this.pitchLoading
   this.reportMasterPitch('loading')
   this.pitchLoading=createMasterPitch(ctx,this.pitchValue).then(node=>{
    if(this.context!==ctx||!this.speakerOutput){node.port.close();return}
    const end=this.speakerOutput
    this.pitchNode=node;node.connect(end)
    node.onprocessorerror=()=>{
     if(this.context!==ctx||this.pitchNode!==node)return
     if(this.pitchConnected&&this.pitchOutput){this.pitchOutput.disconnect(node);this.pitchOutput.connect(end)}
     node.disconnect();node.port.close();this.pitchConnected=false;this.pitchNode=undefined;this.reportMasterPitch('unavailable')
    }
    this.syncMasterPitch();this.reportMasterPitch('ready')
   }).catch(()=>{if(this.context===ctx)this.reportMasterPitch('unavailable')})
   return this.pitchLoading
  }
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
       this.speakerOutput=ctx.createGain();this.speakerOutput.connect(ctx.destination)
       this.pitchOutput=ctx.createGain();this.pitchOutput.connect(this.speakerOutput)
       void this.clipMonitor.connect(ctx,this.speakerOutput)
       this.masterBus=new MixerBus(ctx,this.pitchOutput);this.master.connect(this.masterBus.input);this.refreshMix()
       if(this.pitchValue)await this.loadMasterPitch(ctx)
      })()
    }
    if (this.context instanceof AudioContext && this.context.state === 'suspended') await this.context.resume()
    await this.initializing
    return this.context as AudioContext
  }
  private prepareSongBuses(clips:AudioClip[], lanes:Lane[], channels:DrumChannel[], patterns:TimelinePattern[],patternClips:PatternClip[]){
   const ids=new Set(['keys',...channels.map(c=>c.id),...patterns.flatMap(p=>p.channels.map(c=>c.id)),...clips.map(clip=>effectiveClipMixerDestination(clip,this.clipDestinations)),...lanes.flatMap(l=>typeof l?.target==='string'&&l.target!=='master'?[l.target]:[])])
   for(const id of ids)this.bus(id)
   const used=new Set(patternClips.map(clip=>clip.pattern))
   for(const p of patterns)if(used.has(p.id))for(const channel of p.channels)this.rackInput(channel,p.id)
  }
  setBpm(value: number) { this.bpm = Math.max(40, Math.min(300, value)); this.refreshMix() }
  setMasterVolume(value: number) { this.masterLevel=value; if (this.master) this.master.gain.value = value }
  setBeatListener(callback: (beat: number) => void) { this.onBeat = callback }
  setStepListener(callback: (step: number) => void) { this.onStep = callback }
  setChannels(channels: DrumChannel[]) { this.channels = channels;this.refreshRack();this.refreshMix() }

  private trigger(channel: DrumChannel, time: number, songStep?:number, sourceStep?:number,pattern:string|null=null,scale?:number) {
    if (!this.context || !this.master || channel.muted) return
    const stored=sourceStep===undefined?undefined:channel.stepVelocity?.[sourceStep]
    const velocity=100*(scale??(typeof stored==='number'&&Number.isFinite(stored)?Math.min(100,Math.max(1,stored))/100:1))
    if(channel.nativeVst){scheduleRackVst(this,channel.id,60,.23,velocity,time,this.rackInput(channel,pattern));return}
    const ctx = this.context,output=this.transportOutput(this.rackInput(channel,pattern))
    if (channel.sample) {
      const src = ctx.createBufferSource(); const gain = ctx.createGain()
      src.buffer = channel.sample; gain.gain.value = velocity / 100
      src.connect(gain); gain.connect(output); if(this.schedulingTransport){this.audioSources.add(src);src.addEventListener('ended',()=>this.audioSources.delete(src),{once:true})} src.start(time); return
    }
    const patch=channelTrapVoice(channel.instrumentPresetId,channel.instrumentVoice)
    if(patch){voice(ctx,output,songStep===undefined?patch:this.instrumentAt(songStep,channel.id,patch),60,.28,velocity,time);return}
    triggerFactoryVoice(ctx,{...channel,name:typeof channel.factorySoundName==='string'?channel.factorySoundName:channel.name,volume:velocity},time,output)
  }
  private pitchedChannels(){
   const sets=[{channels:this.channels,notes:this.notes},...this.patterns]
   return sets.flatMap(p=>{const ids=new Set(p.notes.filter(n=>!n.muted).flatMap(n=>n.channelId?[n.channelId,...midiReceivers(p.channels,n.channelId).map(c=>c.id)]:[]));return p.channels.filter(c=>ids.has(c.id))})
  }
  async preparePianoRollPlayback(){await this.preparePitchedSamples(this.pitchedChannels())}
  async openVstLivePort(channel?:DrumChannel){
    const ctx=await this.initialize()
    return {ctx,bus:channel?this.rackInput(channel):this.bus('keys')}
  }
  vstTransportOutput(output:AudioNode){return this.transportOutput(output)}
  isVstTransportScheduling(){return this.schedulingTransport}
  isVstSongMode(){return this.song}
  private transportPoints:{at:number;step:number;interval:number}[]=[]
  private schedulingTransport=false
  private transportGates=new Map<AudioNode,GainNode>()
  private transportOutput(output:AudioNode):AudioNode{
    if(!this.schedulingTransport||!this.context)return output
    let gate=this.transportGates.get(output)
    if(!gate){gate=this.context.createGain();gate.connect(output);this.transportGates.set(output,gate)}
    return gate
  }
  getSequencerBeat():number|null{
    if(!this.enabled||!this.context||!this.transportPoints.length)return null
    const now=this.context.currentTime
    while(this.transportPoints.length>1&&this.transportPoints[1].at<=now)this.transportPoints.shift()
    const {at,step,interval}=this.transportPoints[0]
    return (step+Math.max(0,now-at)/interval)/4
  }
  startSequencer(fromBeat?:number,minimumSongBars=0) {
    if (!this.context || this.enabled) return
    if(this.song)this.prepareSongBuses(this.audioClips,this.lanes,this.channels,this.patterns,this.clips)
    const loop=this.song?this.playlistLoop:null
    const requested=Math.max(0,Number.isFinite(fromBeat)?fromBeat!*4:0)
    const loopStart=(loop?.startBar??0)*16
    const from=this.song?(loop&&(requested<loopStart||requested>=loop.endBar*16)?loopStart:requested):requested%this.patternLength({channels:this.channels,notes:this.notes})
    this.enabled=true;this.step=Math.floor(from);this.nextStepAt=this.context.currentTime+.04
    const anchor=this.nextStepAt
    const initialInterval=60/this.bpm/4
    this.transportPoints=[{at:anchor,step:from,interval:initialInterval}]
    let first=true
    const schedule = () => {
      if (!this.context || !this.enabled) return
      const interval = 60 / this.bpm / 4
      while (this.nextStepAt < this.context.currentTime + 0.12) {
        const cycle=loop?(loop.endBar-loop.startBar)*16:this.song?Math.max(this.audioLength(),minimumSongBars,Math.floor(from/16)+1)*16:this.patternLength({channels:this.channels,notes:this.notes})
        const relativeStep=(this.step-loopStart)%cycle, songStep=relativeStep+loopStart
        const current=this.song?songStep%16:relativeStep
        const fraction=first?from-Math.floor(from):0, position=songStep+fraction
        const at=this.nextStepAt, gridAt=at-fraction*interval
        this.transportPoints.push({at,step:position,interval})
        const now=this.context.currentTime
        while(this.transportPoints.length>1&&this.transportPoints[1].at<=now)this.transportPoints.shift()
        if(this.song)this.automate(position,at)
        if(this.song&&(first||relativeStep===0)){
          const end=loop?loop.endBar*16:cycle
          if(loop&&position===loopStart)this.playLoopAudio(loop.startBar,loop.endBar,at,interval*4);
          else if(position!==loopStart){
            for(const original of this.audioClips){
              const c=this.playbackClip(original);if(!c)continue
              const segment=loopClipSegment(c,position/4,end/4,interval*4)
              if(segment)this.playClip({...c,offset:segment.offset,duration:segment.duration},at+segment.delay)
            }
          }else for(const c of this.audioClips){const ready=this.playbackClip(c);if(ready)this.playClip(ready,at+c.start*interval*4)}
        }
        this.schedulingTransport=true
        try{
          // Resume held notes at the seek point; do not replay already-ended hits.
          if(first&&position>0)this.resumeSustainedNotes(position,at,interval,loop?.endBar)
          if(this.song)this.playSongStep(this.timeline,songStep,gridAt,interval,loop?.endBar,undefined,fraction)
          else this.playPatternStep(current,gridAt,interval,undefined,fraction)
        }finally{this.schedulingTransport=false}
        this.onBar?.(this.song?Math.floor(songStep/16):-1)
        this.onStep?.(current);if(current%4===0)this.onBeat?.(current/4)
        this.step++;this.nextStepAt=gridAt+interval
        first=false
      }
      this.timer = window.setTimeout(schedule,20)
    }
    schedule()
    return anchor
  }
  private resumeSustainedNotes(step:number,at:number,interval:number,loopEndBar?:number){
    if(this.song){
      const beat=step/4
      for(const [bucket,events] of this.timeline.events){
        if(bucket>Math.floor(step))continue
        for(const e of events){
          if(!e.note||e.beat+1e-8>=beat)continue
          const end=Math.min(e.beat+(e.durationBeats??0),(loopEndBar??Infinity)*4)
          if(end<=beat)continue
          const rate=e.sourceStepsPerBeat??4
          const source=(e.sourceNoteStep??e.note.step)+(beat-e.beat)*rate
          this.playTrackedNote(e.note,e.sourceChannel,(end-beat)*interval*4,at,step,undefined,e.channels,e.pattern,
            notePitchWindow(e.pitchPlan,source,source+(end-beat)*rate,interval*4/rate))
        }
      }
    }else{
      for(const n of this.notes){
        const end=n.step+n.length
        if(n.step+1e-8>=step||end<=step)continue
        this.playTrackedNote(n,n.channelId?this.channels.find(c=>c.id===n.channelId):undefined,(end-step)*interval,at,undefined,undefined,this.channels,null,
          notePitchWindow(this.noteGlides.get(n),step,end,interval))
      }
    }
  }
  private playRoutedStep(channel:DrumChannel,channels:readonly DrumChannel[],time:number,songStep?:number,sourceStep?:number,stem?:string,pattern:string|null=null){
   if(channel.muted)return
   if(!stem||channel.id===stem)this.trigger(channel,time,songStep,sourceStep,pattern)
   const stored=sourceStep===undefined?undefined:channel.stepVelocity?.[sourceStep]
   const scale=typeof stored==='number'&&Number.isFinite(stored)?Math.min(100,Math.max(1,stored))/100:1
   for(const target of midiReceivers(channels,channel.id)){
    if(!stem||target.id===stem)this.trigger(target,time,songStep,undefined,pattern,scale)
   }
  }
  private playTrackedNote(note:Note,channel:DrumChannel|undefined,duration:number,time:number,musicalStep?:number,stem?:string,channels:readonly DrumChannel[]=this.channels,pattern:string|null=null,pitchEnvelope?:NotePitchEnvelope){
   if(note.muted||note.glide==='slide'||duration<=0)return
   const volume=typeof note.volume==='number'&&Number.isFinite(note.volume)?Math.max(0,Math.min(100,note.volume))/100:1
   const pan=typeof note.pan==='number'&&Number.isFinite(note.pan)?Math.max(-100,Math.min(100,note.pan))/100:0
   if(!volume)return
   const velocity=note.velocity*volume
   if(note.channelId){
    if(!channel||channel.muted)return
    for(const target of [channel,...midiReceivers(channels,channel.id)]){
     if(!stem||target.id===stem)this.playChannelNote(target,note.pitch,duration,velocity,time,musicalStep,pattern,pan,pitchEnvelope)
    }
    return
   }
   if(!stem||stem==='keys')this.playNote(note.pitch,duration,velocity,time,musicalStep,pan,pitchEnvelope)
  }
  private playPatternStep(step:number,time:number,interval:number,stem?:string,fraction=0){
   for(const channel of this.channels)if(fraction===0&&channel.steps[step])this.playRoutedStep(channel,this.channels,time,undefined,step,stem)
   for(const n of this.notes)if(Math.floor(n.step+1e-8)===step&&n.step+1e-8>=step+fraction)this.playTrackedNote(n,n.channelId?this.channels.find(c=>c.id===n.channelId):undefined,n.length*interval,time+Math.max(0,n.step-step)*interval,undefined,stem,this.channels,null,notePitchWindow(this.noteGlides.get(n),n.step,n.step+n.length,interval))
  }
  private playSongStep(grid:ReturnType<typeof createPatternTimeline>,step:number,time:number,interval:number,loopEndBar?:number,stem?:string,fraction=0){
   for(const event of grid.events.get(step)??[]){
    if(event.beat*4+1e-8<step+fraction)continue
    const at=time+Math.max(0,event.beat*4-step)*interval
    if(event.note){
     const beats=Math.min(event.durationBeats??0,loopEndBar===undefined?Infinity:loopEndBar*4-event.beat)
     const source=event.sourceNoteStep??event.note.step,rate=event.sourceStepsPerBeat??4
     this.playTrackedNote(event.note,event.sourceChannel,beats*interval*4,at,event.beat*4,stem,event.channels,event.pattern,
       notePitchWindow(event.pitchPlan,source,source+beats*rate,interval*4/rate))
    }else if(event.sourceChannel)this.playRoutedStep(event.sourceChannel,event.channels,at,event.beat*4,event.sourceStep,stem,event.pattern)
   }
  }
  startMetronome() { this.startSequencer() }
  stop() {
    stopVstTransport(this)
    this.enabled = false
    this.transportPoints=[];for(const gate of this.transportGates.values())gate.disconnect();this.transportGates.clear()
    if(this.pitchConnected)this.pitchNode?.port.postMessage('clear')
    this.master?.gain.cancelScheduledValues(0);if(this.master)this.master.gain.value=this.masterLevel
    for(const rack of this.rackStages.values()){
     rack.gain.gain.cancelScheduledValues(0);rack.gain.gain.value=rack.volume
     rack.pan.pan.cancelScheduledValues(0);rack.pan.pan.value=rack.balance
    }
    this.masterBus?.clearAutomation();for(const b of this.buses.values())b.clearAutomation()
    for(const s of this.audioSources){try{s.stop()}catch{}}this.audioSources.clear();this.activeClipGains.clear();this.activeClipRoutes.clear();this.clipGainPreview.clear()
    if (this.timer !== null) window.clearTimeout(this.timer)
    this.refreshMix(); this.timer = null; this.step = 0; this.onStep?.(-1); this.onBar?.(-1)
  }
  async loadSample(file: File) {
    const ctx = await this.initialize()
    return ctx.decodeAudioData(await file.arrayBuffer())
  }
  // The library owns exactly one audition voice. It never uses the transport's
  // audioSources set, so a change of sample cannot stop a clip or held note.
  private auditionVersion=0
  private auditionVoice?:{source:AudioBufferSourceNode;gain:GainNode}
  stopLibraryPreview(){
   this.auditionVersion++
   const voice=this.auditionVoice;this.auditionVoice=undefined
   if(!voice)return
   // Disconnect immediately, even when the next file is slow to open/decode.
   voice.source.onended=null
   voice.source.disconnect();voice.gain.disconnect()
   try{voice.source.stop()}catch{/* source already ended */}
  }
  async previewLibrarySample(load:()=>AudioBuffer|Promise<AudioBuffer>,end:()=>void,error:(error:unknown)=>void){
   this.stopLibraryPreview()
   const version=this.auditionVersion
   try{
    const ctx=await this.initialize()
    if(version!==this.auditionVersion)return
    const buffer=await load()
    if(version!==this.auditionVersion||ctx!==this.context||!this.master)return
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    gain.gain.value=.72
    source.buffer=buffer;source.connect(gain);gain.connect(this.master)
    this.auditionVoice={source,gain}
    source.onended=()=>{
     if(version!==this.auditionVersion)return
     this.stopLibraryPreview();end()
    }
    source.start()
   }catch(cause){
    if(version!==this.auditionVersion)return
    this.stopLibraryPreview();error(cause)
   }
  }
  async previewFile(file: File) {
    const ctx = await this.initialize(); const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
    const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(this.master!); source.start()
  }
  async previewChannel(channel: DrumChannel) { await this.initialize(); this.trigger(channel, this.context!.currentTime + 0.01) }
  private playNote(pitch: number, duration: number, velocity: number, time: number, musicalStep?:number,pan=0,pitchEnvelope?:NotePitchEnvelope) {
    if (!this.context || !this.master) return
    if(scheduleVstLive(this,pitch,duration,velocity,time))return
    voice(this.context,this.transportOutput(this.bus("keys")),musicalStep===undefined?this.instrument:this.instrumentAt(musicalStep),pitch,duration,velocity,time,this.instrumentSample,pan,pitchEnvelope)
  }
  async preparePitchedSamples(channels:DrumChannel[]){
   await Promise.all(channels.filter(c=>!c.nativeVst&&(c.sample||!findTrapPatch(c.instrumentPresetId))).map(preparePitchedSample))
  }
  playChannelNote(channel:DrumChannel,pitch:number,duration:number,velocity:number,time:number,songStep?:number,pattern:string|null=null,pan=0,pitchEnvelope?:NotePitchEnvelope){
   if(!this.context||!this.master||channel.muted)return
   if(channel.nativeVst){scheduleRackVst(this,channel.id,pitch,duration,velocity,time,this.rackInput(channel,pattern));return}
   const patch=channel.sample?undefined:channelTrapVoice(channel.instrumentPresetId,channel.instrumentVoice)
   if(patch){
    voice(this.context,this.transportOutput(this.rackInput(channel,pattern)),songStep===undefined?patch:this.instrumentAt(songStep,channel.id,patch),pitch,duration,velocity,time,undefined,pan,pitchEnvelope)
    return
   }
   const buffer=pitchedSampleBuffer(channel);if(!buffer)return
   const source=playPitchedSample(this.context,this.transportOutput(this.rackInput(channel,pattern)),buffer,{...channel,volume:100},pitch,duration,velocity,time,pan,pitchEnvelope)
   if(!source)return
   this.audioSources.add(source)
   source.addEventListener('ended',()=>this.audioSources.delete(source),{once:true})
  }
  async previewChannelNote(channel:DrumChannel,pitch:number,velocity=80,duration=.3){
   const ctx=await this.initialize()
   const targets=[{...channel,muted:false},...midiReceivers(this.channels,channel.id)]
   await this.preparePitchedSamples(targets)
   const at=ctx.currentTime+.01
   for(const target of targets)this.playChannelNote(target,pitch,duration,velocity,at)
  }
  async previewMidi(pitch:number,velocity:number,targetId?:string){
   const channel=targetId?this.channels.find(c=>c.id===targetId):undefined
   if(channel)return this.previewChannelNote(channel,pitch,velocity,.35)
   const ctx=await this.initialize();this.playNote(pitch,.35,velocity,ctx.currentTime+.01)
  }
  private computerNotes=new Map<string,{release?:()=>void}>();
  async startComputerNote(code:string,pitch:number,targetId?:string){
    if(this.computerNotes.has(code))return;
    const pending:{release?:()=>void}={};this.computerNotes.set(code,pending);
    try{
      const ctx=await this.initialize();
      if(this.computerNotes.get(code)!==pending||!this.master)return;
      const channel=targetId?this.channels.find(c=>c.id===targetId):undefined
      if(!channel){pending.release=voice(ctx,this.bus('keys'),this.instrument,pitch,null,80,ctx.currentTime,this.instrumentSample);return}
      const targets=[{...channel,muted:false},...midiReceivers(this.channels,channel.id)]
      await this.preparePitchedSamples(targets)
      if(this.computerNotes.get(code)!==pending||!this.master)return
      const releases:(()=>void)[]=[]
      pending.release=()=>{for(const release of releases)release()}
      try{
       const at=ctx.currentTime
       for(const target of targets){
        if(target.nativeVst){scheduleRackVst(this,target.id,pitch,.35,80,at,this.rackInput(target));continue}
        const patch=target.sample?undefined:channelTrapVoice(target.instrumentPresetId,target.instrumentVoice)
        if(patch){const release=voice(ctx,this.rackInput(target),patch,pitch,null,80,at);if(release)releases.push(release);continue}
        const buffer=pitchedSampleBuffer(target)
        if(buffer){const held=holdPitchedSample(ctx,this.rackInput(target),buffer,{...target,volume:100},pitch,80,at);if(held)releases.push(held.release)}
       }
      }catch(error){pending.release();throw error}
    }catch(error){if(this.computerNotes.get(code)===pending)this.computerNotes.delete(code);throw error}
  }
  endComputerNote(code:string){const note=this.computerNotes.get(code);this.computerNotes.delete(code);note?.release?.()}
  releaseComputerNotes(){for(const code of this.computerNotes.keys())this.endComputerNote(code)}
  async previewInstrument(settings:VoiceSettings,target='keys',volume=100){
    const ctx=await this.initialize(),start=ctx.currentTime+.025
    const events=settings.instrument==='BD 808 LAB'?[[48,0,.24],[48,.35,.17],[51,.62,.23]]:[[60,0,.49],[63,.075,.49],[67,.15,.49]]
    for(const [pitch,offset,length] of events)voice(ctx,this.bus(target),settings,pitch,length,72*volume/100,start+offset,this.instrumentSample)
  }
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
  async renderWav(rate=44100,tail=3,stem?:string,scope?:'playlist'|'pattern'){
    const renderSong=scope===undefined?this.song:scope==='playlist'
    // No implicit WAV bounce: an offline context cannot call the native live host.
    const sources=renderSong?this.patterns.filter(pattern=>this.clips.some(clip=>clip.pattern===pattern.id&&!clip.muted)):[{channels:this.channels,notes:this.notes}]
    for(const entry of sources){
      const nativeIds=new Set(entry.channels.filter(c=>c.nativeVst&&!c.muted&&(!stem||stem===c.id)).map(c=>c.id))
      if(!nativeIds.size)continue
      const routesToNative=(id:string)=>nativeIds.has(id)||midiReceivers(entry.channels,id).some(c=>nativeIds.has(c.id))
      if(entry.channels.some(c=>!c.muted&&c.steps.some(Boolean)&&routesToNative(c.id))||
         entry.notes.some(n=>!!n.channelId&&!n.muted&&n.glide!=='slide'&&n.velocity>0&&n.volume!==0&&
           entry.channels.some(c=>c.id===n.channelId&&!c.muted)&&routesToNative(n.channelId))){
        throw Error('This export includes a live VST3 Rack channel. Offline export does not support it yet; the instrument has not been converted to WAV.')
      }
    }
    const interval=60/this.bpm/4,total=renderSong?this.audioLength()*16:this.patternLength({channels:this.channels,notes:this.notes});
    const spatialTail=Math.max(0,...Object.entries(this.mix).filter(([id])=>!stem||id===stem||id==='master').flatMap(([,strip])=>
     (strip.slots??[]).map(slot=>slot?.enabled&&(slot.kind==='infernoSpatial'||slot.kind==='bdThrowSpace')?infernoSpatialTail(slot.infernoSpatial,this.bpm):slot?.enabled&&slot.kind==='bdVintageRoom'&&slot.amount>0?bdVintageRoomTail(slot.bdVintageRoom):0)))
    const frames=Math.ceil((total*interval+(tail===0?0:Math.max(tail,spatialTail)))*rate),pitch=stem?0:this.pitchValue,latency=pitch?MASTER_PITCH_LATENCY:0
    const ctx=new OfflineAudioContext(2,frames+latency,rate),e=new AudioEngine();
    let output:AudioNode=ctx.destination
    if(pitch){
     try{output=await createMasterPitch(ctx,pitch);output.connect(ctx.destination)}
     catch{throw Error('Master Pitch cannot render here. Use an AudioWorklet browser or reset to 0 semitones.')}
    }
    if(Object.values(this.mix).some(strip=>strip.slots?.some(slot=>slot?.kind==='tune'&&slot.enabled&&slot.amount>0))) {
     try{await prepareInferno(ctx)}catch{throw Error('INFERNO is not available during export in this browser. Bypass its inserts or try Chromium.') }
    }
    if(Object.values(this.mix).some(strip=>strip.slots?.some(slot=>slot?.enabled&&isVocalCleanup(slot.kind)))) {
     try{await prepareVocalCleanup(ctx)}catch{throw Error('SILENCE / SIBILANCE unavailable during WAV export in this browser. Bypass those inserts or use a browser with AudioWorklet.')}
    }
    e.context=ctx;e.master=ctx.createGain();e.master.gain.value=this.masterLevel;e.masterBus=new MixerBus(ctx,output);e.master.connect(e.masterBus.input)
    e.bpm=this.bpm;e.mix=this.mix;e.renderStem=stem;e.lanes=this.lanes;e.instrument=this.instrument;e.instrumentSample=this.instrumentSample
    e.channels=this.channels;e.setNotes(this.notes);e.patterns=this.patterns;e.audioClips=this.audioClips;e.refreshMix()
    await this.preparePitchedSamples(this.pitchedChannels())
    if(renderSong)e.prepareSongBuses(this.audioClips,e.lanes,this.channels,this.patterns,this.clips)
    for(let i=0;i<total;i++){const t=i*interval;if(renderSong){e.automate(i,t);e.playSongStep(this.timeline,i,t,interval)}else e.playPatternStep(i,t,interval)}
    if(renderSong){
     for(const c of this.audioClips){if(c.muted)continue;const rendered=await prepareStretch(c);const ready=this.playbackClip(c,rendered);if(ready)e.playClip(ready,c.start*interval*4)}
    }
    const rendered=await ctx.startRendering()
    if(!latency)return rendered
    const trimmed=new AudioBuffer({length:frames,numberOfChannels:2,sampleRate:rate})
    for(let i=0;i<2;i++)trimmed.copyToChannel(rendered.getChannelData(i).subarray(latency,latency+frames),i)
    return trimmed
  }
  dispose() { this.stopLibraryPreview(); this.releaseComputerNotes(); this.stop();this.clipMonitor.disconnect();this.speakerOutput=undefined; if(this.context instanceof AudioContext) void this.context.close(); this.context = null; this.master = null;this.directMasterClipInput=undefined;this.pitchNode?.port.close();this.pitchNode=undefined;this.pitchOutput=undefined;this.pitchConnected=false;this.pitchLoading=undefined;this.reportMasterPitch('idle'); this.buses.clear();this.sends.clear();this.mixerAudible.clear();this.rackStages.clear();this.masterBus=null;this.preparedAudio.clear() }
}
