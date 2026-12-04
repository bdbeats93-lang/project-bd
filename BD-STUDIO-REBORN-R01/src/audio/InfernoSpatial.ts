/** Native two-engine spatial insert. No samples, service, worklet or offline-only path. */
export type InfernoSpatialSettings={
 throwOn:boolean;spaceOn:boolean;killInput:boolean;killWet:boolean;pingPong:boolean;
 throwMix:number;throwMs:number;throwDivision:number;feedback:number;throwDamp:number;
 spaceMix:number;preDelay:number;decay:number;lowRatio:number;highRatio:number;
 diffusion:number;damping:number;modDepth:number;lowCut:number;highCut:number;
}
export const defaultInfernoSpatial:InfernoSpatialSettings={
 throwOn:true,spaceOn:true,killInput:false,killWet:false,pingPong:true,
 throwMix:18,throwMs:275,throwDivision:.75,feedback:34,throwDamp:5100,
 spaceMix:22,preDelay:29,decay:1.75,lowRatio:1.18,highRatio:.69,diffusion:74,damping:6800,modDepth:.48,lowCut:105,highCut:14300,
}
const limits={
 throwMix:[0,100],throwMs:[10,2200],throwDivision:[0,2],feedback:[0,86],throwDamp:[500,18000],
 spaceMix:[0,100],preDelay:[0,250],decay:[.2,6],lowRatio:[.35,1.8],highRatio:[.25,1.8],
 diffusion:[10,100],damping:[850,14000],modDepth:[0,2],lowCut:[25,500],highCut:[1800,20000],
} as const
export function infernoSpatialSettings(value:unknown):InfernoSpatialSettings{
 const out={...defaultInfernoSpatial}
 if(!value||typeof value!=='object')return out
 const raw=value as Record<string,unknown>
 for(const [key,[min,max]] of Object.entries(limits) as [keyof typeof limits,readonly[number,number]][]){
  const n=raw[key]
  if(typeof n==='number'&&Number.isFinite(n))out[key]=Math.max(min,Math.min(max,n))
 }
 for(const key of ['throwOn','spaceOn','killInput','killWet','pingPong'] as const)if(typeof raw[key]==='boolean')out[key]=raw[key]
 return out
}
export function infernoDelay(s:InfernoSpatialSettings,bpm:number){
 return s.throwDivision?Math.max(.01,Math.min(2.2,s.throwDivision*60/Math.max(1,bpm))):s.throwMs/1000
}
export function infernoSpatialTail(value:unknown,bpm:number){
 const s=infernoSpatialSettings(value)
 if(s.killInput||s.killWet)return 0
 const repeats=s.feedback===0?1:1+Math.ceil(Math.log(.001)/Math.log(s.feedback/100))
 return Math.min(20,Math.max(
  s.throwOn&&s.throwMix>0?repeats*infernoDelay(s,bpm):0,
  s.spaceOn&&s.spaceMix>0?s.preDelay/1000+.1+s.decay*Math.max(1,s.lowRatio,s.highRatio):0,
 ))
}
function impulse(ctx:BaseAudioContext,s:InfernoSpatialSettings){
 const rate=ctx.sampleRate,span=Math.max(1,s.lowRatio,s.highRatio)*s.decay+.055
 const length=Math.ceil(rate*span),ir=ctx.createBuffer(2,length,rate)
 const crossLow=1-Math.exp(-2*Math.PI*320/rate),crossHigh=1-Math.exp(-2*Math.PI*Math.min(rate*.455,s.damping)/rate)
 const tailCoef=(rt:number)=>Math.exp(-Math.log(1000)/(rate*rt))
 const dl=tailCoef(s.decay*s.lowRatio),dm=tailCoef(s.decay),dh=tailCoef(s.decay*s.highRatio)
 const spread=s.diffusion/100
 const builds=Math.round(rate*(.008+.073*spread))
 const edge=Math.round(rate*.035)
 for(let channel=0;channel<2;channel++){
  const output=ir.getChannelData(channel)
  let seed=channel===0?21791:840137,low=0,hiLP=0,el=1,em=1,eh=1
  // Fade-in creates actual reflection-density build-up; diffuse spectrally
  // independent tails rather than changing the color of an identical IR.
  for(let i=0;i<length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)|0
   const x=seed/2147483648
   low+=crossLow*(x-low);hiLP+=crossHigh*(x-hiLP)
   const build=Math.min(1,i/builds),fade=i>length-edge?(length-i)/edge:1
   output[i]=build*fade*.22*(low*el*1.35+(hiLP-low)*em+(x-hiLP)*eh*.31)
   el*=dl;em*=dm;eh*=dh
  }
  for(const [i,t] of [.004,.011,.022,.035,.047].entries()){
   const at=Math.round((t+channel*(.0011+i*.00048))*rate)
   if(at<length)output[at]+=(i%2===0?1:-1)*(.24-i*.032)*(1-spread*.78)
  }
  // Normalize energy, not max sample: keep tail loudness comparable across sizes.
  let energy=0
  for(let i=0;i<length;i++)energy+=output[i]*output[i]
  const gain=.93/Math.sqrt(Math.max(.12,energy))
  for(let i=0;i<length;i++)output[i]*=gain
 }
 return ir
}
export function createInfernoSpatial(ctx:BaseAudioContext){
 const nodes:AudioNode[]=[]
 const keep=<T extends AudioNode>(node:T):T=>{nodes.push(node);return node}
 const gain=(value=1)=>{const n=keep(ctx.createGain());n.gain.value=value;return n}
 const filter=(type:BiquadFilterType)=>{const n=keep(ctx.createBiquadFilter());n.type=type;n.Q.value=.707;return n}
 const input=gain(),dry=gain(),sum=gain(),wet=gain(),feed=gain(),delayOut=gain(),roomOut=gain()
 input.channelCount=2;input.channelCountMode='explicit'
 input.connect(dry).connect(sum)
 input.connect(feed);delayOut.connect(wet);roomOut.connect(wet);wet.connect(sum)

 const splitter=keep(ctx.createChannelSplitter(2)),merger=keep(ctx.createChannelMerger(2))
 const delayGate=gain(),straight=[gain(),gain()],cross=[gain(),gain()]
 const delays=[keep(ctx.createDelay(2.28)),keep(ctx.createDelay(2.28))]
 const tone=[filter('lowpass'),filter('lowpass')]
 feed.connect(delayGate).connect(splitter)
 for(let i=0;i<2;i++){
  const other=1-i
  splitter.connect(delays[i],i)
  delays[i].connect(tone[i])
  tone[i].connect(merger,0,i)
  tone[i].connect(straight[i]).connect(delays[i])
  tone[i].connect(cross[i]).connect(delays[other])
 }
 merger.connect(delayOut)

 const reverbGate=gain(),pre=keep(ctx.createDelay(.255)),verb=keep(ctx.createConvolver())
 const hp=filter('highpass'),lp=filter('lowpass')
 const mod=[keep(ctx.createDelay(.007)),keep(ctx.createDelay(.007))],modAmount=[gain(0),gain(0)]
 const motion=keep(ctx.createOscillator()),sp=keep(ctx.createChannelSplitter(2)),st=keep(ctx.createChannelMerger(2))
 motion.frequency.value=.66
 feed.connect(reverbGate).connect(pre).connect(verb).connect(hp).connect(lp).connect(sp)
 verb.normalize=false
 for(let i=0;i<2;i++){
  mod[i].delayTime.value=.0022
  sp.connect(mod[i],i);mod[i].connect(st,0,i)
  motion.connect(modAmount[i]).connect(mod[i].delayTime)
 }
 st.connect(roomOut);motion.start()
 let irSignature='',previousMode:boolean|undefined
 const rateLimit=ctx.sampleRate*.475
 const set=(p:AudioParam,v:number)=>{
  if(Math.abs(p.value-v)<1e-8)return
  if(ctx.currentTime===0)p.value=v
  else {p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(v,ctx.currentTime,.009)}
 }
 return {input,out:sum,nodes,dispose:()=>{try{motion.stop()}catch{}},update:(raw:unknown,bpm:number)=>{
  const s=infernoSpatialSettings(raw)
  // Stop new feeds but preserve the current dry signal. Kill wet silences
  // existing tails; the section switches are independent bypasses.
  set(feed.gain,s.killInput?0:1);set(wet.gain,s.killWet?0:1)
  set(delayGate.gain,s.throwOn?1:0);set(reverbGate.gain,s.spaceOn?1:0)
  const d=s.throwOn?s.throwMix/100:0,r=s.spaceOn?s.spaceMix/100:0
  const wetNorm=Math.max(1,d+r)
  set(dry.gain,s.killWet||s.killInput?1:1-Math.max(d,r))
  set(delayOut.gain,d/wetNorm);set(roomOut.gain,r/wetNorm)
  const delay=infernoDelay(s,bpm)
  for(let i=0;i<2;i++){
   const offset=s.pingPong&&i===1?Math.min(.07,delay*.23):0
   set(delays[i].delayTime,delay+offset);set(tone[i].frequency,Math.min(s.throwDamp,rateLimit))
   if(previousMode!==s.pingPong){
    straight[i].gain.cancelScheduledValues(ctx.currentTime);cross[i].gain.cancelScheduledValues(ctx.currentTime)
    straight[i].gain.value=s.pingPong?0:s.feedback/100;cross[i].gain.value=s.pingPong?s.feedback/100:0
   }else{set(straight[i].gain,s.pingPong?0:s.feedback/100);set(cross[i].gain,s.pingPong?s.feedback/100:0)}
   set(modAmount[i].gain,s.modDepth/1000*(i===0?1:-1))
  }
  previousMode=s.pingPong
  set(pre.delayTime,s.preDelay/1000);set(hp.frequency,s.lowCut);set(lp.frequency,Math.min(rateLimit,s.highCut))
  if(s.spaceOn){
   const key=[s.decay,s.lowRatio,s.highRatio,s.diffusion,s.damping].join('|')
   if(key!==irSignature){irSignature=key;verb.buffer=impulse(ctx,s)}
  }
 }}
}
