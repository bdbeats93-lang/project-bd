import type {EQBand} from './Mixer'
export const proEqTypes=['peaking','lowshelf','highshelf','lowpass','highpass','notch','bandpass'] as const
const freq=[31,62,125,250,500,1000,2000,4000,8000,16000]
export const proEqBandDefaults=(i:number):EQBand=>({type:'peaking',enabled:true,frequency:freq[i],gain:0,q:1})
const bounded=(x:unknown,a:number,b:number,f:number)=>typeof x==='number'&&Number.isFinite(x)?Math.max(a,Math.min(x,b)):f
export type BDProEqSide={bands:EQBand[];input:number;output:number;invert:boolean}
export type BDProEqSettings={left:BDProEqSide;right:BDProEqSide;trim:number}
export type BDProEqReading={inLeft:number;inRight:number;outLeft:number;outRight:number;frequency:number[];spectrum:number[]}
const side=(s?:Partial<BDProEqSide>):BDProEqSide=>({bands:freq.map((f,i)=>{
 const b=Array.isArray(s?.bands)?s.bands[i]:undefined
 return {type:b&&proEqTypes.includes(b.type as typeof proEqTypes[number])?b.type:'peaking',enabled:b?.enabled!==false,frequency:bounded(b?.frequency,20,20000,f),gain:bounded(b?.gain,-18,18,0),q:bounded(b?.q,.3,18,1)}
 }),input:bounded(s?.input,-24,12,0),output:bounded(s?.output,-24,12,0),invert:s?.invert===true})
export function normalizeBDProEq(s?:Partial<BDProEqSettings>):BDProEqSettings{return {left:side(s?.left),right:side(s?.right),trim:bounded(s?.trim,-12,12,0)}}
const linear=(d:number)=>10**(d/20)
function writeBand(n:BiquadFilterNode,b:EQBand,rate:number){
 n.type=b.enabled?b.type:'peaking'
 n.frequency.value=Math.min(b.frequency,rate*.49)
 n.Q.value=b.enabled?b.type==='lowpass'||b.type==='highpass'?20*Math.log10(b.q):b.q:1
 n.gain.value=b.enabled&&['peaking','lowshelf','highshelf'].includes(b.type)?b.gain:0
}
export const proEqFrequencies=Array.from({length:220},(_,i)=>20*Math.pow(1000,i/219))
export function proEqResponse(ctx:BaseAudioContext,bands:EQBand[]){
 const f=Float32Array.from(proEqFrequencies,n=>Math.min(n,ctx.sampleRate*.49)),part=new Float32Array(f.length),phase=new Float32Array(f.length),total=new Float32Array(f.length)
 for(const band of bands){const node=ctx.createBiquadFilter();writeBand(node,band,ctx.sampleRate);node.getFrequencyResponse(f,part,phase);part.forEach((v,i)=>{total[i]+=20*Math.log10(Math.max(1e-8,v))})}
 return Array.from(total)
}
export function createBDProEq(ctx:BaseAudioContext){
 const input=ctx.createGain(),out=ctx.createGain(),split=ctx.createChannelSplitter(2),join=ctx.createChannelMerger(2)
 input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers'
 const nodes:AudioNode[]=[input,out,split,join];input.connect(split);join.connect(out)
 const isLive=typeof AudioContext!=='undefined'&&ctx instanceof AudioContext
 const arms=[0,1].map(c=>{
  const pre=ctx.createGain(),post=ctx.createGain();const bands=freq.map(()=>ctx.createBiquadFilter())
  nodes.push(pre,...bands,post);split.connect(pre,c)
  let segment:AudioNode=pre;for(const b of bands){segment.connect(b);segment=b}
  segment.connect(post);post.connect(join,0,c)
  const meterIn=isLive?ctx.createAnalyser():undefined,meterOut=isLive?ctx.createAnalyser():undefined
  if(meterIn&&meterOut){meterIn.fftSize=meterOut.fftSize=1024;pre.connect(meterIn);post.connect(meterOut);nodes.push(meterIn,meterOut)}
  return {pre,post,bands,meterIn,meterOut}
 })
 const analyzer=isLive?ctx.createAnalyser():undefined
 if(analyzer){analyzer.fftSize=4096;analyzer.smoothingTimeConstant=.72;out.connect(analyzer);nodes.push(analyzer)}
 const bins=new Float32Array(analyzer?.frequencyBinCount??0),frame=new Float32Array(1024)
 const peak=(an?:AnalyserNode)=>{if(!an)return 0;an.getFloatTimeDomainData(frame);let p=0;for(const x of frame)p=Math.max(p,Math.abs(x));return p}
 const readout=():BDProEqReading|null=>{
  if(!analyzer)return null
  analyzer.getFloatFrequencyData(bins)
  return {inLeft:peak(arms[0].meterIn),inRight:peak(arms[1].meterIn),outLeft:peak(arms[0].meterOut),outRight:peak(arms[1].meterOut),
   frequency:proEqFrequencies,spectrum:proEqFrequencies.map(f=>bins[Math.min(bins.length-1,Math.round(f*analyzer.fftSize/ctx.sampleRate))])}
 }
 const update=(settings?:Partial<BDProEqSettings>)=>{
  const s=normalizeBDProEq(settings)
  ;([s.left,s.right]).forEach((side,i)=>{const a=arms[i];a.pre.gain.value=linear(side.input)*(side.invert?-1:1);a.post.gain.value=linear(side.output+s.trim);a.bands.forEach((n,j)=>writeBand(n,side.bands[j],ctx.sampleRate))})
 }
 return {input,out,nodes,update,readout}
}
