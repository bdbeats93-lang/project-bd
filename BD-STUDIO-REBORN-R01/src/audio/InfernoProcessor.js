// The key learner consumes raw, confident note centers, never the corrected audio.
// Relative keys share a scale mask; a separate tonic test avoids guessing between them.
const noteClass=n=>(n%12+12)%12
const ALL_NOTES=4095
const keyProfiles={major:[1.25,0,.40,0,.73,.60,0,1.00,0,.50,0,.28],minor:[1.25,0,.40,.73,0,.60,0,1.00,.38,0,.43,0]}
const keyCandidates=Object.entries(keyProfiles).flatMap(([scale,profile])=>Array.from({length:12},(_,key)=>{
 const mask=profile.reduce((m,w,i)=>w?m|1<<noteClass(i+key):m,0)
 return {scale,profile,key,mask}
}))
// Pitch tracking on a decimated stereo-aware guide; linked, period-synchronous stereo resynthesis.
// A fixed alignment delay lets unvoiced consonants crossfade to unprocessed audio without a timing jump.
class InfernoProcessor extends AudioWorkletProcessor {
 static get parameterDescriptors(){
  return [['amount',50,0,100],['retune',40,0,300],['humanize',40,0,100],['vibrato',65,0,100],['flex',8,0,65],['reference',440,415,466],['fine',0,-50,50]].map(([name,defaultValue,minValue,maxValue])=>({name,defaultValue,minValue,maxValue,automationRate:'k-rate'}))
 }
 constructor(options){
  super()
  this.factor=sampleRate>92000?4:2
  this.rate=sampleRate/this.factor
  this.size=16384
  this.rings=[new Float32Array(this.size),new Float32Array(this.size)]
  this.guideLeft=new Float32Array(4096);this.guideRight=new Float32Array(4096)
  this.analysisHop=Math.max(1,Math.round(this.rate*.010))
  this.window=Math.round(this.rate*.026)
  this.curve=new Float32Array(Math.ceil(this.rate/40)+4)
  this.guide=new Float32Array(this.window+this.curve.length+2)
  // Worst-case tap lead is one 40 Hz period. Leave room at the low end
  // so even the forward read points always address a written sample.
  this.latency=Math.ceil(sampleRate*.032)
  this.phase=.5;this.write=0;this.samples=0;this.j=0;this.accL=0;this.accR=0
  this.wet=0;this.shift=0;this.goal=0;this.period=sampleRate/200;this.nextPeriod=this.period;this.valid=false
  this.center=null;this.target=null;this.held=0;this.frame=0;this.lost=0;this.dcL=0;this.dcR=0;this.previousLag=0;this.confidence=0
  this.settings=options.processorOptions??{key:0,scale:'major',notes:2741,amount:50,retune:40,humanize:40,vibrato:65,flex:8,reference:440,fine:0,range:'wide'}
  this.autoRevision=0
  this.autoVotes=new Float64Array(12);this.autoCadences=new Float64Array(12)
  this.resetKey(false)
  this.port.onmessage=({data})=>{
   if(data?.kind==='resetAutoKey'){if(this.settings.autoKey){this.autoRevision=data.revision??this.autoRevision;this.resetKey()}return}
   const previous=this.settings
   this.settings=data
   this.autoRevision=data.autoRevision??this.autoRevision
   if(!!previous.autoKey!==!!data.autoKey||data.autoKey&&Math.abs(previous.reference-data.reference)>5)this.resetKey(!!data.autoKey)
  }
 }
 resetKey(publish=true){
  this.autoVotes.fill(0);this.autoCadences.fill(0);this.autoMask=ALL_NOTES
  this.autoFrames=0;this.autoRun=0;this.autoLast=null;this.autoTail=null;this.autoGap=0
  this.autoCandidate=null;this.autoChecks=0;this.autoLock=null;this.autoMotion=0;this.autoPreviousMidi=null
  if(publish)this.port.postMessage({kind:'autoKey',revision:this.autoRevision,state:'learning',key:null,scale:null,notes:ALL_NOTES,confidence:0})
 }
 learnKey(midi,confidence){
  if(this.autoLock)return
  if(midi===null||confidence<.86){
   this.autoLast=null;this.autoRun=0
   if(++this.autoGap===16&&this.autoTail!==null){this.autoCadences[this.autoTail]+=1;this.autoTail=null}
   return
  }
  this.autoGap=0
  const nearest=Math.round(midi),pitch=noteClass(nearest),deviation=Math.abs(midi-nearest)
  if(pitch!==this.autoLast){this.autoLast=pitch;this.autoRun=0}
  if(++this.autoRun<6||deviation>.475)return
  this.autoTail=pitch
  if(this.autoRun>48&&this.autoRun%4!==0)return // One held note cannot dominate a long phrase.
  const votes=this.autoVotes,cadences=this.autoCadences
  if(++this.autoFrames%24===0&&this.autoFrames>650){for(let i=0;i<12;i++){votes[i]*=.96;cadences[i]*=.96}}
  votes[pitch]+=(.75+.25*confidence)*(1-deviation*.72)
  if(this.autoFrames<145||this.autoFrames%24!==0)return
  let sum=0,count=0
  for(let i=0;i<12;i++){sum+=votes[i];if(votes[i]>3.2)count++}
  if(count<5)return
  // Coverage dominates. The weighted scale degrees only rank fitting masks
  // and identify tonic vs. relative mode using sustained and phrase-final notes.
  const ranked=keyCandidates.map(k=>{
   let count=0,character=0
   for(let i=0;i<12;i++){
    const degree=noteClass(i-k.key)
    if(k.mask&(1<<i))count+=votes[i]
    character+=votes[i]*k.profile[degree]
   }
   const fit=count/sum
   return {...k,fit,score:fit+character/sum*.33+Math.min(.11,cadences[k.key]*.025)}
  }).sort((a,b)=>b.score-a.score)
  const leader=ranked[0],alternative=ranked.find(k=>k.mask!==leader.mask),relative=ranked.find(k=>k.mask===leader.mask&&k.key!==leader.key)
  const maskGap=leader.score-alternative.score,tonicGap=leader.score-relative.score
  const confident=leader.fit>=.92&&maskGap>.032&&tonicGap>.026&&votes[leader.key]>sum*.115
  if(!confident){this.autoCandidate=null;this.autoChecks=0;return}
  const signature=leader.key+leader.scale
  if(signature!==this.autoCandidate){this.autoCandidate=signature;this.autoChecks=0}
  if(++this.autoChecks<3)return
  this.autoMask=leader.mask
  this.autoLock={kind:'autoKey',revision:this.autoRevision,state:'locked',key:leader.key,scale:leader.scale,notes:leader.mask,
   confidence:Math.min(.99,leader.fit*(.73+Math.min(.25,maskGap+tonicGap)))}
  this.port.postMessage(this.autoLock)
 }
 analyze(){
  const s=this.settings,lft=this.guideLeft,rgt=this.guideRight,mask=lft.length-1,span=this.window
  const [low,high]=s.range==='low'?[40,440]:s.range==='high'?[105,1600]:[42,1450]
  const min=Math.max(2,Math.floor(this.rate/high)),max=Math.min(this.curve.length-2,Math.ceil(this.rate/low))
  // Analyze around the delayed audio's position, not the current input head.
  const start=this.j-max-2-span
  let lEnergy=0,rEnergy=0,midEnergy=0
  for(let i=0;i<span+max;i+=2){
   const p=(start+i)&mask,l=lft[p],r=rgt[p],m=(l+r)*.5
   lEnergy+=l*l;rEnergy+=r*r;midEnergy+=m*m
  }
  const dominant=Math.max(lEnergy,rEnergy)
  // A duplicated or centered vocal uses mid; anti-phase stereo or a heavily
  // imbalanced double uses the stronger channel instead of canceling the guide.
  const guide=midEnergy>=dominant*.24?0:lEnergy>=rEnergy?1:2
  let position=0,confidence=0
  if(dominant/Math.ceil((span+max)/2)>2.0e-7){
   // Prepare once per hop so the hot YIN loop does contiguous reads,
   // independent of stereo guide choice and ring-buffer wraparound.
   const mono=this.guide
   for(let i=0;i<span+max+2;i++){
    const at=(start+i)&mask
    mono[i]=guide===1?lft[at]:guide===2?rgt[at]:(lft[at]+rgt[at])*.5
   }
   let cumulative=0
   for(let lag=1;lag<=max+1;lag++){
    let sum=0
    for(let i=0;i<span;i+=2){
     const d=mono[i]-mono[i+lag]
     sum+=d*d
    }
    cumulative+=sum;this.curve[lag]=cumulative>1e-14?sum*lag/cumulative:1
   }
   let first=0,best=0
   for(let lag=min;lag<=max;lag++){
    const c=this.curve[lag]
    if(c<=this.curve[lag-1]&&c<this.curve[lag+1]){
     if(!best||c<this.curve[best])best=lag
     if(!first&&c<.16)first=lag
    }
   }
   let pick=first||best
   if(pick){
    // Repeated periods of a pure note are not alternative fundamentals. Only
    // prefer a longer candidate if it substantially explains the waveform
    // better, or remains close to a genuinely tracked recent period.
    for(let lag=Math.ceil(pick*1.9);lag<=Math.min(max,Math.floor(pick*3.1));lag++){
     const c=this.curve[lag]
     if(!(c<=this.curve[lag-1]&&c<this.curve[lag+1]))continue
     const multiple=lag/pick
     if(Math.abs(multiple-Math.round(multiple))>.10)continue
     const previous=this.previousLag>0&&Math.abs(lag-this.previousLag)/this.previousLag<.09
     if(this.curve[pick]-c>.065||(previous&&this.curve[pick]-c>.013)){pick=lag;break}
    }
   }
   // If a clearly periodic waveform is above the selected ceiling, do not
   // treat its later repetitions as an in-range octave.
   if(pick)for(let lag=2;lag<min;lag++){
    const c=this.curve[lag]
    const left=this.curve[lag-1],right=this.curve[lag+1]
    if(c<=left&&c<right){
     const den=left-2*c+right
     const offset=den>1e-8?.5*(left-right)/den:0
     const refined=c-.5*den*offset*offset
     if(lag+offset<this.rate/high-.25&&refined<.11&&refined-this.curve[pick]<.095){pick=0;break}
    }
   }
   if(pick&&this.curve[pick]<(this.previousLag ? .23 : .19)){
    const l=this.curve[pick-1],m=this.curve[pick],r=this.curve[pick+1],den=l-2*m+r
    position=pick+(Math.abs(den)>1e-8?Math.max(-.5,Math.min(.5,.5*(l-r)/den)):0)
    confidence=1-m
   }
  }
  let readout=null
  if(position){
   this.lost=0;this.previousLag=position;this.confidence=confidence
   this.nextPeriod=position*this.factor
   const midi=69+12*Math.log2(this.rate/position/s.reference)
   if(s.autoKey){
    this.learnKey(midi,confidence)
    // Let fast note changes, glides and the front of a syllable emerge
    // naturally; apply full user strength once the tracked note settles.
    const delta=this.autoPreviousMidi===null?0:Math.abs(this.autoPreviousMidi-midi)
    this.autoMotion=.68*this.autoMotion+.32*delta
    this.autoPreviousMidi=midi
   }
   const notes=s.autoKey?this.autoMask:s.notes
   const jump=this.center===null||Math.abs(this.center-midi)>.82
   this.center=jump?midi:.88*this.center+.12*midi
   let note=null,distance=Infinity
   for(let n=Math.floor(this.center)-12;n<=Math.ceil(this.center)+12;n++){
    if(!(notes&(1<<noteClass(n))))continue
    const d=Math.abs(n+s.fine/100-this.center)
    if(d<distance){distance=d;note=n}
   }
   if(note!==null&&this.target!==null&&note!==this.target&&(notes&(1<<noteClass(this.target)))&&Math.abs(this.center-this.target-s.fine/100)<distance+.16)note=this.target
   this.held=note===this.target&&!jump?this.held+1:0;this.target=note
   if(note!==null){
    const deviation=note+s.fine/100-(midi+(this.center-midi)*s.vibrato/100)
    const flex=s.flex/100
    const relaxed=1-s.humanize/100*.78*Math.min(1,this.held/45)
    const natural=s.autoKey?1-Math.min(.62,Math.max(0,(this.autoMotion-.06)*.58)):1
    this.goal=Math.sign(deviation)*Math.max(0,Math.abs(deviation)-flex)*s.amount/100*relaxed*natural
    this.valid=s.amount>0
    readout={input:midi,target:note+s.fine/100,correction:this.shift,confidence,position:this.samples/sampleRate}
   }else{this.goal=0;this.valid=false}
  }else{
   if(s.autoKey){this.learnKey(null,0);this.autoPreviousMidi=null;this.autoMotion*=.75}
   this.valid=false
   if(++this.lost>=2){this.goal=0;this.center=null;this.target=null;this.held=0;this.previousLag=0}
  }
  if(this.frame++%2===0)this.port.postMessage(readout)
 }
 process(inputs,outputs,parameters){
  const s=this.settings
  s.amount=parameters.amount[0];s.retune=parameters.retune[0];s.humanize=parameters.humanize[0];s.vibrato=parameters.vibrato[0];s.flex=parameters.flex[0];s.reference=parameters.reference[0];s.fine=parameters.fine[0]
  const out=outputs[0],source=inputs[0]
  if(!out?.length)return true
  const left=source?.[0],right=source?.[1]??left,mask=this.size-1
  const alpha=1-Math.exp(-1/(sampleRate*(2+this.settings.retune)/1000))
  const wetAlpha=1-Math.exp(-1/(sampleRate*.008)),dcAlpha=sampleRate>92000?.0011:.0022
  for(let i=0;i<out[0].length;i++){
   const rawL=left?.[i]??0,rawR=right?.[i]??0
   const l=Number.isFinite(rawL)?rawL:0,r=Number.isFinite(rawR)?rawR:0
   this.rings[0][this.write]=l;this.rings[1][this.write]=r
   this.dcL+=dcAlpha*(l-this.dcL);this.dcR+=dcAlpha*(r-this.dcR)
   this.accL+=l-this.dcL;this.accR+=r-this.dcR
   this.samples++
   if(this.samples%this.factor===0){
    const at=this.j++&(this.guideLeft.length-1)
    this.guideLeft[at]=this.accL/this.factor;this.guideRight[at]=this.accR/this.factor
    this.accL=0;this.accR=0
    if(this.j>this.window+this.curve.length+2&&this.j%this.analysisHop===0)this.analyze()
   }
   this.shift+=alpha*(this.goal-this.shift)
   this.period+=.004*(this.nextPeriod-this.period)
   const span=this.period*2
   this.phase+= (1-2**(this.shift/12))/span
   this.phase-=Math.floor(this.phase)
   const p=this.phase,q=(p+.5)%1,w=.5-.5*Math.cos(p*2*Math.PI)
   const desired=this.valid?Math.min(1,Math.abs(this.shift)*60)*Math.min(1,(this.confidence-.71)*6):0
   this.wet+=wetAlpha*(desired-this.wet)
   const base=this.write-this.latency
   const x=base-(p-.5)*span,y=base-(q-.5)*span,j=Math.floor(x),k=Math.floor(y),u=x-j,v=y-k
   for(let c=0;c<out.length;c++){
    const a=this.rings[c]??this.rings[0],dry=a[base&mask]
    const b=a[j&mask],d=a[k&mask]
    const shifted=(b+(a[(j+1)&mask]-b)*u)*w+(d+(a[(k+1)&mask]-d)*v)*(1-w)
    out[c][i]=this.settings.amount===0||!this.settings.autoKey&&!this.settings.notes?(c===0?l:r):dry+(shifted-dry)*this.wet
   }
   this.write=(this.write+1)&mask
  }
  return true
 }
}
registerProcessor('bd-inferno-r13',InfernoProcessor)
