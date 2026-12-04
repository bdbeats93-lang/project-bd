export type BDProFilterMode='lowpass'|'highpass'|'bandpass'|'notch'
export type BDProFilterPoles=2|4|6|8
export type BDProFilterSettings={mode:BDProFilterMode;cutoff:number;resonance:number;poles:BDProFilterPoles;drive:number;mix:number;output:number}
export type BDProFilterReadout={left:number;right:number;leftSpectrum:number[];rightSpectrum:number[];sampleRate:number}
export const bdProFilterModes:BDProFilterMode[]=['lowpass','highpass','bandpass','notch']
export const bdProFilterPoles:BDProFilterPoles[]=[2,4,6,8]
export const defaultBDProFilter:BDProFilterSettings={mode:'lowpass',cutoff:6400,resonance:0,poles:2,drive:0,mix:100,output:0}
export const bdProFilterControls=['cutoffPosition','resonance','drive','mix','output'] as const
export type BDProFilterControl=(typeof bdProFilterControls)[number]
const bound=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
const number=(n:unknown,fallback:number,lo:number,hi:number)=>typeof n==='number'&&Number.isFinite(n)?bound(n,lo,hi):fallback
const amp=(db:number)=>10**(db/20)
const db=(n:number)=>20*Math.log10(Math.max(1e-8,n))
export const bdProFilterCutoff=(position:number)=>Math.round(20*1000**(bound(position,0,1000)/1000))
export const bdProFilterPosition=(cutoff:number)=>Math.round(1000/3*Math.log10(bound(cutoff,20,20000)/20))
export function bdProFilterSettings(spec?:Partial<BDProFilterSettings>):BDProFilterSettings{
 const d=defaultBDProFilter
 return {mode:spec?.mode&&bdProFilterModes.includes(spec.mode)?spec.mode:d.mode,cutoff:number(spec?.cutoff,d.cutoff,20,20000),
  resonance:number(spec?.resonance,d.resonance,0,100),poles:spec?.poles&&bdProFilterPoles.includes(spec.poles)?spec.poles:d.poles,
  drive:number(spec?.drive,d.drive,0,24),mix:number(spec?.mix,d.mix,0,100),output:number(spec?.output,d.output,-24,12)}
}
const lowHigh=(mode:BDProFilterMode)=>mode==='lowpass'||mode==='highpass'
const usefulCutoff=(frequency:number,rate:number)=>Math.min(frequency,rate*.47)
function sectionQ(s:BDProFilterSettings,index:number){
 const lp=lowHigh(s.mode)
 const base=lp?1/(2*Math.cos(Math.PI*(index*2+1)/(s.poles*2))):s.mode==='bandpass'?1.1:2.4
 const active=index===s.poles/2-1
 return index>=s.poles/2 ? .707 : base*(active||!lp?1+s.resonance/16:1)
}

/** Exact linear complex response of the selected native filters and dry blend, excluding drive. */
export function bdProFilterResponse(s:BDProFilterSettings,rate=48000){
 const w=2*Math.PI*usefulCutoff(s.cutoff,rate)/rate,c=Math.cos(w),sin=Math.sin(w)
 const coefficients=Array.from({length:s.poles/2},(_,i)=>{
  const a=sin/(2*sectionQ(s,i))
  let b0=1,b1=-2*c,b2=1
  if(s.mode==='lowpass'){b0=b2=(1-c)/2;b1=1-c}
  if(s.mode==='highpass'){b0=b2=(1+c)/2;b1=-1-c}
  if(s.mode==='bandpass'){b0=a;b1=0;b2=-a}
  return [b0,b1,b2,1+a,-2*c,1-a]
 })
 return Array.from({length:192},(_,i)=>{
  const f=Math.min(rate*.499,20*1000**(i/191)),p=-2*Math.PI*f/rate
  const x=Math.cos(p),y=Math.sin(p),xx=Math.cos(2*p),yy=Math.sin(2*p)
  let re=1,im=0
  for(const [b0,b1,b2,a0,a1,a2] of coefficients){
   const bR=b0+b1*x+b2*xx,bI=b1*y+b2*yy,aR=a0+a1*x+a2*xx,aI=a1*y+a2*yy
   const power=Math.max(1e-24,aR*aR+aI*aI),hR=(bR*aR+bI*aI)/power,hI=(bI*aR-bR*aI)/power
   const next=re*hR-im*hI;im=re*hI+im*hR;re=next
  }
  const m=s.mix/100
  return db(Math.hypot(re*m+(1-m),im*m))+s.output
 })
}
const saturation=Float32Array.from({length:8193},(_,i)=>Math.tanh((i/4096-1)*16)/16)
export function createBDProFilter(ctx:BaseAudioContext){
 const input=ctx.createGain(),dry=ctx.createGain(),filterSum=ctx.createGain(),filterDry=ctx.createGain(),filterWet=ctx.createGain()
 const driveIn=ctx.createGain(),shape=ctx.createWaveShaper(),driveOut=ctx.createGain(),wet=ctx.createGain(),out=ctx.createGain()
 shape.curve=saturation;shape.oversample='2x'
 const filters=Array.from({length:4},()=>ctx.createBiquadFilter()),taps=filters.map(()=>ctx.createGain())
 input.connect(dry).connect(out)
 let tail:AudioNode=input
 filters.forEach((f,i)=>{tail.connect(f);tail=f;f.connect(taps[i]).connect(filterSum)})
 filterSum.connect(filterDry).connect(wet)
 filterSum.connect(driveIn).connect(shape).connect(driveOut).connect(filterWet).connect(wet)
 wet.connect(out)
 const nodes:AudioNode[]=[input,dry,filterSum,filterDry,filterWet,driveIn,shape,driveOut,wet,out,...filters,...taps]
 type ControlValue={param:AudioParam;value:number}
 let s=defaultBDProFilter,first=true
 const control=(key:BDProFilterControl,v:number):ControlValue[]=>{
  if(!Number.isFinite(v))return []
  const pair=(param:AudioParam,value:number)=>({param,value})
  if(key==='cutoffPosition')return filters.map(n=>pair(n.frequency,usefulCutoff(bdProFilterCutoff(v),ctx.sampleRate)))
  if(key==='resonance')return filters.map((n,i)=>{
   const q=sectionQ({...s,resonance:bound(v,0,100)},i)
   return pair(n.Q,lowHigh(s.mode)?db(q):q)
  })
  if(key==='drive'){
   const level=amp(bound(v,0,24)),wet=bound(v*8,0,1)
   return [pair(driveIn.gain,level/16),pair(driveOut.gain,16/level**.66),pair(filterDry.gain,1-wet),pair(filterWet.gain,wet)]
  }
  if(key==='mix'){const m=bound(v,0,100)/100;return [pair(dry.gain,1-m),pair(wet.gain,m)]}
  return [pair(out.gain,amp(bound(v,-24,12)))]
 }
 const apply=({param,value}:ControlValue)=>{
  if(first)param.setValueAtTime(value,ctx.currentTime)
  else {param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,.012)}
 }
 const update=(spec?:Partial<BDProFilterSettings>)=>{
  const settings=bdProFilterSettings(spec)
  if(!first&&Object.keys(settings).every(k=>settings[k as keyof BDProFilterSettings]===s[k as keyof BDProFilterSettings]))return
  const before=s;s=settings
  filters.forEach((f,i)=>{
   if(first||before.mode!==s.mode)f.type=s.mode
   if(first||before.cutoff!==s.cutoff)apply({param:f.frequency,value:usefulCutoff(s.cutoff,ctx.sampleRate)})
   if(first||before.poles!==s.poles)apply({param:taps[i].gain,value:i+1===s.poles/2?1:0})
  })
  for(const key of ['resonance','drive','mix','output'] as const){
   if(first||before[key]!==s[key]||(key==='resonance'&&(before.mode!==s.mode||before.poles!==s.poles)))control(key,s[key]).forEach(apply)
  }
  first=false
 }
 let readout:()=>BDProFilterReadout|null=()=>null
 if(typeof AudioContext!=='undefined'&&ctx instanceof AudioContext){
  const upmix=ctx.createGain(),split=ctx.createChannelSplitter(2),left=ctx.createAnalyser(),right=ctx.createAnalyser()
  upmix.channelCount=2;upmix.channelCountMode='explicit';upmix.channelInterpretation='speakers'
  const analysers=[left,right];out.connect(upmix).connect(split)
  analysers.forEach((node,i)=>{node.fftSize=4096;node.smoothingTimeConstant=.72;split.connect(node,i)})
  nodes.push(upmix,split,left,right)
  const freq=new Float32Array(left.frequencyBinCount),samples=new Float32Array(left.fftSize)
  const bins=Array.from({length:192},(_,i)=>bound(Math.round(20*1000**(i/191)*left.fftSize/ctx.sampleRate),0,freq.length-1))
  const spectrum=(node:AnalyserNode)=>{node.getFloatFrequencyData(freq);return bins.map(i=>freq[i])}
  const peak=(node:AnalyserNode)=>{node.getFloatTimeDomainData(samples);let p=0;for(const x of samples)p=Math.max(p,Math.abs(x));return p}
  readout=()=>({left:peak(left),right:peak(right),leftSpectrum:spectrum(left),rightSpectrum:spectrum(right),sampleRate:ctx.sampleRate})
 }
 return {input,out,nodes,update,readout,control}
}
