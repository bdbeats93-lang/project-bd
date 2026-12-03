// Experimental monophonic streaming pitch correction; dual overlapping delay taps.
export type TuneSettings={key:number;minor:boolean;amount:number;speed:number}
export type TuneReadout={input:number;target:number;correction:number;confidence:number}
export function createLiveTune(ctx:BaseAudioContext){
 const node=ctx.createScriptProcessor(2048,2,2),size=16384
 const ring=[new Float32Array(size),new Float32Array(size)]
 const minLag=Math.floor(ctx.sampleRate/650),maxLag=Math.min(1024,Math.floor(ctx.sampleRate/75))
 const scores=new Float32Array(maxLag+2)
 let write=0,phase=0,ratio=1
 let settings:TuneSettings={key:0,minor:false,amount:50,speed:70}
 let last: TuneReadout|null=null,lastTime=0
 node.onaudioprocess=e=>{
  const x=e.inputBuffer.getChannelData(0),rate=ctx.sampleRate
  let energy=0
  for(let i=0;i<x.length;i+=4)energy+=x[i]*x[i]
  let pitchLag=0,confidence=0
  if(energy>.008){
   for(let lag=minLag-1;lag<=maxLag+1;lag++){
    let xy=0,xx=0,yy=0
    for(let i=0;i<x.length-lag;i+=6){const a=x[i],b=x[i+lag];xy+=a*b;xx+=a*a;yy+=b*b}
    scores[lag]=xy/Math.sqrt(xx*yy+1e-12)
   }
   for(let lag=minLag;lag<=maxLag;lag++)if(scores[lag]>confidence&&scores[lag]>=scores[lag-1]&&scores[lag]>scores[lag+1])confidence=scores[lag]
   if(confidence>.72)for(let lag=minLag;lag<=maxLag;lag++){
    const [left,peak,right]=[scores[lag-1],scores[lag],scores[lag+1]]
    if(peak>=Math.max(.72,confidence*.92)&&peak>=left&&peak>right){
     const curvature=left-2*peak+right
     pitchLag=lag+(curvature ? .5*(left-right)/curvature : 0)
     confidence=peak;break
    }
   }
  }
  let target=1
  last=null
  if(pitchLag){
   const midi=69+12*Math.log2(rate/pitchLag/440),scale=settings.minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]
   let note=Math.round(midi),dist=Infinity
   for(let k=Math.floor(midi)-3;k<=Math.ceil(midi)+3;k++)if(scale.includes(((k-settings.key)%12+12)%12)&&Math.abs(k-midi)<dist){note=k;dist=Math.abs(k-midi)}
   const correction=(note-midi)*settings.amount/100
   target=2**(correction/12)
   last={input:midi,target:note,correction,confidence};lastTime=ctx.currentTime
  }
  const span=Math.round(rate*.035),alpha=.0002+settings.speed*.00004
  const read=(a:Float32Array,d:number)=>{const p=(write-d+size)%size,j=Math.floor(p);return a[j]+(a[(j+1)%size]-a[j])*(p-j)}
  const out=[e.outputBuffer.getChannelData(0),e.outputBuffer.getChannelData(1)]
  const incoming=[x,e.inputBuffer.getChannelData(Math.min(1,e.inputBuffer.numberOfChannels-1))]
  for(let i=0;i<x.length;i++){
   ratio+=(target-ratio)*alpha;phase=(phase+(1-ratio)/span+1)%1
   const p2=(phase+.5)%1,w=.5-.5*Math.cos(2*Math.PI*phase)
   for(let c=0;c<2;c++){const a=ring[c],v=incoming[c][i];a[write]=v;out[c][i]=settings.amount===0?v:read(a,2+phase*span)*w+read(a,2+p2*span)*(1-w)}
   write=(write+1)%size
  }
 }
 return {node,update:(s:TuneSettings)=>{settings=s},readout:()=>ctx.currentTime-lastTime<.3?last:null}
}
