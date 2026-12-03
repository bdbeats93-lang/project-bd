import type {StretchRequest} from './PitchStretchWorker'

type Region={buffer:AudioBuffer;offset:number;duration:number;playbackRate?:number;preservePitch?:boolean}
type Entry={job?:Promise<AudioBuffer>;buffer?:AudioBuffer}
const cache=new WeakMap<AudioBuffer,Map<string,Entry>>()
let worker:Worker|undefined,id=0
const jobs=new Map<number,{done:(v:Float32Array<ArrayBuffer>[])=>void;fail:(reason:Error)=>void}>()
export const hasPitchStretch=(clip:Region)=>clip.preservePitch===true&&Math.abs((clip.playbackRate??1)-1)>1e-5
const key=(clip:Region)=>[clip.offset,clip.duration,clip.playbackRate].join('/')
export function readyStretch(clip:Region){return cache.get(clip.buffer)?.get(key(clip))?.buffer}
function render(channels:Float32Array<ArrayBuffer>[],sampleRate:number,outputLength:number,rate:number){
 return new Promise<Float32Array<ArrayBuffer>[]>((done,fail)=>{
  if(!worker){
   worker=new Worker(new URL('./PitchStretchWorker.ts',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>{const job=jobs.get(data.id);if(!job)return;jobs.delete(data.id);data.error?job.fail(new Error(data.error)):job.done(data.channels)}
   worker.onerror=()=>{for(const pending of jobs.values())pending.fail(new Error('Audio stretch processor could not start'));jobs.clear();worker?.terminate();worker=undefined}
  }
  const msg:StretchRequest={id:++id,channels,sampleRate,outputLength,rate}
  jobs.set(msg.id,{done,fail})
  try{worker.postMessage(msg,channels.map(ch=>ch.buffer))}catch(error){jobs.delete(msg.id);fail(error instanceof Error?error:new Error('Audio stretch unavailable'))}
 })
}
export async function prepareStretch(clip:Region){
 if(!hasPitchStretch(clip))return
 const pcm=clip.buffer,sr=pcm.sampleRate,rate=clip.playbackRate??1,k=key(clip)
 const map=cache.get(pcm)??new Map<string,Entry>()
 cache.set(pcm,map)
 const existing=map.get(k)
 if(existing){map.delete(k);map.set(k,existing);return existing.buffer??existing.job}
 const from=Math.max(0,Math.round(clip.offset*sr))
 const timelineFrames=Math.round(Math.min(clip.duration,Math.max(0,pcm.duration-clip.offset)/rate)*sr)
 const end=Math.min(pcm.length,from+Math.round(timelineFrames*rate))
 if(end<=from||timelineFrames<=0)throw new Error('Empty clip cannot be stretched')
 // One complete clip at a time; bound allocation for exceptionally large projects.
 if(timelineFrames*pcm.numberOfChannels>32000000)throw new Error('Keep pitch: split this long clip before stretching')
 const input=Array.from({length:pcm.numberOfChannels},(_,c)=>pcm.getChannelData(c).slice(from,end))
 const entry:Entry={}
 entry.job=render(input,sr,timelineFrames,rate).then(channels=>{
  const result=new AudioBuffer({length:timelineFrames,sampleRate:sr,numberOfChannels:channels.length})
  channels.forEach((data,c)=>result.copyToChannel(data,c))
  entry.buffer=result;delete entry.job
  // Bound cached history while retaining active variants of the same original sample.
  let frames=0;for(const value of map.values())if(value.buffer)frames+=value.buffer.length*value.buffer.numberOfChannels
  for(const [old,value] of map){if(map.size<=8&&frames<=24000000)break;if(old!==k&&value.buffer){frames-=value.buffer.length*value.buffer.numberOfChannels;map.delete(old)}}
  return result
 }).catch(error=>{map.delete(k);throw error})
 map.set(k,entry)
 return entry.job
}
