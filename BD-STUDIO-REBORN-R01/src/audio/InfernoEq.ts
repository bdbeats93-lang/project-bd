import type {EQBand} from './Mixer'

export type InfernoEqKind='infernoEq'|'infernoGraphic'
export type InfernoEqReadout={spectrum:number[];left:number;right:number}
export const infernoEqTypes=['peaking','lowshelf','highshelf','highpass','lowpass','notch','bandpass'] as const
const emberCenters=[36,80,170,380,850,2100,5100,12000]
const cinderCenters=[25,40,63,100,160,250,400,630,1000,1600,2500,4000,6300,10000,16000]
const cinderQ=1/(2*Math.sinh(Math.LN2/3))
const bound=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
export const isInfernoEq=(kind:string):kind is InfernoEqKind=>kind==='infernoEq'||kind==='infernoGraphic'
export const infernoEqGain=(kind:InfernoEqKind)=>kind==='infernoEq'?18:12
export const isInfernoGainType=(type:BiquadFilterType)=>type==='peaking'||type==='lowshelf'||type==='highshelf'
export const isInfernoQType=(type:BiquadFilterType)=>type!=='lowshelf'&&type!=='highshelf'
function nativeQ(type:BiquadFilterType,q:number){return type==='highpass'||type==='lowpass'?20*Math.log10(q):q}
export function normalizeInfernoEq(kind:InfernoEqKind,bands?:readonly EQBand[]):EQBand[]{
 const graphic=kind==='infernoGraphic',limit=infernoEqGain(kind)
 return (graphic?cinderCenters:emberCenters).map((frequency,i)=>{
  const raw=Array.isArray(bands)?bands[i]:undefined
  const type=graphic||!raw||!infernoEqTypes.some(x=>x===raw.type)?'peaking':raw.type
  return {type,frequency:graphic?frequency:bound(raw?.frequency,20,20000,frequency),gain:bound(raw?.gain,-limit,limit,0),
   q:graphic?cinderQ:bound(raw?.q,.3,14,1),enabled:graphic||raw?.enabled!==false}
 })
}
/** Use the same filter types, frequencies, gain ranges and Q conversion as the DSP chain. */
export function infernoEqResponseBands(bands:readonly EQBand[]):EQBand[]{
 return bands.map(b=>({...b,q:nativeQ(b.type,b.q)}))
}
export function createInfernoEq(ctx:BaseAudioContext,kind:InfernoEqKind){
 const input=ctx.createGain(),out=ctx.createGain()
 const filters=normalizeInfernoEq(kind).map(()=>ctx.createBiquadFilter())
 const nodes:AudioNode[]=[input,...filters,out]
 let tail:AudioNode=input
 for(const filter of filters){tail.connect(filter);tail=filter}
 tail.connect(out)
 const active:boolean[]=[],types:BiquadFilterType[]=[]
 // Analyzers are UI taps only, and are not allocated while rendering offline.
 let readout:()=>InfernoEqReadout|null=()=>null
 if(typeof AudioContext!=='undefined'&&ctx instanceof AudioContext){
  const spectrum=ctx.createAnalyser(),split=ctx.createChannelSplitter(2),left=ctx.createAnalyser(),right=ctx.createAnalyser()
  spectrum.fftSize=4096;spectrum.smoothingTimeConstant=.72;left.fftSize=right.fftSize=1024
  out.connect(spectrum);out.connect(split);split.connect(left,0);split.connect(right,1)
  nodes.push(spectrum,split,left,right)
  const bins=new Float32Array(spectrum.frequencyBinCount),signal=new Float32Array(left.fftSize)
  const positions=Array.from({length:180},(_,i)=>Math.min(bins.length-1,Math.round(20*1000**(i/179)*spectrum.fftSize/ctx.sampleRate)))
  const peak=(analyser:AnalyserNode)=>{
   analyser.getFloatTimeDomainData(signal)
   let max=0;for(const value of signal)max=Math.max(max,Math.abs(value))
   return max
  }
  readout=()=>{spectrum.getFloatFrequencyData(bins);return {spectrum:positions.map(i=>bins[i]),left:peak(left),right:peak(right)}}
 }
 const update=(spec?:readonly EQBand[])=>normalizeInfernoEq(kind,spec).forEach((band,i)=>{
  const node=filters[i]
  active[i]=band.enabled;types[i]=band.type
  node.type=band.enabled?band.type:'peaking'
  node.frequency.value=Math.min(band.frequency,ctx.sampleRate*.49)
  node.gain.value=band.enabled&&isInfernoGainType(band.type)?band.gain:0
  node.Q.value=band.enabled?nativeQ(band.type,band.q):1
 })
 const control=(index:number,param:'frequency'|'gain'|'q',value:number)=>{
  const node=filters[index],type=types[index]
  if(!node||!active[index]||!Number.isFinite(value))return
  if(param==='gain'&&!isInfernoGainType(type)||param==='q'&&!isInfernoQType(type))return
  if(kind==='infernoGraphic'&&param!=='gain')return
  const limit=infernoEqGain(kind)
  if(param==='frequency')return {param:node.frequency,value:bound(value,20,Math.min(20000,ctx.sampleRate*.49),1000)}
  if(param==='q')return {param:node.Q,value:nativeQ(type,bound(value,.3,14,1))}
  return {param:node.gain,value:bound(value,-limit,limit,0)}
 }
 return {input,out,nodes,filters,update,readout,control}
}
