export type VocalDoubleSettings={first:number;second:number;width:number;tone:number}
const limit=(v:number|undefined,f:number,min:number,max:number)=>Number.isFinite(v)?Math.min(max,Math.max(min,v!)):f
export function vocalDoubleSettings(s:Partial<VocalDoubleSettings>={}):VocalDoubleSettings{
 return {first:limit(s.first,14,2,70),second:limit(s.second,25,2,70),width:limit(s.width,82,0,100),tone:limit(s.tone,7500,1200,15500)}
}
export function createVocalDouble(ctx:BaseAudioContext){
 const input=ctx.createGain(),out=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain()
 const mono=ctx.createGain(),high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter()
 mono.channelCount=1
 mono.channelCountMode='explicit'
 high.type='highpass';high.frequency.value=130;high.Q.value=Math.SQRT1_2
 low.type='lowpass';low.Q.value=Math.SQRT1_2
 const taps=[ctx.createDelay(.09),ctx.createDelay(.09)],pans=[ctx.createStereoPanner(),ctx.createStereoPanner()]
 input.connect(dry).connect(out)
 input.connect(mono).connect(high).connect(low)
 taps.forEach((tap,i)=>low.connect(tap).connect(pans[i]).connect(wet))
 wet.connect(out)
 const targets=[dry.gain,wet.gain,taps[0].delayTime,taps[1].delayTime,pans[0].pan,pans[1].pan,low.frequency]
 let previous:number[]=[]
 const automation={dry:dry.gain,wet:wet.gain,first:taps[0].delayTime,second:taps[1].delayTime,left:pans[0].pan,right:pans[1].pan,tone:low.frequency}
 return {input,out,automation,nodes:[input,out,dry,wet,mono,high,low,...taps,...pans],update:(amount:number,settings?:Partial<VocalDoubleSettings>)=>{
  const mix=limit(amount,28,0,100)/100,s=vocalDoubleSettings(settings)
  const next=[1-mix,mix*.5,s.first/1000,s.second/1000,-s.width/100,s.width/100,Math.min(ctx.sampleRate*.475,s.tone)]
  for(let i=0;i<targets.length;i++){
   if(previous[i]===next[i])continue
   if(!previous.length)targets[i].value=next[i]
   else{targets[i].cancelScheduledValues(ctx.currentTime);targets[i].setTargetAtTime(next[i],ctx.currentTime,.012)}
  }
  previous=next
 }}
}
