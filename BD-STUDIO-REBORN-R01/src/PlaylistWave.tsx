import {useMemo} from 'react'
import type {AudioClip} from './audio/AudioEngine'

export function PlaylistWave({clip}:{clip:AudioClip}){
 const points=useMemo(()=>{
  const cols=64,rate=clip.buffer.sampleRate,sourceDuration=clip.duration*(clip.playbackRate??1)
  const waves=Array.from({length:Math.min(clip.buffer.numberOfChannels,2)},(_,i)=>clip.buffer.getChannelData(i))
  return Array.from({length:cols},(_,i)=>{
   const start=Math.floor((clip.offset+sourceDuration*i/cols)*rate)
   const end=Math.min(clip.buffer.length,Math.max(start+1,Math.ceil((clip.offset+sourceDuration*(i+1)/cols)*rate)))
   const stride=Math.max(1,Math.floor((end-start)/80))
   let peak=0
   for(const wave of waves)for(let j=start;j<end;j+=stride)peak=Math.max(peak,Math.abs(wave[j]))
   return Math.min(7,Math.max(.35,peak*8))
  })
 },[clip.buffer,clip.offset,clip.duration,clip.playbackRate])
 return <svg viewBox="0 0 64 16" preserveAspectRatio="none" aria-hidden="true"><path className="playlist-wave-baseline" d="M0 8h64"/>{points.map((peak,i)=><path key={i} d={`M${i+.5} ${8-peak}v${peak*2}`}/>)}</svg>
}

export function playlistLanes(clips:AudioClip[],beatsPerSecond:number){
 const lanes:number[]=[]
 return clips.slice().sort((a,b)=>a.start-b.start).map(clip=>{
  const last=clip.start+clip.duration*beatsPerSecond
  let layer=lanes.findIndex(end=>end<=clip.start)
  if(layer<0)layer=lanes.length
  lanes[layer]=last
  return {clip,layer,last}
 })
}
