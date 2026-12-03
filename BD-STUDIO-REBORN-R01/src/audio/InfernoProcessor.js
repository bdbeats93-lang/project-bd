// YIN-style difference tracker on a decimated mono guide; stereo, period-synchronous dual-tap resynthesis.
// A fixed alignment delay lets unvoiced consonants crossfade to unprocessed audio without a timing jump.
class InfernoProcessor extends AudioWorkletProcessor {
 static get parameterDescriptors(){
  return [['amount',50,0,100],['retune',40,0,300],['humanize',40,0,100],['vibrato',65,0,100],['flex',8,0,65],['reference',440,415,466],['fine',0,-50,50]].map(([name,defaultValue,minValue,maxValue])=>({name,defaultValue,minValue,maxValue,automationRate:'k-rate'}))
 }
 constructor(options){
  super()
  this.factor=sampleRate>92000?8:4
  this.rate=sampleRate/this.factor
  this.size=16384
  this.rings=[new Float32Array(this.size),new Float32Array(this.size)]
  this.analysis=new Float32Array(4096)
  this.window=Math.round(this.rate*.018)
  this.curve=new Float32Array(Math.ceil(this.rate/48)+3)
  this.latency=Math.ceil(sampleRate*.024)
  this.phase=.5;this.write=0;this.samples=0;this.j=0;this.acc=0
  this.wet=0;this.shift=0;this.goal=0;this.period=sampleRate/200;this.nextPeriod=this.period;this.valid=false
  this.center=null;this.target=null;this.held=0;this.frame=0;this.lost=0;this.dc=0
  this.settings=options.processorOptions??{key:0,scale:'major',notes:2741,amount:50,retune:40,humanize:40,vibrato:65,flex:8,reference:440,fine:0,range:'wide'}
  this.port.onmessage=({data})=>{this.settings=data}
 }
 analyze(){
  const s=this.settings,a=this.analysis, mask=a.length-1, span=this.window
  const [low,high]=s.range==='low'?[50,420]:s.range==='high'?[120,1100]:[55,1000]
  const min=Math.max(2,Math.floor(this.rate/high)),max=Math.min(this.curve.length-2,Math.ceil(this.rate/low))
  const end=this.j-max-1,start=end-span
  let energy=0,position=0,confidence=0
  for(let i=0;i<span;i++){const x=a[(start+i)&mask];energy+=x*x}
  if(energy/span>0.0000025){
   let cumulative=0
   for(let lag=1;lag<=max+1;lag++){
    let sum=0
    for(let i=0;i<span;i+=2){const p=start+i,x=a[p&mask]-a[(p+lag)&mask];sum+=x*x}
    cumulative+=sum;this.curve[lag]=cumulative>1e-12?sum*lag/cumulative:1
   }
   let best=0
   for(let lag=min;lag<=max;lag++){
    const c=this.curve[lag]
    if(c<=this.curve[lag-1]&&c<this.curve[lag+1]){
     if(!best||c<this.curve[best])best=lag
     if(c<.15){best=lag;break}
    }
   }
   if(best&&this.curve[best]<.23){
    const l=this.curve[best-1],m=this.curve[best],r=this.curve[best+1],den=l-2*m+r
    position=best+(Math.abs(den)>1e-8?Math.max(-.5,Math.min(.5,.5*(l-r)/den)):0)
    confidence=1-m
   }
  }
  let readout=null
  if(position){
   this.lost=0
   this.nextPeriod=position*this.factor
   const midi=69+12*Math.log2(this.rate/position/s.reference)
   const jump=this.center===null||Math.abs(this.center-midi)>.82
   this.center=jump?midi:.88*this.center+.12*midi
   let note=null,distance=Infinity
   for(let n=Math.floor(this.center)-12;n<=Math.ceil(this.center)+12;n++){
    if(!(s.notes&(1<<((n%12+12)%12))))continue
    const d=Math.abs(n+s.fine/100-this.center)
    if(d<distance){distance=d;note=n}
   }
   if(note!==null&&this.target!==null&&note!==this.target&&(s.notes&(1<<((this.target%12+12)%12)))&&Math.abs(this.center-this.target-s.fine/100)<distance+.16)note=this.target
   this.held=note===this.target&&!jump?this.held+1:0;this.target=note
   if(note!==null){
    const deviation=note+s.fine/100-(midi+(this.center-midi)*s.vibrato/100)
    const flex=s.flex/100
    const relaxed=1-s.humanize/100*.78*Math.min(1,this.held/38)
    this.goal=Math.sign(deviation)*Math.max(0,Math.abs(deviation)-flex)*s.amount/100*relaxed
    this.valid=s.amount>0
    readout={input:midi,target:note+s.fine/100,correction:this.shift,confidence,position:this.samples/sampleRate}
   }else{this.goal=0;this.valid=false}
  }else if(++this.lost>=2){this.goal=0;this.valid=false;this.center=null;this.target=null;this.held=0}
  if(this.frame++%2===0)this.port.postMessage(readout)
 }
 process(inputs,outputs,parameters){
  const s=this.settings
  s.amount=parameters.amount[0];s.retune=parameters.retune[0];s.humanize=parameters.humanize[0];s.vibrato=parameters.vibrato[0];s.flex=parameters.flex[0];s.reference=parameters.reference[0];s.fine=parameters.fine[0]
  const out=outputs[0],source=inputs[0]
  if(!out?.length)return true
  const left=source?.[0],right=source?.[1]??left,mask=this.size-1
  const alpha=1-Math.exp(-1/(sampleRate*(2+this.settings.retune)/1000))
  const wetAlpha=1-Math.exp(-1/(sampleRate*.008))
  for(let i=0;i<out[0].length;i++){
   const l=left?.[i]??0,r=right?.[i]??0
   this.rings[0][this.write]=l;this.rings[1][this.write]=r
   const mix=(l+r)*.5
   this.dc+=.003*(mix-this.dc);this.acc+=mix-this.dc
   this.samples++
   if(this.samples%this.factor===0){
    this.analysis[this.j++&(this.analysis.length-1)]=this.acc/this.factor
    this.acc=0
    if(this.j>this.window+this.curve.length&&this.j%Math.round(this.rate*.012)===0)this.analyze()
   }
   this.shift+=alpha*(this.goal-this.shift)
   this.period+=.004*(this.nextPeriod-this.period)
   const span=this.period*2
   this.phase+= (1-2**(this.shift/12))/span
   this.phase-=Math.floor(this.phase)
   const p=this.phase,q=(p+.5)%1,w=.5-.5*Math.cos(p*2*Math.PI)
   const desired=this.valid?Math.min(1,Math.abs(this.shift)*60):0
   this.wet+=wetAlpha*(desired-this.wet)
   const base=this.write-this.latency
   const x=base-(p-.5)*span,y=base-(q-.5)*span,j=Math.floor(x),k=Math.floor(y),u=x-j,v=y-k
   for(let c=0;c<out.length;c++){
    const a=this.rings[c]??this.rings[0],dry=a[base&mask]
    const b=a[j&mask],d=a[k&mask]
    const shifted=(b+(a[(j+1)&mask]-b)*u)*w+(d+(a[(k+1)&mask]-d)*v)*(1-w)
    out[c][i]=this.settings.amount===0||!this.settings.notes?(c===0?l:r):dry+(shifted-dry)*this.wet
   }
   this.write=(this.write+1)&mask
  }
  return true
 }
}
registerProcessor('bd-inferno-r13',InfernoProcessor)
