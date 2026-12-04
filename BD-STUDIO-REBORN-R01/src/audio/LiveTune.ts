import workletUrl from './InfernoProcessor.js?url'

export type TuneScale='major'|'minor'|'harmonic'|'dorian'|'pentMajor'|'pentMinor'|'chromatic'|'custom'
export type TuneRange='low'|'wide'|'high'
export type TuneSettings={key:number;scale:TuneScale;notes:number;amount:number;retune:number;humanize:number;vibrato:number;flex:number;reference:number;fine:number;range:TuneRange;autoKey?:boolean}
export type TuneReadout={input:number;target:number;correction:number;confidence:number;position:number}
export type TuneAutoKeyReadout={state:'learning'|'locked';key:number|null;scale:'major'|'minor'|null;notes:number;confidence:number}
const learning: TuneAutoKeyReadout={state:'learning',key:null,scale:null,notes:4095,confidence:0}
export const scales:Record<Exclude<TuneScale,'custom'>,number[]>={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],harmonic:[0,2,3,5,7,8,11],dorian:[0,2,3,5,7,9,10],pentMajor:[0,2,4,7,9],pentMinor:[0,3,5,7,10],chromatic:[0,1,2,3,4,5,6,7,8,9,10,11]}
export const scaleMask=(scale:Exclude<TuneScale,'custom'>,key:number)=>scales[scale].reduce((mask,i)=>mask|1<<((i+key)%12),0)
const loads=new WeakMap<BaseAudioContext,Promise<void>>()
const ready=new WeakSet<BaseAudioContext>()
export function prepareInferno(ctx:BaseAudioContext){
 const existing=loads.get(ctx)
 if(existing)return existing
 const load=ctx.audioWorklet ? ctx.audioWorklet.addModule(workletUrl).then(()=>{ready.add(ctx)}):Promise.reject(new Error('INFERNO requires AudioWorklet.'))
 loads.set(ctx,load);return load
}
const numeric=(s:TuneSettings)=>({amount:s.amount,retune:s.retune,humanize:s.humanize,vibrato:s.vibrato,flex:s.flex,reference:s.reference,fine:s.fine})
export function createLiveTune(ctx:BaseAudioContext,initial:TuneSettings){
 if(!ready.has(ctx))return null
 const node=new AudioWorkletNode(ctx,'bd-inferno-r13',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,processorOptions:initial,parameterData:numeric(initial)})
 let last:TuneReadout|null=null,lastTime=-Infinity,previous=JSON.stringify(initial),base=numeric(initial),auto=!!initial.autoKey
 let keyReadout=learning,revision=0
 node.port.onmessage=e=>{
  if(e.data?.kind==='autoKey'){if(e.data.revision===revision)keyReadout=e.data;return}
  last=e.data;lastTime=ctx.currentTime
 }
 return {node,update:(s:TuneSettings)=>{const signature=JSON.stringify(s);if(signature!==previous){previous=signature;if(auto!==!!s.autoKey){keyReadout=learning;revision++}auto=!!s.autoKey;const values=numeric(s)
  for(const key of Object.keys(values) as (keyof typeof values)[]){const p=node.parameters.get(key);if(!p)continue;if(base[key]!==values[key]||p.value!==values[key]){p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(values[key],ctx.currentTime,.012)}}
  base=values;node.port.postMessage({...s,autoRevision:revision})}},readout:()=>ctx.currentTime-lastTime<.25?last:null,autoKeyReadout:()=>auto?keyReadout:null,
  resetAutoKey:()=>{if(auto){keyReadout=learning;node.port.postMessage({kind:'resetAutoKey',revision:++revision})}}
 }
}
