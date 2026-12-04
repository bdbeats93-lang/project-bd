export type VocalWaveEdit={kind:'silence'|'delete';start:number;end:number;tail:number}
export type VocalWaveMetadata={edits:VocalWaveEdit[];regionStart:number;originalFrames:number;appliedFrames:number}
export const VOCAL_WAVE_EDIT_LIMIT=64
export const VOCAL_WAVE_MAX_SAMPLES=32000000
type Window={start:number;end:number}
export function normalizedVocalWaveMetadata(value:unknown,frames:number):VocalWaveMetadata|undefined{
 if(!value||typeof value!=='object')return
 const {edits,regionStart,originalFrames,appliedFrames}=value as VocalWaveMetadata
 if(!Array.isArray(edits)||!edits.length||edits.length>VOCAL_WAVE_EDIT_LIMIT||
  ![regionStart,originalFrames,appliedFrames].every(Number.isInteger)||
  regionStart<0||originalFrames<=0||appliedFrames<=0||appliedFrames>originalFrames||regionStart+originalFrames>frames)return
 if(edits.some(e=>!e||!['silence','delete'].includes(e.kind)||![e.start,e.end,e.tail].every(Number.isInteger)||e.start<0||e.start>=e.end||e.end>e.tail||e.tail>frames))return
 return {regionStart,originalFrames,appliedFrames,edits:edits.map(({kind,start,end,tail})=>({kind,start,end,tail}))}
}
export function applyVocalWaveEdits(source:AudioBuffer,edits:readonly VocalWaveEdit[]){
 if(!edits.length)return source
 if(source.length*source.numberOfChannels>VOCAL_WAVE_MAX_SAMPLES)throw Error('Use a shorter take for waveform editing')
 const result=new AudioBuffer({length:source.length,numberOfChannels:source.numberOfChannels,sampleRate:source.sampleRate})
 for(let c=0;c<source.numberOfChannels;c++){
  const pcm=result.getChannelData(c);pcm.set(source.getChannelData(c))
  for(const edit of edits){
   const {kind,start,end,tail}=edit
   if(kind==='silence')pcm.fill(0,start,end)
   else{pcm.copyWithin(start,end,tail);pcm.fill(0,tail-(end-start),tail)}
  }
 }
 return result
}
export function restoreVocalRegion(wave:VocalWaveMetadata|undefined,buffer:AudioBuffer,offset:number,duration:number,rate:number){
 const start=Math.round(offset*buffer.sampleRate),length=Math.round(duration*rate*buffer.sampleRate)
 return wave&&Math.abs(start-wave.regionStart)<=1&&Math.abs(length-wave.appliedFrames)<=1?wave.originalFrames/buffer.sampleRate/rate:duration
}
export function applyVocalRegion(wave:VocalWaveMetadata|undefined,buffer:AudioBuffer,offset:number,duration:number,rate:number){
 if(!wave||Math.abs(Math.round(offset*buffer.sampleRate)-wave.regionStart)>1)return duration
 return wave.appliedFrames/buffer.sampleRate/rate
}
export function constrainVocalRange(selection:Window,frames:number):Window{
 const clamp=(n:number)=>Math.max(0,Math.min(frames,Math.round(n)))
 const a=clamp(selection.start),b=clamp(selection.end)
 return {start:Math.min(a,b),end:Math.max(a,b)}
}
