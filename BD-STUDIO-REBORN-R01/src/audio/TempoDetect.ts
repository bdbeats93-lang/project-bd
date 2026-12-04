export type TempoResult={bpm:number;confidence:'strong'|'tentative';alternatives:number[]}
const round=(bpm:number)=>Math.round(bpm*10)/10
const median=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:0}
const envelopeHz=200

/** Extract one-sided, frequency-sensitive onset novelty from a short compressed PCM stream. */
export function detectTempo(samples:Float32Array,rate:number):TempoResult|null {
 const hop=Math.round(rate/envelopeHz),frameRate=rate/hop,n=Math.floor(samples.length/hop)
 if(!Number.isFinite(rate)||rate<1000||n<frameRate*2.7)return null
 const envelopes=[new Float32Array(n),new Float32Array(n),new Float32Array(n)]
 const lowStep=1-Math.exp(-2*Math.PI*138/rate),midStep=1-Math.exp(-2*Math.PI*1060/rate)
 let peak=0,l=0,m=0,dc=0
 for(let i=0;i<n;i++){
  let a=0,b=0,c=0
  for(let j=0;j<hop;j++){
   const raw=samples[i*hop+j]||0;peak=Math.max(peak,Math.abs(raw))
   dc+=(raw-dc)*.003
   const x=raw-dc;l+=(x-l)*lowStep;m+=(x-m)*midStep
   a+=l*l;b+=(m-l)**2;c+=(x-m)**2
  }
  envelopes[0][i]=Math.sqrt(a/hop);envelopes[1][i]=Math.sqrt(b/hop);envelopes[2][i]=Math.sqrt(c/hop)
 }
 if(peak<.0005)return null
 const novelty=new Float32Array(n)
 for(const [band,env] of envelopes.entries()){
  let max=0;for(const value of env)max=Math.max(max,value)
  if(max<peak*.009)continue
  const g=15/max
  let base=0
  for(let i=0;i<n;i++){
   const x=Math.log1p(env[i]*g)
   const noveltyAt=Math.max(0,x-base-.045)
   if(i>9)novelty[i]+=noveltyAt*(band===0?1.18:band===1?1:.64)
   base+=(x-base)*(x>base?.6:.10)
  }
 }
 let max=0;for(const v of novelty)max=Math.max(max,v)
 const threshold=Math.max(.12,max*.095,median([...novelty])*3.6)
 const events:{time:number;level:number}[]=[]
 const guard=Math.round(frameRate*.083)
 for(let i=12;i<n-2;i++){
  const v=novelty[i]
  if(v<=threshold||v<novelty[i-1]||v<=novelty[i+1])continue
  const previous=events.at(-1),denom=novelty[i-1]-2*v+novelty[i+1]
  const time=i+(denom<0?.5*(novelty[i-1]-novelty[i+1])/denom:0)
  if(previous&&time-previous.time<guard){if(v>previous.level)events[events.length-1]={time,level:v}}
  else events.push({time,level:v})
 }
 if(events.length<5||events.at(-1)!.time-events[0].time<frameRate*2.45)return null
 // Correlate a concise pulse train rather than the sustained waveform. A soft
 // pulse width tolerates a few milliseconds of performance jitter.
 const pulses=new Float32Array(n)
 for(const e of events)for(let k=Math.max(0,Math.floor(e.time)-4);k<Math.min(n,Math.ceil(e.time)+5);k++)
  pulses[k]+=Math.sqrt(e.level)*Math.exp(-(((k-e.time)/2.25)**2))
 const first=Math.max(2,Math.floor(frameRate*60/210)-2),last=Math.ceil(frameRate*60/55)+2
 const ac=new Float32Array(last+2)
 for(let lag=first-1;lag<=last+1;lag++){
  let dot=0,ea=0,eb=0
  for(let i=lag;i<n;i++){const a=pulses[i],b=pulses[i-lag];dot+=a*b;ea+=a*a;eb+=b*b}
  ac[lag]=dot/Math.max(1e-10,Math.sqrt(ea*eb))
 }
 const candidates:{bpm:number;correlation:number;score:number;period:number;adjacent:number}[]=[]
 for(let i=first;i<=last;i++){
  const corr=ac[i]
  if(corr<.20||corr<ac[i-1]||corr<=ac[i+1])continue
  const denom=ac[i-1]-2*corr+ac[i+1],lag=i+(denom<0?.5*(ac[i-1]-ac[i+1])/denom:0)
  const bpm=60*frameRate/lag
  if(bpm<55||bpm>210)continue
  let fit=0,total=0
  for(let j=1;j<events.length;j++){
   const a=events[j-1],b=events[j],d=b.time-a.time,w=Math.sqrt(Math.min(a.level,b.level))
   fit+=w*Math.exp(-(((d-lag)/Math.max(3,lag*.065))**2));total+=w
  }
  const adjacent=fit/total
  const score=corr*(.78+.22*adjacent)+(bpm>=85&&bpm<=178?.024:0)
  candidates.push({bpm,correlation:corr,score,period:lag,adjacent})
 }
 candidates.sort((a,b)=>b.score-a.score)
 let best=candidates[0]
 if(!best||best.correlation<.28||(best.correlation<.37&&best.adjacent<.30))return null
 // An equally periodic double-length lag is not by itself a slower tactus:
 // prefer the faster beat if most adjacent transients support it.
 const quicker=candidates.find(c=>Math.abs(c.bpm/best.bpm-2)<.045&&c.adjacent>best.adjacent+.34&&c.score>=best.score-.085)
 if(quicker)best=quicker
 const intervals=[]
 for(let j=1;j<events.length;j++){
  const d=events[j].time-events[j-1].time,k=Math.round(d/best.period)
  if(k>=1&&k<=4&&Math.abs(d/k-best.period)<best.period*.075)intervals.push(d/k)
 }
 const lag=intervals.length>=4?.34*best.period+.66*median(intervals):best.period
 const bpm=round(60*frameRate/lag)
 const alternatives=[bpm/2,bpm*2].filter(v=>v>=55&&v<=240).map(round)
 const strong=best.correlation>=.56&&events.length>=7&&best.adjacent>=.38
 return {bpm,confidence:strong?'strong':'tentative',alternatives}
}

/** Peak-safe stereo combine and downsample. Limit work to the first ~60 seconds. */
export function tempoInput(buffer:AudioBuffer){
 const step=Math.max(1,Math.floor(buffer.sampleRate/5600)),rate=buffer.sampleRate/step
 const length=Math.floor(Math.min(buffer.length,buffer.sampleRate*60)/step)
 const samples=new Float32Array(length),left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):undefined
 for(let i=0;i<length;i++){
  let a=0,b=0
  for(let k=0;k<step;k++){const p=i*step+k;a+=left[p];if(right)b+=right[p]}
  // An anti-phase stereo sample should still have usable attacks.
  samples[i]=right?(Math.abs(a+b)>.28*(Math.abs(a)+Math.abs(b))?(a+b)*.5:Math.abs(a)>Math.abs(b)?a:b)/step:a/step
 }
 return {samples,rate}
}
