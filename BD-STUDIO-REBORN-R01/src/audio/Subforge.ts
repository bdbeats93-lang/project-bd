import type {VoiceSettings} from './Instruments'

export const bassKnobs=[
 ['bassVibrato',0,50,1],['bassGate',0,1,.01],['bassRoom',0,.65,.01],['bassEcho',0,.65,.01],
 ['bassTune',-24,24,1],['bassResonance',0,14,.1],
] as const
export type BassKnob=typeof bassKnobs[number][0]

export function bassValue(settings:VoiceSettings,key:BassKnob){
 const spec=bassKnobs.find(([k])=>k===key)!,n=settings[key]
 return typeof n==='number'&&Number.isFinite(n)?Math.min(spec[2],Math.max(spec[1],n)):0
}

type Returns={echo:DelayNode;room:ConvolverNode}
const byContext=new WeakMap<BaseAudioContext,WeakMap<AudioNode,Returns>>()
const impulseByContext=new WeakMap<BaseAudioContext,AudioBuffer>()
function roomImpulse(ctx:BaseAudioContext){
 const previous=impulseByContext.get(ctx);if(previous)return previous
 const buffer=ctx.createBuffer(2,Math.floor(.73*ctx.sampleRate),ctx.sampleRate)
 for(let channel=0;channel<2;channel++){
  const data=buffer.getChannelData(channel),skip=Math.floor(ctx.sampleRate*(channel===0?.016:.024))
  let seed=channel===0?2418:1071
  for(let i=skip;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/2147483648-1)*(1-(i-skip)/(data.length-skip))**3.8}
 }
 impulseByContext.set(ctx,buffer);return buffer
}
function getReturns(ctx:BaseAudioContext,out:AudioNode){
 let outputs=byContext.get(ctx)
 if(!outputs){outputs=new WeakMap();byContext.set(ctx,outputs)}
 const existing=outputs.get(out);if(existing)return existing
 const echo=ctx.createDelay(.4),feedback=ctx.createGain(),dark=ctx.createBiquadFilter(),room=ctx.createConvolver()
 echo.delayTime.value=.19
 feedback.gain.value=.29
 dark.type='lowpass';dark.frequency.value=4800
 echo.connect(dark).connect(out)
 dark.connect(feedback).connect(echo)
 room.buffer=roomImpulse(ctx);room.connect(out)
 const returns={echo,room};outputs.set(out,returns);return returns
}
export function attachBassFX(ctx:BaseAudioContext,out:AudioNode,amp:AudioNode,settings:VoiceSettings,sources:AudioScheduledSourceNode[],extra:AudioNode[],time:number){
 const gate=bassValue(settings,'bassGate'),vibrato=bassValue(settings,'bassVibrato'),echo=bassValue(settings,'bassEcho'),room=bassValue(settings,'bassRoom')
 const tonal=sources.filter((src):src is OscillatorNode=>src instanceof OscillatorNode)
 let signal=amp
 if(gate>0){
  const gateAmp=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain()
  // Smooth audio-rate tremolo avoids discontinuities at the edges of a chopper.
  gateAmp.gain.value=1-gate*.48;depth.gain.value=gate*.48
  lfo.type='sine';lfo.frequency.value=5
  lfo.connect(depth).connect(gateAmp.gain);amp.connect(gateAmp);signal=gateAmp
  extra.push(depth,gateAmp);sources.push(lfo)
 }
 if(vibrato>0){
  const osc=ctx.createOscillator(),depth=ctx.createGain()
  osc.type='sine';osc.frequency.value=5.6;depth.gain.setValueAtTime(0,time);depth.gain.linearRampToValueAtTime(vibrato,time+.09)
  osc.connect(depth)
  // Actual audio-rate modulation on each native oscillator, not a detune offset.
  for(const src of tonal)depth.connect(src.detune)
  sources.push(osc);extra.push(depth)
 }
 signal.connect(out)
 if(echo||room){
  const hi=ctx.createBiquadFilter(),returns=getReturns(ctx,out)
  hi.type='highpass';hi.frequency.value=155;signal.connect(hi);extra.push(hi)
  if(echo){const send=ctx.createGain();send.gain.value=echo*.62;hi.connect(send).connect(returns.echo);extra.push(send)}
  if(room){const send=ctx.createGain();send.gain.value=room*.55;hi.connect(send).connect(returns.room);extra.push(send)}
 }
}
