import workletUrl from './VocalCleanupProcessor.js?url'
export type VocalCleanupKind='noiseGate'|'deesser'
export type VocalCleanupSettings={threshold:number;range:number;ratio:number;attack:number;release:number;frequency:number;width:number}
const limited=(v:number|undefined,f:number,min:number,max:number)=>Number.isFinite(v)?Math.max(min,Math.min(max,v!)):f
export const isVocalCleanup=(kind:string):kind is VocalCleanupKind=>kind==='noiseGate'||kind==='deesser'
export function cleanupSettings(kind:VocalCleanupKind,v:Partial<VocalCleanupSettings>={}):VocalCleanupSettings{
 const gate=kind==='noiseGate'
 return {threshold:limited(v.threshold,gate?-42:-27,-72,0),range:limited(v.range,gate?24:9,0,gate?60:24),ratio:limited(v.ratio,gate?3:5,1,16),attack:limited(v.attack,gate?3:1,.3,100),release:limited(v.release,gate?140:70,15,650),frequency:limited(v.frequency,gate?75:6500,gate?20:2400,gate?300:14500),width:limited(v.width,1.3,.5,4)}
}
const loads=new WeakMap<BaseAudioContext,Promise<void>>(),ready=new WeakSet<BaseAudioContext>()
export function prepareVocalCleanup(ctx:BaseAudioContext){
 const existing=loads.get(ctx)
 if(existing)return existing
 const load=ctx.audioWorklet ? ctx.audioWorklet.addModule(workletUrl).then(()=>{ready.add(ctx)}):Promise.reject(new Error('Vocal cleanup requires AudioWorklet.'))
 loads.set(ctx,load);return load
}
export function createVocalCleanup(ctx:BaseAudioContext,kind:VocalCleanupKind,initial:VocalCleanupSettings){
 if(!ready.has(ctx))return null
 const node=new AudioWorkletNode(ctx,'bd-vocal-cleanup-r13',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,parameterData:initial,processorOptions:{kind}})
 let previous={...initial},reduction=0,last=-Infinity
 node.port.onmessage=e=>{if(typeof e.data==='number'){reduction=e.data;last=ctx.currentTime}}
 const parameter=(name:keyof VocalCleanupSettings)=>node.parameters.get(name)
 return {node,update:(s:VocalCleanupSettings)=>{
  for(const name of Object.keys(s) as (keyof VocalCleanupSettings)[]){
   if(s[name]===previous[name])continue
   const param=parameter(name)
   if(param){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(s[name],ctx.currentTime,.012)}
  }
  previous={...s}
 },parameter,reduction:()=>ctx.currentTime-last<.3?reduction:0}
}
