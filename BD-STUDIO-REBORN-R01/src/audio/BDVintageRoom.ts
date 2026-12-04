/** BD Audio Lab original native stereo reverb. Shared by live and OfflineAudioContext. */
export const vintageRoomModes=['hall','plate','chamber','room','bloom'] as const
export const vintageRoomColors=['warm','classic','clear'] as const
export type BDVintageRoomSettings={
 mode:typeof vintageRoomModes[number];color:typeof vintageRoomColors[number];
 preDelay:number;decay:number;highFreq:number;highShelf:number;bassFreq:number;bassMult:number;
 size:number;attack:number;early:number;late:number;rate:number;depth:number;highCut:number;lowCut:number;
}
export const vintageRoomRanges={
 preDelay:[0,250,1,20],decay:[.2,8,.01,4],highFreq:[1500,14000,50,6000],highShelf:[-24,0,.1,-15],
 bassFreq:[80,1600,5,700],bassMult:[.4,1.8,.01,1.5],size:[25,175,1,100],attack:[0,100,1,50],
 early:[0,100,1,85],late:[0,100,1,88],rate:[.1,8,.01,2.53],depth:[0,100,1,38],highCut:[1800,20000,100,8000],lowCut:[10,500,5,10],
} as const
export type VintageRoomNumber=keyof typeof vintageRoomRanges
export function bdVintageRoomSettings(raw:unknown):BDVintageRoomSettings{
 const source=raw&&typeof raw==='object'?raw as Record<string,unknown>:{}
 const fields=Object.entries(vintageRoomRanges).map(([k,[lo,hi,,fallback]])=>{
  const n=source[k];return [k,typeof n==='number'&&Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):fallback]
 })
 return {...Object.fromEntries(fields),mode:vintageRoomModes.find(v=>v===source.mode)??'hall',color:vintageRoomColors.find(v=>v===source.color)??'classic'} as BDVintageRoomSettings
}
export const vintageDepthSeconds=(p:number)=>Math.max(0,Math.min(p,100))*.00003
export function bdVintageRoomTail(raw:unknown){
 const s=bdVintageRoomSettings(raw)
 return Math.min(16,s.decay*Math.max(1,s.bassMult)+s.preDelay/1000+.28)
}
const modes={
 hall:{points:[.011,.019,.027,.039,.056,.075,.105],density:1.04,attack:.20,widen:1},
 plate:{points:[.004,.008,.013,.018,.023,.029,.035],density:1.4,attack:.07,widen:.84},
 chamber:{points:[.008,.016,.026,.032,.047,.061],density:.91,attack:.12,widen:1.09},
 room:{points:[.005,.014,.019,.028,.041],density:.72,attack:.055,widen:.67},
 bloom:{points:[.025,.049,.067,.083,.123,.155],density:1.17,attack:.42,widen:1.26},
} as const
const colors={
 warm:{cut:6900,high:.62,air:.26,shelf:-3.8},
 classic:{cut:10300,high:.84,air:.6,shelf:-1.6},
 clear:{cut:19000,high:1.03,air:.86,shelf:0},
} as const
function createImpulse(ctx:BaseAudioContext,s:BDVintageRoomSettings){
 const sr=ctx.sampleRate,mode=modes[s.mode],color=colors[s.color],size=s.size/100
 const duration=Math.min(15,Math.max(s.decay,s.decay*s.bassMult)+.23)
 const frames=Math.max(2,Math.round(duration*sr)),buffer=ctx.createBuffer(2,frames,sr)
 const coef=(rt:number)=>Math.exp(-Math.log(1000)/(sr*rt))
 const b=coef(s.decay*s.bassMult),m=coef(s.decay),h=coef(s.decay*color.high)
 const bass=1-Math.exp(-2*Math.PI*s.bassFreq/sr),high=1-Math.exp(-2*Math.PI*Math.min(color.cut,sr*.4)/sr)
 const build=Math.max(1,Math.round(sr*(.005+mode.attack*s.attack/100)*Math.sqrt(size)))
 const stop=Math.max(build+1,frames-Math.round(.045*sr))
 const late=s.late/100,early=s.early/100
 for(let c=0;c<2;c++){
  const out=buffer.getChannelData(c)
  let seed=c===0?153691:384127,low=0,band=0,el=1,em=1,eh=1
  const diffuseStep=1+Math.round(125*(1-late)**2/mode.density)
  for(let i=0;i<frames;i++){
   seed=(Math.imul(seed,1664525)+1013904223)|0
   const x=seed/2147483648
   low+=bass*(x-low);band+=high*(x-band)
   const shaped=Math.min(1,i/build),end=i<stop?1:(frames-i)/(frames-stop)
   const diff=i%diffuseStep===0?1:late*.19
   out[i]=(low*el*1.35+(band-low)*em+(x-band)*eh*color.air)*shaped*end*diff
   el*=b;em*=m;eh*=h
  }
  let energy=0
  for(let i=0;i<frames;i++)energy+=out[i]*out[i]
  const scale=(.68+.21*late)/Math.sqrt(Math.max(.12,energy))
  for(let i=0;i<frames;i++)out[i]*=scale
  // Early Diff changes real reflection density, time scatter, and energy.
  mode.points.forEach((point,i)=>{
   const at=Math.round(sr*size*(point+c*(.002+i*.00052)*mode.widen))
   const count=1+Math.round(5*early)
   const a=(.21-i*.019)*(i%2===0?1:-1)/Math.sqrt(count)
   for(let j=0;j<count;j++){
    const tap=at+Math.round(sr*(.00045+j*(.00026+early*.00135)))
    if(tap<frames)out[tap]+=a*(1-j/(count+1))*(j%2===0?1:-1)
   }
  })
 }
 return buffer
}
export function createBDVintageRoom(context:BaseAudioContext){
 const nodes:AudioNode[]=[]
 const keep=<T extends AudioNode>(n:T)=>{nodes.push(n);return n}
 const gain=()=>keep(context.createGain()),filter=(type:BiquadFilterType,q?:number)=>{
  const n=keep(context.createBiquadFilter());n.type=type;if(q!==undefined)n.Q.value=q;return n
 }
 const input=gain(),dry=gain(),wet=gain(),out=gain()
 input.channelCount=2;input.channelCountMode='explicit'
 const pre=keep(context.createDelay(.255)),convolver=keep(context.createConvolver())
 convolver.normalize=false
 const shelf=filter('highshelf'),colorShelf=filter('highshelf'),hp=filter('highpass',.707),lp=filter('lowpass',.707)
 const split=keep(context.createChannelSplitter(2)),merge=keep(context.createChannelMerger(2))
 const oscill=keep(context.createOscillator()),depth=[gain(),gain()]
 input.connect(dry).connect(out)
 input.connect(pre).connect(convolver).connect(shelf).connect(colorShelf).connect(hp).connect(lp).connect(split)
 const wobble=[keep(context.createDelay(.009)),keep(context.createDelay(.009))]
 for(let i=0;i<2;i++){
  wobble[i].delayTime.value=.00325;depth[i].gain.value=0
  oscill.connect(depth[i]).connect(wobble[i].delayTime)
  split.connect(wobble[i],i);wobble[i].connect(merge,0,i)
 }
 merge.connect(wet).connect(out);oscill.start()
 const automation={wet:wet.gain,dry:dry.gain,preDelay:pre.delayTime,highFreq:shelf.frequency,highShelf:shelf.gain,rate:oscill.frequency,leftDepth:depth[0].gain,rightDepth:depth[1].gain,lowCut:hp.frequency,highCut:lp.frequency}
 let irKey=''
 const nyquist=context.sampleRate*.475
 const set=(p:AudioParam,n:number)=>{
  if(Math.abs(p.value-n)<1e-8)return
  if(context.currentTime===0)p.value=n
  else {p.cancelScheduledValues(context.currentTime);p.setTargetAtTime(n,context.currentTime,.012)}
 }
 return {input,out,nodes,automation,dispose:()=>{try{oscill.stop()}catch{}},update:(amount:number,raw:unknown)=>{
  const s=bdVintageRoomSettings(raw),a=Math.max(0,Math.min(100,Number.isFinite(amount)?amount:50))/100
  set(wet.gain,a);set(dry.gain,1-a)
  set(pre.delayTime,s.preDelay/1000);set(shelf.frequency,Math.min(s.highFreq,nyquist));set(shelf.gain,s.highShelf)
  set(colorShelf.frequency,Math.min(2400,nyquist));set(colorShelf.gain,colors[s.color].shelf)
  set(hp.frequency,s.lowCut);set(lp.frequency,Math.min(nyquist,s.highCut))
  set(oscill.frequency,s.rate);set(depth[0].gain,vintageDepthSeconds(s.depth));set(depth[1].gain,-vintageDepthSeconds(s.depth))
  const key=[s.mode,s.color,s.decay,s.bassFreq,s.bassMult,s.size,s.attack,s.early,s.late].join('|')
  if(key!==irKey){irKey=key;convolver.buffer=createImpulse(context,s)}
 }}
}
