// Fixed-hop stereo phase-vocoder. One output frame for each input frame;
// synthesis is placed exactly one analysis window later on the sample clock.
const N=2048,H=N/4,R=N*2,MASK=R-1,BINS=N/2+1,PI=Math.PI,TAU=2*PI
const win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(TAU*i/N))
const bit=Uint16Array.from({length:N},(_,i)=>{let r=0;for(let j=1;j<N;j*=2){r=r*2+(i&1);i>>=1}return r})
const co=Float64Array.from({length:N/2},(_,i)=>Math.cos(TAU*i/N)),si=Float64Array.from({length:N/2},(_,i)=>Math.sin(TAU*i/N))
const wrap=x=>x-TAU*Math.round(x/TAU)
function fft(re,im,inverse){
 for(let i=0;i<N;i++){const j=bit[i];if(j>i){const r=re[i],m=im[i];re[i]=re[j];im[i]=im[j];re[j]=r;im[j]=m}}
 for(let size=2;size<=N;size*=2){
  const half=size/2,stride=N/size
  for(let base=0;base<N;base+=size)for(let k=0;k<half;k++){
   const j=base+k,l=j+half,w=k*stride,c=co[w],s=(inverse?1:-1)*si[w],r=re[l]*c-im[l]*s,m=re[l]*s+im[l]*c
   re[l]=re[j]-r;im[l]=im[j]-m;re[j]+=r;im[j]+=m
  }
 }
}
function lane(){
 return {input:new Float64Array(R),out:new Float64Array(R),re:new Float64Array(N),im:new Float64Array(N),
  last:new Float64Array(BINS),phase:new Float64Array(BINS),prior:new Float64Array(BINS),
  mag:new Float64Array(BINS),freq:new Float64Array(BINS),strong:new Float64Array(BINS),seed:new Float64Array(BINS)}
}
function frame(l,at,ratio,reseed){
 const {input,out,re,im,last,phase,prior,mag,freq,strong,seed}=l
 for(let i=0;i<N;i++){re[i]=input[(at-N+i)&MASK]*win[i];im[i]=0}
 fft(re,im,false);mag.fill(0);freq.fill(0);strong.fill(0)
 for(let k=0;k<BINS;k++){
  const p=Math.atan2(im[k],re[k]),m=Math.hypot(re[k],im[k]),center=TAU*k/N
  const actual=center+wrap(p-last[k]-H*center)/H
  last[k]=p
  if(m<1e-8)continue
  const mapped=Math.round(k*ratio)
  if(mapped>=BINS||actual*ratio>PI)continue
  mag[mapped]+=m;freq[mapped]+=m*actual*ratio
  if(m>strong[mapped]){strong[mapped]=m;seed[mapped]=p}
 }
 re.fill(0);im.fill(0)
 for(let k=0;k<BINS;k++){
  const m=mag[k]
  if(m<1e-8){prior[k]=0;continue}
  phase[k]=reseed||prior[k]<1e-8?seed[k]:wrap(phase[k]+H*freq[k]/m)
  prior[k]=m
  re[k]=m*Math.cos(phase[k]);im[k]=k===0||k===N/2?0:m*Math.sin(phase[k])
  if(k>0&&k<N/2){re[N-k]=re[k];im[N-k]=-im[k]}
 }
 fft(re,im,true)
 // Hann analysis + Hann synthesis at 75% overlap sums to 1.5.
 for(let i=0;i<N;i++)out[(at+i)&MASK]+=re[i]*win[i]*2/(3*N)
}
class BdMasterPitch extends AudioWorkletProcessor{
 static get parameterDescriptors(){return [{name:'semitones',defaultValue:0,minValue:-12,maxValue:12,automationRate:'k-rate'}]}
 constructor(){
  super();this.lanes=[lane(),lane()];this.pos=0;this.lastAmount=null
  this.port.onmessage=e=>{
   if(e.data==='clear'){
    this.pos=0;this.lastAmount=null
    for(const l of this.lanes){l.input.fill(0);l.out.fill(0);l.last.fill(0);l.phase.fill(0);l.prior.fill(0)}
   }
  }
 }
 process(inputs,outputs,params){
  const source=inputs[0],dest=outputs[0];if(!dest?.length)return true
  const amount=params.semitones[0],ratio=2**(amount/12)
  for(let i=0;i<dest[0].length;i++){
   const at=this.pos,idx=at&MASK
   for(let c=0;c<2;c++){
    const l=this.lanes[c];l.input[idx]=source?.[c]?.[i]??0
    if(dest[c])dest[c][i]=l.out[idx]
    l.out[idx]=0
   }
   this.pos++
   if(this.pos%H===0){
    const changed=this.lastAmount===null||this.lastAmount!==amount
    this.lastAmount=amount
    for(const l of this.lanes)frame(l,this.pos,ratio,changed)
   }
  }
  return true
 }
}
registerProcessor('bd-master-pitch',BdMasterPitch)
