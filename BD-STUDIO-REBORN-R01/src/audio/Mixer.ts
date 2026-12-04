import {createBDGraphic,type BDGraphicSettings,type BDGraphicTelemetry} from './BDGraphic'
import {createBDProFilter,bdProFilterControls,type BDProFilterSettings,type BDProFilterReadout} from './BDProFilter'
import {createBDVintageRoom,vintageDepthSeconds,type BDVintageRoomSettings} from './BDVintageRoom';
import {createBDProEq,type BDProEqSettings,type BDProEqReading} from './BDProEQ'
import {createInfernoPack,isInfernoPackKind,infernoPackNames,packValues,type InfernoPackKind} from './InfernoPack';
import {attachInsertSignal,type InsertSignal} from './InsertSignal';
import {createInfernoSpatial,type InfernoSpatialSettings} from './InfernoSpatial';
import {createInfernoEq,isInfernoEq,type InfernoEqKind,type InfernoEqReadout} from './InfernoEq';
import type {MixerRoutes} from './MixerRoutes';
import {createVocalDouble,type VocalDoubleSettings} from './VocalDouble';
import {cleanupSettings,createVocalCleanup,isVocalCleanup,type VocalCleanupKind,type VocalCleanupSettings} from './VocalCleanup';
import {createBeatDrive,type BeatDriveOptions} from './BeatDrive';
import {createLiveTune, scaleMask, type TuneReadout, type TuneAutoKeyReadout, type TuneSettings} from './LiveTune';
export type FXKind='eq'|'compressor'|'limiter'|'filter'|'drive'|'gain'|'delay'|'reverb'|'tune'|'vocalDouble'|VocalCleanupKind|InfernoPackKind|'infernoSpatial'|InfernoEqKind|'bdProEq'|'bdThrowSpace'|'bdVintageRoom'|'bdProFilter'|'bdGraphic';
export type FXSlot={kind:FXKind;enabled:boolean;amount:number;key?:number;minor?:boolean;speed?:number;tune?:Partial<TuneSettings>;threshold?:number;ratio?:number;attack?:number;release?:number;knee?:number;feedback?:number;time?:number;makeup?:number;division?:number;damping?:number;decay?:number;preDelay?:number;bands?:EQBand[];infernoBands?:EQBand[];beatDrive?:BeatDriveOptions;vocalCleanup?:Partial<VocalCleanupSettings>;vocalDouble?:Partial<VocalDoubleSettings>;infernoPack?:Record<string,number>;infernoSpatial?:Partial<InfernoSpatialSettings>;bdProEq?:Partial<BDProEqSettings>;bdVintageRoom?:Partial<BDVintageRoomSettings>;bdProFilter?:Partial<BDProFilterSettings>;bdGraphic?:BDGraphicSettings};
const within=(value:number|undefined,fallback:number,min:number,max:number)=>Number.isFinite(value)?Math.min(max,Math.max(min,value!)):fallback
export function tuneSettings(slot:FXSlot):TuneSettings{
 const t=slot.tune??{},key=Math.round(within(slot.key,0,0,11))
 const scale=t.scale&&['major','minor','harmonic','dorian','pentMajor','pentMinor','chromatic','custom'].includes(t.scale)?t.scale:slot.minor?'minor':'major'
 return {key,scale,notes:scale==='custom'?Math.round(within(t.notes,0,0,4095)):scaleMask(scale,key),amount:within(slot.amount,50,0,100),retune:within(t.retune,slot.speed==null?40:Math.round(100-slot.speed),0,300),humanize:within(t.humanize,40,0,100),vibrato:within(t.vibrato,65,0,100),flex:within(t.flex,8,0,65),reference:within(t.reference,440,415,466),fine:within(t.fine,0,-50,50),range:t.range==='low'||t.range==='high'?t.range:'wide',...(t.autoKey===true?{autoKey:true}:{})}
}
export const fxNames:Record<FXKind,string>={eq:'SPECTRUM · Parametric EQ',compressor:'TITAN · Compressor',limiter:'BD Limiter',filter:'BD Low Pass',drive:'VOLCANO · Beat Saturator',gain:'BD Gain',delay:'CHRONOS · Delay',reverb:'ETERNITY · Reverb',tune:'BD TUNE PRO — INFERNO',noiseGate:'SILENCE · Noise Expander',deesser:'SIBILANCE · De-Esser',vocalDouble:'HALO · Stereo Doubler',...infernoPackNames,infernoSpatial:'INFERNO · Throw + Space',infernoEq:'INFERNO · EMBER EQ',infernoGraphic:'INFERNO · CINDER GRAPHIC',bdProEq:'BD EQ PRO · 10-Band Parametric',bdThrowSpace:'BD THROW / SPACE · Dual Rack',bdVintageRoom:'BD Vintage Room',bdProFilter:'BD PRO-FILTER',bdGraphic:'BD Graphic EQ'};
export type EQBand={type:BiquadFilterType;frequency:number;gain:number;q:number;enabled:boolean}
export const defaultEQ=():EQBand[]=>[80,250,1000,4000,12000].map(frequency=>({type:'peaking',frequency,gain:0,q:1,enabled:true}))
// Keep the high-shelf sound of projects saved before Signature Series R13.
export function slotEQ(slot:FXSlot):EQBand[]{
 return slot.bands?.length===5?slot.bands:defaultEQ().map((band,i)=>i===4?{...band,type:'highshelf',frequency:4000,gain:(slot.amount-50)*.24}:band)
}
export function delaySeconds(slot:FXSlot,bpm:number){
 return slot.division ? 60/Math.max(1,bpm)*slot.division : (slot.time??(60000/Math.max(1,bpm)/2))/1000
}
function reverbImpulse(ctx:BaseAudioContext,decay:number){
 const length=Math.floor(ctx.sampleRate*Math.max(.1,Math.min(5,decay))),buffer=ctx.createBuffer(2,length,ctx.sampleRate)
 for(let channel=0;channel<2;channel++){
  let seed=channel===0?16273:27881
  const samples=buffer.getChannelData(channel)
  for(let i=0;i<length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   samples[i]=(seed/2147483648-1)*(1-i/length)**3
  }
 }
 return buffer
}
export type StripSettings = { busName?:string; routes?:MixerRoutes; slots?:(FXSlot|null)[]; eq?:EQBand[]; level:number; pan:number; mute:boolean; solo:boolean; low:number; mid:number; high:number; compressor:boolean; reverb:number; delay:number; limiter:boolean }
export const defaultStrip = ():StripSettings => ({eq:defaultEQ(),level:100,pan:0,mute:false,solo:false,low:0,mid:0,high:0,compressor:false,reverb:0,delay:0,limiter:false})
export class MixerBus {
 private slotNodes:AudioNode[]=[]
 private slotProcessors = new Map<number, {apply:(s:FXSlot,bpm:number)=>void; reduction?:()=>number; pitch?:()=>TuneReadout|null; autoKey?:()=>TuneAutoKeyReadout|null; resetAutoKey?:()=>void; dispose?:()=>void;infernoEq?:()=>InfernoEqReadout|null;bdProEq?:()=>BDProEqReading|null;bdProFilter?:()=>BDProFilterReadout|null;bdGraphic?:()=>BDGraphicTelemetry|null}>()
 private slotSignature=''
 private slotSignal=new Map<number,{before:AudioNode;after:AudioNode}>()
 private watches=new Map<number,{before:ReturnType<typeof attachInsertSignal>;after:ReturnType<typeof attachInsertSignal>}>()
 releaseSlotSignal(index:number){const tap=this.watches.get(index);if(tap){tap.before.stop();tap.after.stop();this.watches.delete(index)}}
 readSlotSignal(index:number):InsertSignal|undefined{
  const path=this.slotSignal.get(index);if(!path)return
  let tap=this.watches.get(index)
  if(!tap){tap={before:attachInsertSignal(this.ctx,path.before),after:attachInsertSignal(this.ctx,path.after)};this.watches.set(index,tap)}
  return {before:tap.before.read(),after:tap.after.read()}
 }
 private slotAutomation=new Map<string,(v:number,t:number)=>void>()
 private scheduled=new Map<AudioParam,number>()
 private schedule(p:AudioParam|undefined,v:number,t:number){if(!p||!Number.isFinite(v))return;if(!this.scheduled.has(p))this.scheduled.set(p,p.value);p.setTargetAtTime(Math.max(p.minValue,Math.min(p.maxValue,v)),t,.014)}
 clearAutomation(){for(const [p,base] of this.scheduled){p.cancelScheduledValues(0);p.value=base;}this.scheduled.clear()}

 private slotInput:GainNode
 slotReduction(index:number){return this.slotProcessors.get(index)?.reduction?.()??0}
 slotPitch(index:number){return this.slotProcessors.get(index)?.pitch?.()??null}
 infernoAutoKey(index:number){return this.slotProcessors.get(index)?.autoKey?.()??null}
 resetInfernoAutoKey(index:number){this.slotProcessors.get(index)?.resetAutoKey?.()}
 slotInfernoEq(index:number){return this.slotProcessors.get(index)?.infernoEq?.()??null}
 slotBDProEq(index:number){return this.slotProcessors.get(index)?.bdProEq?.()??null}
 slotBDProFilter(index:number){return this.slotProcessors.get(index)?.bdProFilter?.()??null}
 slotBDGraphic(index:number){return this.slotProcessors.get(index)?.bdGraphic?.()??null}
 private updateSlots(slots:(FXSlot|null)[],bpm:number){
  const signature=JSON.stringify(slots.map(s=>s?.enabled?s.kind:null))
  if(signature!==this.slotSignature){
   for(const index of this.watches.keys())this.releaseSlotSignal(index)
   this.slotSignal.clear()
   this.input.disconnect()
   for(const processor of this.slotProcessors.values())processor.dispose?.()
   for(const node of this.slotNodes){node.disconnect();if(typeof AudioWorkletNode!=='undefined'&&node instanceof AudioWorkletNode)node.port.close()}
   this.slotNodes=[];this.slotProcessors.clear();this.slotAutomation.clear()
   let tail:AudioNode=this.input
   const ctx=this.ctx
   const add=(node:AudioNode)=>{this.slotNodes.push(node);tail.connect(node);tail=node}
   const register=(index:number,apply:(s:FXSlot,bpm:number)=>void,readouts:{reduction?:()=>number;pitch?:()=>TuneReadout|null;autoKey?:()=>TuneAutoKeyReadout|null;resetAutoKey?:()=>void;dispose?:()=>void;infernoEq?:()=>InfernoEqReadout|null;bdProEq?:()=>BDProEqReading|null;bdProFilter?:()=>BDProFilterReadout|null;bdGraphic?:()=>BDGraphicTelemetry|null}={})=>this.slotProcessors.set(index,{apply,...readouts})
   slots.forEach((s,index)=>{
    const upstream=tail
    if(!s?.enabled){this.slotSignal.set(index,{before:upstream,after:upstream});return}
    const parameter=(key:string,p:AudioParam|undefined,map:(v:number)=>number=(v=>v))=>this.slotAutomation.set(`slot:${index}:${s.kind}:${key}`,(v,t)=>this.schedule(p,map(v),t))
    const blend=(key:string,wet:AudioParam,dry:AudioParam)=>{
     parameter(key,wet,v=>v/100);const first=this.slotAutomation.get(`slot:${index}:${s.kind}:${key}`)!
     this.slotAutomation.set(`slot:${index}:${s.kind}:${key}`,(v,t)=>{first(v,t);this.schedule(dry,1-v/100,t)})
    }

    if(isInfernoPackKind(s.kind)){
     const kind=s.kind,plugin=createInfernoPack(ctx,kind);if(!plugin)return
     tail.connect(plugin.input);tail=plugin.out;this.slotNodes.push(...plugin.nodes)
     register(index,(p,tempo)=>plugin.update(packValues(kind,p.infernoPack),tempo),{dispose:plugin.dispose})
    }else if(s.kind==='tune'){
     const tuner=createLiveTune(ctx,tuneSettings(s));if(!tuner)return;add(tuner.node)
     register(index,p=>tuner.update(tuneSettings(p)),{pitch:tuner.readout,autoKey:tuner.autoKeyReadout,resetAutoKey:tuner.resetAutoKey})
     for(const key of ['amount','retune','humanize','vibrato','flex','reference','fine'])parameter(key,tuner.node.parameters.get(key))

    }else if(s.kind==='infernoSpatial'||s.kind==='bdThrowSpace'){
     const spatial=createInfernoSpatial(ctx)
     tail.connect(spatial.input);tail=spatial.out;this.slotNodes.push(...spatial.nodes)
     register(index,(p,tempo)=>spatial.update(p.infernoSpatial,tempo),{dispose:spatial.dispose})

    }else if(s.kind==='bdVintageRoom'){
     const room=createBDVintageRoom(ctx),a=room.automation
     tail.connect(room.input);tail=room.out;this.slotNodes.push(...room.nodes)
     register(index,p=>room.update(p.amount,p.bdVintageRoom),{dispose:room.dispose})
     blend('amount',a.wet,a.dry);parameter('preDelay',a.preDelay,v=>v/1000)
     parameter('highFreq',a.highFreq,v=>Math.min(v,ctx.sampleRate*.475));parameter('highShelf',a.highShelf)
     parameter('rate',a.rate);parameter('lowCut',a.lowCut);parameter('highCut',a.highCut,v=>Math.min(v,ctx.sampleRate*.475))
     this.slotAutomation.set(`slot:${index}:${s.kind}:depth`,(value,time)=>{
      this.schedule(a.leftDepth,vintageDepthSeconds(value),time);this.schedule(a.rightDepth,-vintageDepthSeconds(value),time)
     })

    }else if(isVocalCleanup(s.kind)){
     const kind=s.kind,cleanup=createVocalCleanup(ctx,kind,cleanupSettings(kind,s.vocalCleanup))
     if(!cleanup)return
     add(cleanup.node)
     register(index,p=>cleanup.update(cleanupSettings(kind,p.vocalCleanup)),{reduction:cleanup.reduction})
     for(const key of ['threshold','range','ratio','attack','release','frequency','width'] as const)parameter(key,cleanup.parameter(key))

    }else if(isInfernoEq(s.kind)){
     const eq=createInfernoEq(ctx,s.kind)
     tail.connect(eq.input);tail=eq.out;this.slotNodes.push(...eq.nodes)
     register(index,p=>eq.update(p.infernoBands),{infernoEq:eq.readout})
     eq.filters.forEach((_,i)=>{for(const key of ['frequency','gain','q'] as const){
      this.slotAutomation.set(`slot:${index}:${s.kind}:band-${i}-${key}`,(value,time)=>{
       const setting=eq.control(i,key,value)
       if(setting)this.schedule(setting.param,setting.value,time)
      })
     }})

    }else if(s.kind==='bdProEq'){
     const eq=createBDProEq(ctx)
     tail.connect(eq.input);tail=eq.out;this.slotNodes.push(...eq.nodes)
     register(index,p=>eq.update(p.bdProEq),{bdProEq:eq.readout})

    }else if(s.kind==='bdGraphic'){
     const graphic=createBDGraphic(ctx)
     tail.connect(graphic.input);tail=graphic.out;this.slotNodes.push(...graphic.nodes)
     register(index,p=>graphic.update(p.bdGraphic),{bdGraphic:graphic.readout})

    }else if(s.kind==='bdProFilter'){
     const filter=createBDProFilter(ctx)
     tail.connect(filter.input);tail=filter.out;this.slotNodes.push(...filter.nodes)
     register(index,p=>filter.update(p.bdProFilter),{bdProFilter:filter.readout})
     for(const key of bdProFilterControls)this.slotAutomation.set(`slot:${index}:${s.kind}:${key}`,(v,t)=>{
      for(const {param,value} of filter.control(key,v))this.schedule(param,value,t)
     })

    }else if(s.kind==='eq'){
     const nodes=defaultEQ().map(()=>ctx.createBiquadFilter());nodes.forEach(add)
     nodes.forEach((n,i)=>{parameter(`band-${i}-frequency`,n.frequency,v=>Math.min(v,ctx.sampleRate/2-1));parameter(`band-${i}-gain`,n.gain);parameter(`band-${i}-q`,n.Q)})

     register(index,p=>slotEQ(p).forEach((band,i)=>{
      const n=nodes[i];if(!n)return
      n.type=band.enabled?band.type:'peaking'
      n.frequency.value=Math.min(band.frequency,ctx.sampleRate/2-1)
      n.gain.value=band.enabled?band.gain:0
      n.Q.value=band.q
     }))
    }else if(s.kind==='filter'){
     const n=ctx.createBiquadFilter();n.type='lowpass';add(n)
     register(index,p=>{n.frequency.value=Math.min(ctx.sampleRate*.45,80*Math.pow(200,p.amount/100))})
     parameter('amount',n.frequency,v=>Math.min(ctx.sampleRate*.45,80*Math.pow(200,v/100)))

    }else if(s.kind==='compressor'||s.kind==='limiter'){
     const compressor=ctx.createDynamicsCompressor(),makeup=ctx.createGain();add(compressor);add(makeup)
     parameter('threshold',compressor.threshold);parameter('ratio',compressor.ratio);parameter('attack',compressor.attack,v=>v/1000);parameter('release',compressor.release,v=>v/1000);parameter('knee',compressor.knee);parameter('makeup',makeup.gain,v=>10**(v/20))

     register(index,p=>{
      compressor.threshold.value=p.threshold??-p.amount*.6
      compressor.ratio.value=p.ratio??(p.kind==='limiter'?20:4)
      compressor.attack.value=(p.attack??3)/1000
      compressor.release.value=(p.release??120)/1000
      compressor.knee.value=p.knee??(p.kind==='limiter'?0:20)
      makeup.gain.value=10**((p.makeup??0)/20)
     },{reduction:()=>compressor.reduction})
    }else if(s.kind==='gain'){
     const gain=ctx.createGain();add(gain);register(index,p=>{gain.gain.value=10**((p.amount-50)*.24/20)})
     parameter('amount',gain.gain,v=>10**((v-50)*.24/20))
    }else if(s.kind==='vocalDouble'){
     const doubler=createVocalDouble(ctx)
     tail.connect(doubler.input);tail=doubler.out;this.slotNodes.push(...doubler.nodes)
     register(index,p=>doubler.update(p.amount,p.vocalDouble))
     const a=doubler.automation,mixFraction=(v:number)=>within(v,28,0,100)/100
     const amountKey=`slot:${index}:${s.kind}:amount`
     this.slotAutomation.set(amountKey,(value,time)=>{
      const wet=mixFraction(value)
      this.schedule(a.wet,wet*.5,time);this.schedule(a.dry,1-wet,time)
     })
     parameter('first',a.first,v=>within(v,14,2,70)/1000)
     parameter('second',a.second,v=>within(v,25,2,70)/1000)
     this.slotAutomation.set(`slot:${index}:${s.kind}:width`,(value,time)=>{
      const width=within(value,82,0,100)/100
      this.schedule(a.left,-width,time);this.schedule(a.right,width,time)
     })
     parameter('tone',a.tone,v=>Math.min(ctx.sampleRate*.475,within(v,7500,1200,15500)))
    }else if(s.kind==='drive'){
     const drive=createBeatDrive(ctx)
     tail.connect(drive.input);tail=drive.out;this.slotNodes.push(...drive.nodes)
     register(index,p=>drive.update(p.amount,p.beatDrive))
     blend('mix',drive.automation.wet,drive.automation.dry);parameter('output',drive.automation.output,v=>10**(v/20))
     const tKey=`slot:${index}:${s.kind}:tone`
     this.slotAutomation.set(tKey,(v,t)=>{this.schedule(drive.automation.frequency,Math.min(v,ctx.sampleRate*.48),t);this.schedule(drive.automation.filtered,v<20000?1:0,t);this.schedule(drive.automation.unfiltered,v<20000?0:1,t)})


    }else{
     const dry=ctx.createGain(),wet=ctx.createGain(),sum=ctx.createGain()
     tail.connect(dry).connect(sum);wet.connect(sum)
     this.slotNodes.push(dry,wet,sum)
     if(s.kind==='delay'){
      const delay=ctx.createDelay(4),feedback=ctx.createGain(),damping=ctx.createBiquadFilter();damping.type='lowpass'
      tail.connect(delay);delay.connect(damping).connect(wet);damping.connect(feedback).connect(delay)
      this.slotNodes.push(delay,feedback,damping)
      blend('amount',wet.gain,dry.gain);parameter('time',delay.delayTime,v=>v/1000);parameter('feedback',feedback.gain,v=>v/100);parameter('damping',damping.frequency,v=>Math.min(v,ctx.sampleRate*.49))

      register(index,(p,tempo)=>{
       wet.gain.value=p.amount/100;dry.gain.value=1-wet.gain.value
       delay.delayTime.value=Math.min(4,delaySeconds(p,tempo))
       feedback.gain.value=(p.feedback??25)/100
       damping.frequency.value=Math.min(p.damping??20000,ctx.sampleRate*.49)
      })
     }else{
      const predelay=ctx.createDelay(.26),convolver=ctx.createConvolver(),damping=ctx.createBiquadFilter();damping.type='lowpass'
      tail.connect(predelay).connect(convolver).connect(damping).connect(wet)
      this.slotNodes.push(predelay,convolver,damping)
      blend('amount',wet.gain,dry.gain);parameter('preDelay',predelay.delayTime,v=>v/1000);parameter('damping',damping.frequency,v=>Math.min(v,ctx.sampleRate*.49))

      let previous=0
      register(index,p=>{
       wet.gain.value=p.amount/100;dry.gain.value=1-wet.gain.value
       predelay.delayTime.value=(p.preDelay??0)/1000
       damping.frequency.value=Math.min(p.damping??20000,ctx.sampleRate*.49)
       const decay=p.decay??1.2
       if(previous!==decay){previous=decay;convolver.buffer=reverbImpulse(ctx,decay)}
      })
     }
     tail=sum
    }
    this.slotSignal.set(index,{before:upstream,after:tail})
   })
   tail.connect(this.slotInput)
   this.slotSignature=signature
  }
  slots.forEach((s,index)=>{if(s?.enabled)this.slotProcessors.get(index)?.apply(s,bpm)})
 }
 private eqNodes:BiquadFilterNode[]; input:GainNode; readonly source:GainNode; meter:AnalyserNode; private low:BiquadFilterNode; private mid:BiquadFilterNode; private high:BiquadFilterNode; private comp:DynamicsCompressorNode; private limit:DynamicsCompressorNode; private pan:StereoPannerNode; private fader:GainNode; private wet:GainNode; private echo:GainNode; private delay:DelayNode; private feedback:GainNode; private data:Float32Array<ArrayBuffer>;
 constructor(private ctx:BaseAudioContext, output?:AudioNode){
 this.input=ctx.createGain();this.source=ctx.createGain();this.source.connect(this.input); this.low=ctx.createBiquadFilter();this.low.type='lowshelf';this.low.frequency.value=180;
 this.mid=ctx.createBiquadFilter();this.mid.type='peaking';this.mid.frequency.value=1200;this.mid.Q.value=.8;
 this.high=ctx.createBiquadFilter();this.high.type='highshelf';this.high.frequency.value=5000;
 this.comp=ctx.createDynamicsCompressor();this.limit=ctx.createDynamicsCompressor();this.pan=ctx.createStereoPanner();this.fader=ctx.createGain();this.meter=ctx.createAnalyser();this.meter.fftSize=4096;this.data=new Float32Array(4096);
 this.eqNodes=defaultEQ().map(()=>ctx.createBiquadFilter());this.slotInput=ctx.createGain();this.input.connect(this.slotInput);let tail:AudioNode=this.slotInput;for(const node of this.eqNodes){tail.connect(node);tail=node}tail.connect(this.low).connect(this.mid).connect(this.high).connect(this.comp).connect(this.limit).connect(this.pan).connect(this.fader).connect(this.meter);if(output)this.meter.connect(output);
 const conv=ctx.createConvolver(), impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.5),ctx.sampleRate);for(let c=0;c<2;c++){const a=impulse.getChannelData(c);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,3)}conv.buffer=impulse;this.wet=ctx.createGain();this.comp.connect(conv).connect(this.wet).connect(this.limit);
 this.delay=ctx.createDelay(2);this.delay.delayTime.value=.25;this.feedback=ctx.createGain();this.feedback.gain.value=.28;this.echo=ctx.createGain();this.comp.connect(this.delay);this.delay.connect(this.feedback).connect(this.delay);this.delay.connect(this.echo).connect(this.limit);this.apply(defaultStrip(),false,120);
 }
 apply(s:StripSettings, silent:boolean,bpm:number){this.updateSlots(s.slots||[],bpm);const t=this.ctx.currentTime;const set=(p:AudioParam,v:number)=>{p.cancelScheduledValues(t);if(this.ctx instanceof OfflineAudioContext&&t===0)p.setValueAtTime(v,0);else p.setTargetAtTime(v,t,.015)};this.eqNodes.forEach((node,i)=>{const b=(s.eq||defaultEQ())[i]||defaultEQ()[i];node.type=b.enabled?b.type:"peaking";set(node.frequency,Math.min(b.frequency,this.ctx.sampleRate/2-1));set(node.gain,b.enabled?b.gain:0);set(node.Q,b.q)});set(this.low.gain,s.low);set(this.mid.gain,s.mid);set(this.high.gain,s.high);set(this.pan.pan,s.pan/100);set(this.fader.gain,silent||s.mute?0:s.level/100);set(this.wet.gain,s.reverb/100*.65);set(this.echo.gain,s.delay/100*.65);set(this.delay.delayTime,60/bpm/2);set(this.comp.threshold,s.compressor?-20:0);set(this.comp.ratio,s.compressor?4:1);set(this.limit.threshold,s.limiter?-2:0);set(this.limit.ratio,s.limiter?20:1);set(this.limit.attack,.003);set(this.limit.release,.08);}
 automate(parameter:string,value:number,time:number){
  const unit=Math.max(-120,Math.min(120,value))/100
  switch(parameter){
   case 'level':this.schedule(this.fader.gain,Math.max(0,unit),time);return
   case 'pan':this.schedule(this.pan.pan,unit,time);return
   case 'reverb':this.schedule(this.wet.gain,Math.max(0,unit*.65),time);return
   case 'delay':this.schedule(this.echo.gain,Math.max(0,unit*.65),time);return
   case 'low':this.schedule(this.low.gain,value,time);return
   case 'mid':this.schedule(this.mid.gain,value,time);return
   case 'high':this.schedule(this.high.gain,value,time);return
  }
  const eq=/^eq:([0-4]):(gain|frequency|q)$/.exec(parameter)
  if(eq){const n=this.eqNodes[+eq[1]];this.schedule(eq[2]==='gain'?n.gain:eq[2]==='frequency'?n.frequency:n.Q,value,time);return}
  this.slotAutomation.get(parameter)?.(value,time)
 }

 spectrum(){const a=new Float32Array(this.meter.frequencyBinCount);this.meter.getFloatFrequencyData(a);return Array.from({length:180},(_,i)=>a[Math.min(a.length-1,Math.round(20*Math.pow(1000,i/179)*this.meter.fftSize/this.ctx.sampleRate))])}
 waveform(){this.meter.getFloatTimeDomainData(this.data);return Array.from({length:160},(_,i)=>this.data[this.data.length-160+i])}
 peak(){this.meter.getFloatTimeDomainData(this.data);let p=0;for(const x of this.data)p=Math.max(p,Math.abs(x));return Math.max(0,Math.min(1,(20*Math.log10(Math.max(p,.001))+60)/60));}
}
