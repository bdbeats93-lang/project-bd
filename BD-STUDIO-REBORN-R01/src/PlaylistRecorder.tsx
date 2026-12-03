import {useEffect,useRef,useState} from 'react'
import {Mic,Square} from 'lucide-react'
import type {AudioClip,AudioEngine} from './audio/AudioEngine'
import {captureAudio,type DeviceSettings} from './audio/Devices'
import './playlist-recorder.css'

const voiceTracks=['Lead vocal','Doubles','Ad-libs'] as const
type Phase='idle'|'permission'|'recording'|'finishing'
type Session={stream?:MediaStream;recorder?:MediaRecorder;timer?:number;cue?:number;chunks:Blob[];startBeat:number;vocalSource:number;lead:number;maxDuration:number}
type Props={engine:AudioEngine;devices:DeviceSettings;bpm:number;startPlayback:(beat:number)=>number|undefined;stopPlayback:()=>void;onClip:(clip:AudioClip)=>void;notify:(notice:string)=>void}
const takeFormat=()=>['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type))

export function usePlaylistRecorder(options:Props){
 const [phase,setPhase]=useState<Phase>('idle')
 const [pulse,setPulse]=useState(0)
 const [takeStart,setTakeStart]=useState<number|null>(null)
 const [track,setTrack]=useState(0),[takeBar,setBar]=useState(0),[beat,setBeat]=useState(0)
 const latest=useRef(options);latest.current=options
 const session=useRef<Session|null>(null)
 const alive=useRef(true)
 const release=(entry:Session)=>{
  if(entry.timer!==undefined)window.clearInterval(entry.timer)
  if(entry.cue!==undefined)window.clearTimeout(entry.cue)
  entry.stream?.getTracks().forEach(t=>t.stop())
 }
 const cancel=()=>{
  const entry=session.current;if(!entry)return false
  session.current=null
  if(entry.recorder&&entry.recorder.state!=='inactive')entry.recorder.stop()
  release(entry)
  if(alive.current){setPhase('idle');setTakeStart(null)}
  return true
 }
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;cancel()}},[])

 const stop=()=>{
  const entry=session.current
  if(!entry)return false
  if(entry.recorder?.state==='recording'){
   entry.recorder.stop()
   release(entry)
   latest.current.stopPlayback()
   setPhase('finishing')
  }else if(!entry.recorder){
   cancel()
   latest.current.stopPlayback()
  }
  return true
 }
 const start=async()=>{
  if(session.current)return
  const p=latest.current
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){p.notify('Microphone recording requires HTTPS and a supported browser.');return}
  const startBeat=takeBar*4+beat
  const entry:Session={chunks:[],startBeat,vocalSource:track,lead:0,maxDuration:(64-startBeat)*60/p.bpm}
  session.current=entry;setPhase('permission');setPulse(0)
  const isCurrent=()=>alive.current&&session.current===entry
  try{
   const contextPending=p.engine.initialize().then(async ctx=>{await p.engine.preparePianoRollPlayback();await p.engine.preparePlaylistAudio(true);return ctx}).catch(()=>null)
   const mic=await captureAudio(p.devices)
   entry.stream=mic
   if(!isCurrent()){release(entry);return}
   const context=await contextPending
   if(!isCurrent()){release(entry);return}
   if(!context)throw Error('Playback unavailable')
   const mimeType=takeFormat()
   const r=new MediaRecorder(mic,mimeType?{mimeType}:undefined)
   entry.recorder=r
   r.ondataavailable=event=>{if(isCurrent()&&event.data.size)entry.chunks.push(event.data)}
   r.onerror=()=>{if(isCurrent()){cancel();latest.current.stopPlayback();latest.current.notify('Recording failed. Check your microphone and try again.')}}
   r.onstart=()=>{
    if(!isCurrent())return
    const before=context.currentTime,anchor=latest.current.startPlayback(startBeat)
    if(anchor===undefined){cancel();latest.current.stopPlayback();latest.current.notify('The backing track could not start.');return}
    entry.lead=Math.max(0,anchor-before)
    const started=performance.now()+entry.lead*1000
    setTakeStart(startBeat);setPhase('recording')
    entry.timer=window.setInterval(()=>setPulse(Math.max(0,(performance.now()-started)/1000)),85)
    entry.cue=window.setTimeout(stop,(entry.maxDuration+entry.lead)*1000)
   }
   for(const t of mic.getAudioTracks())t.addEventListener('ended',()=>{if(isCurrent()&&r.state==='recording')stop()})
   r.onstop=()=>{
    release(entry)
    if(!isCurrent())return
    latest.current.stopPlayback();setPhase('finishing')
    if(!entry.chunks.length){cancel();latest.current.notify('No audio captured. Check the selected microphone.');return}
    const data=new Blob(entry.chunks,{type:r.mimeType||'audio/webm'})
    void data.arrayBuffer().then(bytes=>context.decodeAudioData(bytes)).then(buffer=>{
     if(!isCurrent())return
     const offset=Math.min(entry.lead,buffer.duration)
     const duration=Math.min(entry.maxDuration,buffer.duration-offset)
     if(duration<.06)throw Error('Take too short')
     const name=`${voiceTracks[entry.vocalSource]} · Take ${new Date().toISOString().slice(11,19).replaceAll(':','-')}`
     latest.current.onClip({id:crypto.randomUUID(),name,buffer,offset,duration,gain:1,region:'playlist',start:entry.startBeat,track:4,vocalSource:entry.vocalSource})
    }).catch(()=>{if(isCurrent())latest.current.notify('The take was too short or could not be decoded.')}).finally(()=>{if(isCurrent())cancel()})
   }
   r.start(250)
  }catch(error){
   if(!isCurrent())return
   cancel()
   const denied=error instanceof DOMException&&(error.name==='NotAllowedError'||error.name==='SecurityError')
   latest.current.notify(denied?'Microphone permission denied. Allow it in your browser and retry.':'Microphone unavailable. Check the input in Audio settings.')
  }
 }
 return {phase,pulse,takeStart,track,setTrack,takeBar,setBar,beat,setBeat,start,stop,cancel}
}
export type PlaylistRecordController=ReturnType<typeof usePlaylistRecorder>

export function PlaylistRecorder({control}:{control:PlaylistRecordController}){
 const c=control,busy=c.phase!=='idle'
 return <section className="playlist-recorder" aria-label="Playlist vocal recorder" data-recording-state={c.phase}>
  <span className="playlist-recorder-title"><Mic size={13}/> VOCAL REC</span>
  <label><span>Bus</span><select aria-label="Vocal recording bus" value={c.track} disabled={busy} onChange={e=>c.setTrack(Number(e.target.value))}>{voiceTracks.map((name,i)=><option value={i} key={name}>{name}</option>)}</select></label>
  <label><span>Bar</span><select aria-label="Recording start bar" value={c.takeBar} disabled={busy} onChange={e=>c.setBar(Number(e.target.value))}>{Array.from({length:16},(_,i)=><option value={i} key={i}>{i+1}</option>)}</select></label>
  <label><span>Beat</span><select aria-label="Recording start beat" value={c.beat} disabled={busy} onChange={e=>c.setBeat(Number(e.target.value))}>{Array.from({length:4},(_,i)=><option value={i} key={i}>{i+1}</option>)}</select></label>
  {c.phase==='recording'?<button className="playlist-rec-stop" onClick={c.stop}><Square size={11} fill="currentColor"/> Stop take</button>:c.phase==='permission'?<button onClick={c.stop}>Cancel mic</button>:<button className="playlist-rec-start" onClick={()=>void c.start()} disabled={c.phase==='finishing'}><i/> Record vocals</button>}
  <span className="playlist-rec-phase">{c.phase==='recording'?`REC ${c.pulse.toFixed(1)} s`:c.phase==='permission'?'Waiting for microphone…':c.phase==='finishing'?'Creating waveform…':'No live mic monitoring'}</span>
  <span className="playlist-rec-sr" role="status">{c.phase==='recording'?'Recording vocals':c.phase==='permission'?'Requesting microphone':c.phase==='finishing'?'Creating recorded clip':'Recorder ready'}</span>
 </section>
}
