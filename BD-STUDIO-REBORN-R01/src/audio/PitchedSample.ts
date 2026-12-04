import {applyNotePitchEnvelope,type NotePitchEnvelope} from './NoteGlide'
import {factorySample,factoryVoiceName} from './FactorySamples'

export type PitchedSampleSettings={sampleRootPitch?:number;sampleStart?:number;sampleEnd?:number;sampleLoop?:boolean;factorySoundName?:string}
type SampleChannel=PitchedSampleSettings&{name:string;sample?:AudioBuffer;volume:number;muted:boolean}
const finite=(v:number|undefined,f:number,min:number,max:number)=>Number.isFinite(v)?Math.min(max,Math.max(min,v!)):f
const prepared=new Map<string,AudioBuffer>()
export async function preparePitchedSample(channel:SampleChannel){
 if(channel.sample)return
 const name=factoryVoiceName(typeof channel.factorySoundName==="string"?channel.factorySoundName:channel.name)
 if(!prepared.has(name))prepared.set(name,await factorySample(name))
}
export function pitchedSampleBuffer(channel:SampleChannel){return channel.sample??prepared.get(factoryVoiceName(typeof channel.factorySoundName==="string"?channel.factorySoundName:channel.name))}
export function samplePlaybackRate(pitch:number,root=60){
 return 2**((finite(pitch,60,0,127)-finite(root,60,0,127))/12)
}

/** Sound starts at the configured sample offset. A one-shot ends at its natural end or the note end, whichever comes first. */
function startPitchedSample(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,channel:SampleChannel,pitch:number,duration:number|null,velocity:number,time:number,pan=0,pitchEnvelope?:NotePitchEnvelope){
 if(channel.muted||duration!==null&&(!Number.isFinite(duration)||duration<=0)||!buffer.length)return null
 const rate=samplePlaybackRate(pitch,channel.sampleRootPitch)
 const step=1/buffer.sampleRate
 const start=finite(channel.sampleStart,0,0,Math.max(0,buffer.duration-step))
 const end=finite(channel.sampleEnd,buffer.duration,start+step,buffer.duration)
 const loop=channel.sampleLoop===true&&end-start>=.004
 const span=loop||pitchEnvelope?(duration??Infinity):Math.min(duration??Infinity,(end-start)/rate)
 const level=finite(channel.volume,80,0,100)*finite(velocity,80,0,127)/10000
 if(span<.001||level===0)return null
 const at=Math.max(context.currentTime,time)
 const source=context.createBufferSource(),amp=context.createGain()
 source.buffer=buffer
 source.playbackRate.setValueAtTime(rate,at)
 applyNotePitchEnvelope(source.detune,pitchEnvelope,at)
 if(loop){source.loop=true;source.loopStart=start;source.loopEnd=end}
 const attack=Math.min(.002,span*.2),release=Math.min(.008,span*.25)
 amp.gain.setValueAtTime(0,at)
 amp.gain.linearRampToValueAtTime(level,at+attack)
 if(Number.isFinite(span)){
  amp.gain.setValueAtTime(level,at+span-release)
  amp.gain.linearRampToValueAtTime(0,at+span)
 }
 source.connect(amp)
 const panner=pan?context.createStereoPanner():undefined
 if(panner){panner.pan.value=pan;amp.connect(panner).connect(output)}else amp.connect(output)
 let ended=false,released=false
 source.onended=()=>{ended=true;source.disconnect();amp.disconnect();panner?.disconnect()}
 if(pitchEnvelope&&!loop)source.start(at,start,end-start);else source.start(at,start);if(Number.isFinite(span))source.stop(at+span)
 return {source,release:()=>{
  if(ended||released)return;released=true
  const stopAt=context.currentTime+.008
  if(stopAt>=at+span)return
  const now=Math.max(at,context.currentTime)
  if(typeof amp.gain.cancelAndHoldAtTime==='function')amp.gain.cancelAndHoldAtTime(now)
  else{amp.gain.cancelScheduledValues(now);amp.gain.setValueAtTime(level,now)}
  amp.gain.linearRampToValueAtTime(0,stopAt)
  source.stop(stopAt)
 }}
}
export function playPitchedSample(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,channel:SampleChannel,pitch:number,duration:number,velocity:number,time:number,pan=0,pitchEnvelope?:NotePitchEnvelope){
 return startPitchedSample(context,output,buffer,channel,pitch,duration,velocity,time,pan,pitchEnvelope)?.source??null
}
export function holdPitchedSample(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,channel:SampleChannel,pitch:number,velocity:number,time:number){
 return startPitchedSample(context,output,buffer,channel,pitch,null,velocity,time)
}
