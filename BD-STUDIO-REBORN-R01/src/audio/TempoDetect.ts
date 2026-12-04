export type TempoResult={bpm:number;confidence:'strong'|'tentative';alternatives:number[]}
type Pulse={time:number;level:number}
type Candidate={bpm:number;correlation:number;score:number;period:number;adjacent:number;phase:number;events:Pulse[];view:number}
const round=(bpm:number)=>Math.round(bpm*10)/10
const median=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:0}
const envelopeHz=200
const bpmMin=45,bpmMax=240

/** Parse an explicit BPM tag only. For example, 808_164Bpm.wav has a tempo
 * tag; 808_164.wav does not. This independent hint is not audio evidence. */
export function tempoFromFilename(name:string){
 const marker=name.normalize('NFKC').matchAll(/(?:^|[^\d.,])(\d{2,3}(?:[.,]\d{1,2})?)\s*[-_ ]?\s*bpm(?=$|[^a-z0-9])|(?:^|[^a-z0-9])bpm\s*[-_ ]?\s*(\d{2,3}(?:[.,]\d{1,2})?)(?=$|[^\d.,]|\.(?!\d))/gi)
 const found=new Set<number>()
 for(const match of marker){
  const value=Number((match[1]??match[2]).replace(',','.'))
  if(Number.isFinite(value)&&value>=40&&value<=300)found.add(round(value))
 }
 return found.size===1?[...found][0]:undefined
}

/** Spectrum novelty catches harmonic movement and bass notes even where a
 * heavily limited mix or a legato loop has a nearly constant amplitude. */
function spectralFlux(samples:Float32Array,rate:number,hop:number,n:number){
 const windowSize=256,bins=windowSize/2
 const order=new Uint16Array(windowSize),win=new Float32Array(windowSize),cos=new Float32Array(bins),sin=new Float32Array(bins)
 const real=new Float32Array(windowSize),imag=new Float32Array(windowSize),previous=new Float32Array(bins),result=new Float32Array(n)
 for(let i=0;i<windowSize;i++){
  let bits=0;for(let j=0;j<8;j++)bits=(bits<<1)|(i>>j&1);order[i]=bits;win[i]=.5-.5*Math.cos(i/(windowSize-1)*Math.PI*2)
  if(i<bins){cos[i]=Math.cos(-i*Math.PI/bins);sin[i]=Math.sin(-i*Math.PI/bins)}
 }
 let history=0
 for(let f=0;f<n;f+=2){
  const start=f*hop-(windowSize>>1)
  for(let i=0;i<windowSize;i++){real[order[i]]=(samples[start+i]||0)*win[i];imag[order[i]]=0}
  for(let len=2;len<=windowSize;len<<=1){
   const half=len>>1,step=windowSize/len
   for(let from=0;from<windowSize;from+=len)for(let k=0;k<half;k++){
    const a=from+k,b=a+half,c=cos[k*step],s=sin[k*step]
    const vr=real[b]*c-imag[b]*s,vi=real[b]*s+imag[b]*c
    real[b]=real[a]-vr;imag[b]=imag[a]-vi;real[a]+=vr;imag[a]+=vi
   }
  }
  let flux=0
  for(let i=2;i<bins;i++){
   const current=Math.hypot(real[i],imag[i]),compressed=Math.log1p(current*(i*rate/windowSize<320?.13:.25))
   // The floor discards bin-to-bin phase flutter in a sustained pure tone.
   flux+=Math.max(0,compressed-previous[i]-.009)
   previous[i]=compressed
  }
  if(f>8){result[f]=flux;result[f-1]=(flux+history)*.5}
  history=flux
 }
 return result
}

function peaks(novelty:Float32Array,frameRate:number,relative:number,minGap:number){
 let max=0;for(const value of novelty)max=Math.max(max,value)
 if(max<.025)return []
 const threshold=Math.max(.033,max*relative,median([...novelty])*2.05)
 const events:Pulse[]=[],guard=Math.round(frameRate*minGap)
 for(let i=8;i<novelty.length-2;i++){
  const v=novelty[i]
  if(v<=threshold||v<novelty[i-1]||v<=novelty[i+1])continue
  const previous=events.at(-1),denom=novelty[i-1]-2*v+novelty[i+1]
  const time=i+(denom<0?.5*(novelty[i-1]-novelty[i+1])/denom:0),level=v/max
  if(previous&&time-previous.time<guard){if(level>previous.level)events[events.length-1]={time,level}}
  else events.push({time,level})
 }
 return events
}

function analyseView(events:Pulse[],f:number,n:number,view:number){
 if(events.length<3||events.at(-1)!.time-events[0].time<f*.53)return []
 const pulses=new Float32Array(n),width=view===0?2.45:3.0
 for(const e of events)for(let k=Math.max(0,Math.floor(e.time)-5);k<Math.min(n,Math.ceil(e.time)+6);k++)
  pulses[k]+=Math.sqrt(e.level)*Math.exp(-(((k-e.time)/width)**2))
 const first=Math.max(2,Math.floor(f*60/bpmMax)-2),last=Math.min(n-3,Math.ceil(f*60/bpmMin)+2)
 const ac=new Float32Array(last+2)
 for(let lag=first-1;lag<=last+1;lag++){
  let dot=0,ea=0,eb=0
  for(let i=lag;i<n;i++){const a=pulses[i],b=pulses[i-lag];dot+=a*b;ea+=a*a;eb+=b*b}
  ac[lag]=dot/Math.max(1e-10,Math.sqrt(ea*eb))
 }
 const candidates:Candidate[]=[]
 for(let i=first;i<=last;i++){
  const corr=ac[i]
  if(corr<.20||corr<ac[i-1]||corr<=ac[i+1])continue
  const denom=ac[i-1]-2*corr+ac[i+1],lag=i+(denom<0?.5*(ac[i-1]-ac[i+1])/denom:0)
  const bpm=60*f/lag
  if(bpm<bpmMin||bpm>bpmMax||lag*1.72>events.at(-1)!.time-events[0].time)continue
  let fit=0,total=0
  for(let j=1;j<events.length;j++){
   const a=events[j-1],b=events[j],d=b.time-a.time,w=Math.sqrt(Math.min(a.level,b.level))
   fit+=w*Math.exp(-(((d-lag)/Math.max(3,lag*.065))**2));total+=w
  }
  const adjacent=fit/total
  let x=0,y=0,weight=0
  for(const event of events){
   const phase=event.time*2*Math.PI/lag,w=Math.sqrt(event.level)
   x+=w*Math.cos(phase);y+=w*Math.sin(phase);weight+=w
  }
  const phase=Math.hypot(x,y)/weight
  // Correcting for one correlation at the edge reduces coin-flips on tiny snippets.
  const repeated=Math.min(1,(events.at(-1)!.time-events[0].time)/lag/4)
  const score=(corr*(.66+.16*adjacent+.18*phase)+.055*adjacent+(bpm>=72&&bpm<=188?.016:0))*(.84+.16*repeated)
  candidates.push({bpm,correlation:corr,score,period:lag,adjacent,phase,events,view})
 }
 return candidates.sort((a,b)=>b.score-a.score).slice(0,8)
}

// When transient offsets differ from beat to beat, a recurring strong accent
// or chord change can still anchor a bar. This yields only a tentative 4/4 fit.
function phraseTempo(views:Float32Array[],f:number,n:number):TempoResult|null {
 const first=Math.round(f*1.04),last=Math.min(Math.round(f*4),Math.floor(n/2.5))
 const vote=new Float32Array(last+2)
 const agreement=new Float32Array(last+2)
 if(last<=first)return null
 for(const signal of views){
  const events=peaks(signal,f,.24,.11)
  const span=(events.at(-1)?.time??0)-(events[0]?.time??0)
  if(events.length<4||span<f*2.7)continue
  const indexed=new Float32Array(last+2)
  let weight=0
  for(const a of events)weight+=a.level*a.level
  for(let i=0;i<events.length;i++)for(let j=i+1;j<events.length;j++){
   const a=events[i],b=events[j],d=b.time-a.time
   if(d>last+12)break
   if(d<first-12)continue
   const power=a.level*b.level,window=5.8
   for(let lag=Math.max(first,Math.ceil(d-12));lag<=Math.min(last,Math.floor(d+12));lag++)
    indexed[lag]+=power*Math.exp(-(((d-lag)/window)**2))
  }
  for(let lag=first;lag<=last;lag++){
   const z=indexed[lag]/weight*Math.min(1.48,n/(n-lag))
   vote[lag]+=z
   if(z>.21)agreement[lag]++
  }
 }
 let best=0,score=0
 for(let lag=first+1;lag<last;lag++){
  if(agreement[lag]<2||vote[lag]<1.05||vote[lag]<vote[lag-1]||vote[lag]<=vote[lag+1])continue
  const rank=vote[lag]+.12*agreement[lag]-(lag/f>2.9?.08:0)
  if(rank>score){score=rank;best=lag}
 }
 if(!best)return null
 const refine=(i:number)=>{
  const den=vote[i-1]-2*vote[i]+vote[i+1]
  return i+(den<0?.5*(vote[i-1]-vote[i+1])/den:0)
 }
 // Report the earlier repeating accent when a recording supports both the
 // bar and two-bar timing. Keep the separately measured slow reading visible.
 const slower=best
 let shorter=0
 for(let lag=Math.max(first+1,Math.floor(best*.48));lag<=Math.min(last-1,Math.ceil(best*.522));lag++){
  if(agreement[lag]<3||vote[lag]<vote[best]*.84||vote[lag]<vote[lag-1]||vote[lag]<=vote[lag+1]||240*f/lag>192)continue
  if(!shorter||vote[lag]>vote[shorter])shorter=lag
 }
 if(shorter)best=shorter
 const bpm=round(240*f/refine(best))
 const half=shorter?240*f/refine(slower):bpm/2
 return {bpm,confidence:'tentative',alternatives:[half,bpm*2].filter(v=>v>=40&&v<=240).map(round)}
}

export function detectTempo(samples:Float32Array,rate:number):TempoResult|null {
 if(!Number.isFinite(rate)||rate<1000)return null
 const hop=Math.round(rate/envelopeHz),frameRate=rate/hop,n=Math.floor(samples.length/hop)
 if(n<frameRate*.64)return null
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
 const bands=envelopes.map(env=>{
  let max=0;for(const value of env)max=Math.max(max,value)
  const band=new Float32Array(n)
  if(max<peak*.009)return band
  const g=15/max
  let base=0
  for(let i=0;i<n;i++){
   const x=Math.log1p(env[i]*g)
   if(i>9)band[i]=Math.max(0,x-base-.041)
   base+=(x-base)*(x>base?.6:.10)
  }
  return band
 })
 const balance=new Float32Array(n)
 for(let i=0;i<n;i++)balance[i]=1.18*bands[0][i]+bands[1][i]+.64*bands[2][i]
 const flux=spectralFlux(samples,rate,hop,n)
 const fallback=()=>phraseTempo([balance,...bands,flux],frameRate,n)
 const all=[
  analyseView(peaks(balance,frameRate,.095,.082),frameRate,n,0),
  analyseView(peaks(bands[0],frameRate,.12,.086),frameRate,n,1),
  analyseView(peaks(bands[1],frameRate,.14,.071),frameRate,n,2),
  analyseView(peaks(flux,frameRate,.115,.072),frameRate,n,3),
 ].flat()
 if(!all.length)return fallback()
 const strength=(c:Candidate)=>c.score+
  .048*new Set(all.filter(other=>other.view!==c.view&&Math.abs(other.bpm/c.bpm-1)<.021&&other.correlation>=.28).map(other=>other.view)).size+
  (c.view===0?.025:c.view===1?.018:0)
 all.sort((a,b)=>strength(b)-strength(a))
 let best=all[0]
 if(!best||best.correlation<.28||(best.correlation<.36&&best.adjacent<.30&&best.phase<.48))return fallback()
 // In a dense groove the strongest autocorrelation may be the whole riff,
 // not the beat. Fold to a subdivision only when independent views agree
 // and the narrower pulse better aligns the actual transients.
 if(best.bpm<72&&best.adjacent<.30&&best.phase<.48){
  const folded=all.find(c=>c.bpm>=80&&c.bpm<=192&&c.correlation>=.49&&c.phase>=Math.max(.34,best.phase+.21)&&
   [2,3,4].some(r=>Math.abs(c.bpm/best.bpm-r)<.07)&&
   new Set(all.filter(other=>Math.abs(other.bpm/c.bpm-1)<.021&&other.correlation>=.28).map(other=>other.view)).size>=3)
  if(folded)best=folded
 }
 const span=(best.events.at(-1)!.time-best.events[0].time)/frameRate
 if(span<2.1&&(best.events.length<3||best.correlation<.49||best.adjacent<.54))return null
 // Prefer the finer pulse only where another beat fits almost as well and the
 // measured hits strongly support its shorter adjacent spacing.
 const quicker=all.find(c=>Math.abs(c.bpm/best.bpm-2)<.045&&c.adjacent>best.adjacent+.34&&strength(c)>=strength(best)-.075)
 if(quicker)best=quicker
 const intervals=[]
 for(let j=1;j<best.events.length;j++){
  const d=best.events[j].time-best.events[j-1].time,k=Math.round(d/best.period)
  if(k>=1&&k<=4&&Math.abs(d/k-best.period)<best.period*.075)intervals.push(d/k)
 }
 const lag=intervals.length>=4?.34*best.period+.66*median(intervals):best.period
 const bpm=round(60*frameRate/lag)
 const alternatives=[bpm/2,bpm*2].filter(v=>v>=40&&v<=240).map(round)
 const competing=all.find(c=>c.correlation>=.35&&strength(c)>=strength(best)-.065&&[.5,1,2].every(r=>Math.abs(c.bpm/bpm-r)>.035))
 if(competing)alternatives.push(round(competing.bpm))
 const strong=span>=2.6&&best.correlation>=.56&&best.events.length>=7&&best.adjacent>=.38&&!competing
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
