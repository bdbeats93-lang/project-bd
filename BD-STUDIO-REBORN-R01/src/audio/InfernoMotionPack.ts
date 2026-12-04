import type {PackControl,PackDefinition,PackGraph} from './InfernoPackTypes'
const ctl=(key:string,label:string,min:number,max:number,step:number,initial:number,unit:string):PackControl=>({key,label,min,max,step,initial,unit})
const rate=(v:number)=>ctl('rate','Rate',.06,12,.01,v,' Hz')
const amount=(v:number)=>ctl('depth','Depth',0,100,1,v,'%')
const wet=(v:number)=>ctl('wet','Blend',0,100,1,v,'%')
const definition=(name:string,group:PackDefinition['group'],description:string,controls:PackControl[],presets:PackDefinition['presets']):PackDefinition=>({name:'INFERNO · '+name,group,description,controls,presets})
const presets=(first:string,a:Record<string,number>,second:string,b:Record<string,number>)=>[{name:first,values:a},{name:second,values:b}]
export const motionPackDefinitions={
 infernoImager:definition('Prism Imager','Stereo','Scale the mid and side of a stereo signal without changing its center position.',[ctl('width','Width',0,180,1,125,'%'),ctl('trim','Output',-12,6,.1,0,' dB')],presets('Tight Stack',{width:55},'Wide Pad',{width:148,trim:-2})),
 infernoMonoBass:definition('Core Anchor','Stereo','Keep bass centered below the crossover, leaving the upper stereo field in place.',[ctl('frequency','Crossover',35,350,1,125,' Hz'),ctl('focus','Bass mono',0,100,1,100,'%')],presets('Sub Bass Only',{frequency:80,focus:100},'Stable Drum Bus',{frequency:170,focus:75})),
 infernoAutoPan:definition('Orbit Pan','Stereo','Sweep the stereo position continuously at an adjustable rate.',[rate(.5),amount(72),ctl('bias','Offset',-45,45,1,0,'%')],presets('Ad-lib Drift',{rate:.38,depth:72},'Fast Orbit',{rate:3.4,depth:95})),
 infernoTremolo:definition('Pulse Tremolo','Motion','Modulate the amplitude, with sine, triangle or pulsing square shape.',[rate(3.2),amount(48),ctl('shape','Waveform',0,2,1,0,'')],presets('Slow Soul',{rate:2.1,depth:32,shape:0},'Hard Chop',{rate:5.7,depth:80,shape:2})),
 infernoRing:definition('Arc Ring Mod','Motion','Multiply the signal by a bipolar carrier to create new metallic sidebands.',[ctl('carrier','Carrier',15,1500,1,148,' Hz'),wet(43)],presets('Metal Ad-lib',{carrier:195,wet:52},'Low Transformer',{carrier:48,wet:30})),
 infernoChorus:definition('Mirage Chorus','Motion','Two separately modulated delay voices add width and doubling.',[rate(.36),ctl('delay','Base delay',8,44,.1,19,' ms'),amount(38),wet(33)],presets('Soft Double',{rate:.34,delay:18,depth:27,wet:31},'Wide Keys',{rate:.8,delay:26,depth:62,wet:46})),
 infernoFlanger:definition('Jet Flanger','Motion','A very short modulated feedback delay creates a moving comb of notches.',[rate(.28),amount(65),ctl('feedback','Feedback',-76,76,1,38,'%'),wet(44)],presets('Gentle Sweep',{rate:.24,depth:40,feedback:21,wet:30},'Jet Pass',{rate:.49,depth:92,feedback:68,wet:52})),
 infernoPhaser:definition('Vortex Phaser','Motion','Four swept all-pass filters create moving notches when blended with the original.',[rate(.45),ctl('frequency','Center',180,4100,1,910,' Hz'),amount(52),wet(50)],presets('Slow Smoke',{rate:.26,frequency:670,depth:55,wet:50},'Talking Notch',{rate:1.55,frequency:1550,depth:81,wet:51})),
 infernoTapeMotion:definition('Drift Tape','Motion','Two-speed wow and flutter vary playback pitch like an unstable tape path.',[ctl('wow','Wow',0,100,1,32,'%'),ctl('flutter','Flutter',0,100,1,18,'%'),wet(100)],presets('Late Night Tape',{wow:34,flutter:13,wet:100},'Worn Cassette',{wow:65,flutter:48,wet:92})),
} satisfies Record<string,PackDefinition>
export type MotionPackKind=keyof typeof motionPackDefinitions

export function createMotionPack(ctx:BaseAudioContext,kind:string):PackGraph|undefined{
 if(!Object.hasOwn(motionPackDefinitions,kind))return
 const input=ctx.createGain(),out=ctx.createGain(),nodes:AudioNode[]=[input,out],osc:OscillatorNode[]=[]
 const keep=<T extends AudioNode>(n:T):T=>{nodes.push(n);return n}
 const gain=(v:number)=>{const n=keep(ctx.createGain());n.gain.value=v;return n}
 const set=(p:AudioParam,v:number)=>{
  if(ctx instanceof OfflineAudioContext||ctx.currentTime===0)p.value=v
  else {const t=ctx.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.012)}
 }
 const lfo=(type:OscillatorType,f:number)=>{
  const o=keep(ctx.createOscillator());o.type=type;o.frequency.value=f;o.start();osc.push(o);return o
 }
 const split=()=>{const upmix=gain(1),n=keep(ctx.createChannelSplitter(2));upmix.channelCount=2;upmix.channelCountMode='explicit';upmix.channelInterpretation='speakers';input.connect(upmix).connect(n);return n}
 const merge=()=>keep(ctx.createChannelMerger(2))
 const blend=(path:AudioNode)=>{
  const dry=gain(1),wet=gain(0);input.connect(dry).connect(out);path.connect(wet).connect(out)
  return (v:number)=>{set(wet.gain,v/100);set(dry.gain,1-v/100)}
 }
 let update:PackGraph['update']
 switch(kind){
  case 'infernoImager':{
   const sides=split(),fields=merge(),ll=gain(1),rr=gain(1),lr=gain(0),rl=gain(0)
   sides.connect(ll,0);sides.connect(lr,0);sides.connect(rr,1);sides.connect(rl,1)
   ll.connect(fields,0,0);rl.connect(fields,0,0);rr.connect(fields,0,1);lr.connect(fields,0,1);fields.connect(out)
   update=v=>{const w=v.width/100,a=(1+w)*.5,b=(1-w)*.5;set(ll.gain,a);set(rr.gain,a);set(lr.gain,b);set(rl.gain,b);set(out.gain,10**(v.trim/20))}
   break
  }
  case 'infernoMonoBass':{
   // Subtract only the low-frequency side signal, so no crossover artifacts at zero focus.
   const sides=split(),fields=merge(),left=keep(ctx.createBiquadFilter()),right=keep(ctx.createBiquadFilter()),ll=gain(0),rr=gain(0),lr=gain(0),rl=gain(0)
   for(const f of [left,right]){f.type='lowpass';f.Q.value=.5}
   sides.connect(fields,0,0);sides.connect(fields,1,1);sides.connect(left,0);sides.connect(right,1)
   left.connect(ll).connect(fields,0,0);left.connect(lr).connect(fields,0,1)
   right.connect(rr).connect(fields,0,1);right.connect(rl).connect(fields,0,0);fields.connect(out)
   update=v=>{const w=v.focus/200;set(left.frequency,v.frequency);set(right.frequency,v.frequency);set(ll.gain,-w);set(rr.gain,-w);set(lr.gain,w);set(rl.gain,w)}
   break
  }
  case 'infernoAutoPan':{
   const pan=keep(ctx.createStereoPanner()),wave=lfo('sine',.5),depth=gain(.7);input.connect(pan).connect(out);wave.connect(depth).connect(pan.pan)
   update=v=>{const bias=v.bias/100;set(wave.frequency,v.rate);set(pan.pan,bias);set(depth.gain,v.depth/100*(1-Math.abs(bias)))}
   break
  }
  case 'infernoTremolo':{
   const level=gain(1),wave=lfo('sine',3.2),depth=gain(.2);input.connect(level).connect(out);wave.connect(depth).connect(level.gain)
   update=v=>{const d=v.depth*.005;wave.type=(['sine','triangle','square'] as const)[Math.round(v.shape)];set(wave.frequency,v.rate);set(level.gain,1-d);set(depth.gain,d)}
   break
  }
  case 'infernoRing':{
   const multiply=gain(0),carrier=lfo('sine',148);input.connect(multiply);carrier.connect(multiply.gain)
   const mix=blend(multiply);update=v=>{set(carrier.frequency,v.carrier);mix(v.wet)}
   break
  }
  case 'infernoChorus':{
   const mono=gain(.5),fields=merge(),left=keep(ctx.createDelay(.085)),right=keep(ctx.createDelay(.085))
   mono.channelCount=1;mono.channelCountMode='explicit';input.connect(mono);mono.connect(left).connect(fields,0,0);mono.connect(right).connect(fields,0,1)
   const wave=lfo('sine',.36),a=gain(.004),b=gain(-.004);wave.connect(a).connect(left.delayTime);wave.connect(b).connect(right.delayTime)
   const mix=blend(fields)
   update=v=>{set(wave.frequency,v.rate);set(left.delayTime,v.delay/1000);set(right.delayTime,v.delay/1000+.003);set(a.gain,v.depth*.000075);set(b.gain,-v.depth*.000075);mix(v.wet)}
   break
  }
  case 'infernoFlanger':{
   const delay=keep(ctx.createDelay(.024)),feedback=gain(.38),wave=lfo('sine',.28),depth=gain(.003)
   input.connect(delay);delay.connect(feedback).connect(delay);wave.connect(depth).connect(delay.delayTime);delay.delayTime.value=.006
   const mix=blend(delay)
   update=v=>{set(wave.frequency,v.rate);set(depth.gain,v.depth*.000054);set(feedback.gain,v.feedback/100);mix(v.wet)}
   break
  }
  case 'infernoPhaser':{
   const filters=Array.from({length:4},()=>keep(ctx.createBiquadFilter())),wave=lfo('sine',.45),depth=gain(250)
   let tail:AudioNode=input
   for(const filter of filters){filter.type='allpass';filter.Q.value=.8;tail.connect(filter);filter.frequency.value=910;tail=filter}
   wave.connect(depth);for(const n of filters)depth.connect(n.frequency)
   const mix=blend(tail)
   update=v=>{set(wave.frequency,v.rate);set(depth.gain,v.frequency*.0085*v.depth);for(const [i,n] of filters.entries())set(n.frequency,v.frequency*(.82+.14*i));mix(v.wet)}
   break
  }
  default:{
   const delay=keep(ctx.createDelay(.05)),wow=lfo('sine',.55),flutter=lfo('triangle',7.9),w=gain(.003),f=gain(.0007)
   input.connect(delay);delay.delayTime.value=.018;wow.connect(w).connect(delay.delayTime);flutter.connect(f).connect(delay.delayTime)
   const mix=blend(delay)
   update=v=>{set(w.gain,v.wow*.000107);set(f.gain,v.flutter*.000024);mix(v.wet)}
  }
 }
 return {input,out,nodes,update,dispose:()=>{for(const o of osc)try{o.stop()}catch{}}}
}
