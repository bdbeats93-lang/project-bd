import {factorySample} from './FactorySamples'

export type PitchedSampleSettings={sampleRootPitch?:number;sampleStart?:number;sampleEnd?:number;sampleLoop?:boolean}
type SampleChannel=PitchedSampleSettings&{name:string;sample?:AudioBuffer;volume:number;muted:boolean}
const finite=(v:number|undefined,f:number,min:number,max:number)=>Number.isFinite(v)?Math.min(max,Math.max(min,v!)):f
const prepared=new Map<string,AudioBuffer>()
function factoryName(name:string){
 const key=name.toLowerCase()
 return key.includes('808')?'808':key.includes('kick')?'Kick':key.includes('hat')?'Hi-Hat':key.includes('clap')?'Clap':'Snare'
}
export async function preparePitchedSample(channel:SampleChannel){
 if(channel.sample)return
 const name=factoryName(channel.name)
 if(!prepared.has(name))prepared.set(name,await factorySample(name))
}
export function pitchedSampleBuffer(channel:SampleChannel){return channel.sample??prepared.get(factoryName(channel.name))}
export function samplePlaybackRate(pitch:number,root=60){
 return 2**((finite(pitch,60,0,127)-finite(root,60,0,127))/12)
}

/** Sound starts at the configured sample offset. A one-shot ends at its natural end or the note end, whichever comes first. */
export function playPitchedSample(context:BaseAudioContext,output:AudioNode,buffer:AudioBuffer,channel:SampleChannel,pitch:number,duration:number,velocity:number,time:number){
 if(channel.muted||!Number.isFinite(duration)||duration<=0||!buffer.length)return null
 const rate=samplePlaybackRate(pitch,channel.sampleRootPitch)
 const step=1/buffer.sampleRate
 const start=finite(channel.sampleStart,0,0,Math.max(0,buffer.duration-step))
 const end=finite(channel.sampleEnd,buffer.duration,start+step,buffer.duration)
 const loop=channel.sampleLoop===true&&end-start>=.004
 const span=loop?duration:Math.min(duration,(end-start)/rate)
 const level=finite(channel.volume,80,0,100)*finite(velocity,80,0,127)/10000
 if(span<.001||level===0)return null
 const at=Math.max(context.currentTime,time)
 const source=context.createBufferSource(),amp=context.createGain()
 source.buffer=buffer
 source.playbackRate.setValueAtTime(rate,at)
 if(loop){source.loop=true;source.loopStart=start;source.loopEnd=end}
 const attack=Math.min(.002,span*.2),release=Math.min(.008,span*.25)
 amp.gain.setValueAtTime(0,at)
 amp.gain.linearRampToValueAtTime(level,at+attack)
 amp.gain.setValueAtTime(level,at+span-release)
 amp.gain.linearRampToValueAtTime(0,at+span)
 source.connect(amp).connect(output)
 source.onended=()=>{source.disconnect();amp.disconnect()}
 source.start(at,start);source.stop(at+span)
 return source
}
