import limiterURL from './VocalTreatmentLimiter.js?url'
import restorationURL from './VocalRestorationProcessor.js?url'
import {cleanupSettings,createVocalCleanup,prepareVocalCleanup} from './VocalCleanup'
import {defaultTreatment,type TreatmentSettings} from './VocalTreatment'

export type LiveTreatmentSettings=TreatmentSettings&{
 highPass:number;deess:number;deessFrequency:number;presence:number;
 dehum:0|50|60;plosive:number;resonance:number;resonanceFrequency:number;breath:number;warmth:number
}
export const liveTreatmentDefaults:LiveTreatmentSettings={...defaultTreatment,highPass:68,deess:4,deessFrequency:6600,presence:0,dehum:0,plosive:0,resonance:0,resonanceFrequency:1100,breath:0,warmth:0}
const amp=(db:number)=>10**(db/20)
const bound=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export const db=(value:number)=>20*Math.log10(Math.max(1e-8,value))
export type ReferencePeaks={dry:number;profile:number}
export const referencePeak=(audio:AudioBuffer,from:number,to:number)=>{
 let peak=0
 const a=Math.max(0,Math.floor(from*audio.sampleRate)),b=Math.min(audio.length,Math.ceil(to*audio.sampleRate))
 for(let i=0;i<audio.numberOfChannels;i++){
  const x=audio.getChannelData(i)
  for(let j=a;j<b;j++)peak=Math.max(peak,Math.abs(x[j]))
 }
 return peak
}

const moduleLoads=new WeakMap<BaseAudioContext,Promise<unknown>>()
export async function makeVocalLiveGraph(ctx:BaseAudioContext,channels:number){
 if(!ctx.audioWorklet)throw Error('Live treatment requires AudioWorklet in this browser.')
 let load=moduleLoads.get(ctx)
 if(!load){load=Promise.all([ctx.audioWorklet.addModule(limiterURL),ctx.audioWorklet.addModule(restorationURL)]);moduleLoads.set(ctx,load)}
 await Promise.all([prepareVocalCleanup(ctx),load])
 const dry=ctx.createGain(),profile=ctx.createGain(),dryLevel=ctx.createGain(),profileLevel=ctx.createGain(),normalize=ctx.createGain()
 const hp=ctx.createBiquadFilter(),hpDry=ctx.createGain(),hpWet=ctx.createGain(),hpJoin=ctx.createGain()
 hp.type='highpass';hp.Q.value=.707
 const presence=ctx.createBiquadFilter();presence.type='peaking';presence.frequency.value=3200;presence.Q.value=.9
 const gate=createVocalCleanup(ctx,'noiseGate',cleanupSettings('noiseGate',{threshold:-48,range:17,ratio:2.5}))
 const gateDry=ctx.createGain(),gateWet=ctx.createGain(),gateJoin=ctx.createGain()
 const deess=createVocalCleanup(ctx,'deesser',cleanupSettings('deesser',{threshold:-33,range:4,ratio:5}))
 if(!gate||!deess)throw Error('No vocal cleanup processor.')
 const humDry=ctx.createGain(),humWet=ctx.createGain(),humJoin=ctx.createGain()
 const notches=Array.from({length:4},()=>{const n=ctx.createBiquadFilter();n.type='notch';n.Q.value=27;return n})
 const resonance=ctx.createBiquadFilter();resonance.type='peaking';resonance.Q.value=3.8
 const restore=new AudioWorkletNode(ctx,'bd-vocal-restoration',{
  numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[channels],channelCount:channels
 })
 const comp=ctx.createDynamicsCompressor()
 comp.knee.value=9;comp.attack.value=.003;comp.release.value=.085
 const compDry=ctx.createGain(),compWet=ctx.createGain(),limit=new AudioWorkletNode(ctx,'bd-vocal-treatment-ceiling',{
  numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[channels],channelCount:channels
 })
 const original=ctx.createGain(),treated=ctx.createGain(),out=ctx.createGain(),analyser=ctx.createAnalyser()
 analyser.fftSize=1024;analyser.smoothingTimeConstant=.72
 dry.connect(dryLevel).connect(normalize);profile.connect(profileLevel).connect(normalize)
 dry.connect(original).connect(out)
 normalize.connect(hpDry).connect(hpJoin);normalize.connect(hp).connect(hpWet).connect(hpJoin);hpJoin.connect(humDry).connect(humJoin)
 hpJoin.connect(notches[0]);for(let i=1;i<notches.length;i++)notches[i-1].connect(notches[i])
 notches[notches.length-1].connect(humWet).connect(humJoin)
 humJoin.connect(resonance).connect(presence).connect(restore)
 restore.connect(gateDry).connect(gateJoin);restore.connect(gate.node).connect(gateWet).connect(gateJoin)
 gateJoin.connect(deess.node)
 deess.node.connect(compDry).connect(limit);deess.node.connect(comp).connect(compWet).connect(limit)
 limit.connect(treated).connect(out);out.connect(analyser).connect(ctx.destination)
 const all:AudioNode[]=[dry,profile,dryLevel,profileLevel,normalize,hp,hpDry,hpWet,hpJoin,humDry,humWet,humJoin,...notches,resonance,presence,restore,gateDry,gateWet,gateJoin,gate.node,deess.node,comp,compDry,compWet,limit,original,treated,out,analyser]
 let first=true
 const update=(s:LiveTreatmentSettings,peaks:ReferencePeaks,hasProfile:boolean,wet:boolean)=>{
  const at=ctx.currentTime
  const set=(p:AudioParam,value:number)=>{p.cancelScheduledValues(at);if(first)p.setValueAtTime(value,at);else p.setTargetAtTime(value,at,.016)}
  const blend=hasProfile?bound(s.noise/100,0,1):0,reference=peaks.dry*(1-blend)+peaks.profile*blend
  set(dryLevel.gain,1-blend);set(profileLevel.gain,blend)
  set(normalize.gain,s.normalize&&reference>1e-6?Math.min(8,amp(s.target)/reference):1)
  set(hp.frequency,Math.max(20,s.highPass));set(hpDry.gain,s.highPass?0:1);set(hpWet.gain,s.highPass?1:0)
  set(presence.gain,s.presence)
  const hum=s.dehum??0
  set(humDry.gain,hum?0:1);set(humWet.gain,hum?1:0)
  notches.forEach((n,i)=>set(n.frequency,(hum||50)*(i+1)))
  set(resonance.frequency,Math.min(s.resonanceFrequency??1100,ctx.sampleRate*.45));set(resonance.gain,-(s.resonance??0))
  for(const name of ['plosive','breath','warmth'] as const){const param=restore.parameters.get(name);if(param)set(param,s[name]??0)}
  set(gateDry.gain,s.clean?0:1);set(gateWet.gain,s.clean?1:0)
  const gateValues=cleanupSettings('noiseGate',{threshold:-48,range:s.clean?17:0,ratio:2.5})
  const essValues=cleanupSettings('deesser',{threshold:-33,range:s.deess,frequency:s.deessFrequency,ratio:5})
  gate.update(gateValues);deess.update(essValues)
  if(first)for(const key of ['range','frequency'] as const){
   const a=gate.parameter(key),b=deess.parameter(key)
   if(a)set(a,gateValues[key]);if(b)set(b,essValues[key])
  }
  set(comp.threshold,s.threshold);set(comp.ratio,s.ratio);set(compDry.gain,s.compress?0:1);set(compWet.gain,s.compress?1:0)
  const ceiling=limit.parameters.get('ceiling');if(ceiling)set(ceiling,s.ceiling)
  set(original.gain,wet?0:1);set(treated.gain,wet?1:0)
  first=false
 }
 return {dry,profile,update,analyser,reduction:()=>Math.max(0,-comp.reduction),dispose:()=>{for(const n of all)n.disconnect();gate.node.port.close();deess.node.port.close();limit.port.close();restore.port.close()}}
}
export type VocalGraph=Awaited<ReturnType<typeof makeVocalLiveGraph>>

/** Same nodes and parameters as the live audition. Preserve sample count and source coordinate system. */
export async function renderVocalLiveGraph(dry:AudioBuffer,profile:AudioBuffer|undefined,settings:LiveTreatmentSettings,peaks:ReferencePeaks){
 const ctx=new OfflineAudioContext(dry.numberOfChannels,dry.length,dry.sampleRate)
 const graph=await makeVocalLiveGraph(ctx,dry.numberOfChannels)
 try{
  graph.update(settings,peaks,!!profile,true)
  const add=(buffer:AudioBuffer,out:AudioNode)=>{const src=ctx.createBufferSource();src.buffer=buffer;src.connect(out);src.start();return src}
  const a=add(dry,graph.dry),b=profile?add(profile,graph.profile):undefined
  const rendered=await ctx.startRendering();a.disconnect();b?.disconnect()
  return rendered
 }finally{graph.dispose()}
}
