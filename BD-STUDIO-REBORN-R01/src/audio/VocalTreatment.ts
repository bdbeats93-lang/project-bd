export type TreatmentSettings={clean:boolean;noise:number;compress:boolean;threshold:number;ratio:number;normalize:boolean;target:number;ceiling:number}
export const defaultTreatment:TreatmentSettings={clean:true,noise:55,compress:true,threshold:-18,ratio:3,normalize:true,target:-3,ceiling:-1}
export type TreatmentStats={before:number;after:number;gainDb:number;reductionDb:number;noiseProfile:boolean}
export type TreatmentRequest={channels:Float32Array<ArrayBuffer>[];sampleRate:number;start:number;end:number;settings:TreatmentSettings}
export type TreatmentResult={channels:Float32Array<ArrayBuffer>[];stats:TreatmentStats}
const db=(n:number)=>20*Math.log10(Math.max(1e-8,n))
const amp=(n:number)=>10**(n/20)

/** In-place radix-2 FFT. No dependency, recordings or network. */
function fft(real:Float64Array,imag:Float64Array,inverse=false){
 const n=real.length
 for(let i=1,j=0;i<n;i++){
  let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit
  if(i<j){const x=real[i],y=imag[i];real[i]=real[j];imag[i]=imag[j];real[j]=x;imag[j]=y}
 }
 for(let step=2;step<=n;step*=2){
  const angle=(inverse?2:-2)*Math.PI/step,wr=Math.cos(angle),wi=Math.sin(angle)
  for(let i=0;i<n;i+=step){
   let r=1,s=0
   for(let j=0;j<step/2;j++){
    const a=i+j,b=a+step/2,x=real[b]*r-imag[b]*s,y=real[b]*s+imag[b]*r
    real[b]=real[a]-x;imag[b]=imag[a]-y;real[a]+=x;imag[a]+=y
    const next=r*wr-s*wi;s=r*wi+s*wr;r=next
   }
  }
 }
 if(inverse)for(let i=0;i<n;i++){real[i]/=n;imag[i]/=n}
}
export function noiseReduce(channels:Float32Array<ArrayBuffer>[],sampleRate:number,start:number,end:number,amount:number){
 if(amount<=0)return false
 const size=sampleRate<32000?512:1024,hop=size/2,profileStride=hop*Math.max(1,Math.floor((end-start)/hop/700))
 const slices:{at:number;level:number}[]=[]
 for(let at=start;at+size<=end;at+=profileStride){
  let sum=0
  for(const x of channels)for(let i=at;i<at+size;i+=2)sum+=x[i]*x[i]
  slices.push({at,level:Math.sqrt(sum*2/(size*channels.length))})
 }
 if(slices.length<5)return false
 slices.sort((a,b)=>a.level-b.level)
 const louder=slices[Math.floor(slices.length*.78)].level
 const quiet=slices.filter(x=>x.level>1e-6&&x.level<louder*.38).slice(0,Math.min(32,Math.max(4,Math.ceil(slices.length*.22))))
 // No sufficiently quiet frame: don't estimate a noise profile from foreground voice.
 if(quiet.length<3)return false
 const re=new Float64Array(size),im=new Float64Array(size),window=Float64Array.from({length:size},(_,i)=>Math.sin(Math.PI*(i+.5)/size))
 const fill=(x:Float32Array,at:number)=>{for(let i=0;i<size;i++)re[i]=(x[at+i]??0)*window[i];im.fill(0);fft(re,im)}
 const output=new Float32Array(channels[0].length)
 const strength=amount/100,minGain=amp(-5-amount*.22)
 for(const x of channels){
  const noise=new Float64Array(size/2+1)
  for(const {at} of quiet){
   fill(x,at)
   for(let k=0;k<noise.length;k++)noise[k]+=(re[k]*re[k]+im[k]*im[k])/quiet.length
  }
  // Smooth the rejection over adjacent bins and frames to suppress isolated
  // musical-noise whistles, while allowing loud voice harmonics through.
  const instant=new Float64Array(noise.length),smoothed=new Float64Array(noise.length);smoothed.fill(1)
  output.fill(0)
  for(let at=-hop;at<x.length;at+=hop){
   fill(x,at)
   for(let k=0;k<noise.length;k++){
    const power=re[k]*re[k]+im[k]*im[k]
    const sub=strength*2.7*noise[k]/Math.max(power,1e-14)
    instant[k]=Math.sqrt(Math.max(minGain*minGain,1-sub))
   }
   for(let k=0;k<noise.length;k++){
    const mid=instant[k],near=.16*((instant[k-1]??mid)+(instant[k+1]??mid))+.68*mid
    const target=Math.max(mid*.92,near)
    const gain=smoothed[k]+=((target-smoothed[k])*(target<smoothed[k]?.64:.92))
    re[k]*=gain;im[k]*=gain
    if(k>0&&k<size/2){re[size-k]*=gain;im[size-k]*=gain}
   }
   fft(re,im,true)
   for(let i=Math.max(0,-at);i<size&&at+i<x.length;i++)output[at+i]+=re[i]*window[i]
  }
  x.set(output)
 }
 return true
}
function peak(channels:Float32Array[],start:number,end:number){
 let peak=0
 for(const x of channels)for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(x[i]))
 return peak
}

export function vocalTreatment({channels,sampleRate,start,end,settings:s}:TreatmentRequest):TreatmentResult{
 if(!channels.length||!channels[0].length||end<=start)throw new Error('Empty vocal selection')
 const before=peak(channels,start,end)
 const noiseProfile=noiseReduce(channels,sampleRate,start,end,s.noise)
 if(s.clean){
  // Gentle 68 Hz first-order high pass followed by a stereo-linked downward expander.
  const a=Math.exp(-2*Math.PI*68/sampleRate)
  for(const x of channels){let prev=0,last=0;for(let i=0;i<x.length;i++){last=a*(last+x[i]-prev);prev=x[i];x[i]=last}}
 }
 let envelope=0,compressorGain=1,expanderGain=1,reductionDb=0
 const rise=1-Math.exp(-1/(.003*sampleRate)),fall=1-Math.exp(-1/(.08*sampleRate)),glide=1-Math.exp(-1/(.002*sampleRate))
 if(s.compress||s.clean)for(let i=0;i<channels[0].length;i++){
  let v=0
  for(const x of channels)v=Math.max(v,Math.abs(x[i]))
  envelope+=(v-envelope)*(v>envelope?rise:fall)
  const measured=db(envelope)
  const down=s.clean?amp(Math.max(-17,Math.min(0,(measured+48)*1.3))):1
  const downComp=s.compress?amp(Math.min(0,(s.threshold-measured)*(1-1/Math.max(1,s.ratio)))):1
  compressorGain+=(downComp-compressorGain)*glide
  expanderGain+=(down-expanderGain)*(down>expanderGain?rise:fall)
  if(i>=start&&i<end)reductionDb=Math.max(reductionDb,-db(compressorGain))
  for(const x of channels)x[i]*=expanderGain*compressorGain
 }
 const measuredPeak=peak(channels,start,end)
 const target=amp(Math.min(s.target,s.ceiling)),gain=s.normalize&&measuredPeak>1e-6?Math.min(8,target/measuredPeak):1
 const ceiling=amp(s.ceiling)
 let limiter=1
 for(let i=0;i<channels[0].length;i++){
  let v=0
  for(const x of channels)v=Math.max(v,Math.abs(x[i])*gain)
  const limit=v>ceiling?ceiling/v:1
  limiter=Math.min(limit,limiter+(1-limiter)*fall)
  for(const x of channels)x[i]*=gain*limiter
 }
 return {channels,stats:{before:db(before),after:db(peak(channels,start,end)),gainDb:db(gain),reductionDb,noiseProfile}}
}
