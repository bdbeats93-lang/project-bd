import {useEffect,useRef,useState} from 'react'
import {AudioLines,ArrowLeft,Check,Headphones,Mic,RotateCcw,SlidersHorizontal,Sparkles,Square} from 'lucide-react'
import {PlaylistWave} from './PlaylistWave'
import {prepareStretch} from './audio/PitchStretch'
import {defaultTreatment,type TreatmentRequest,type TreatmentResult,type TreatmentSettings,type TreatmentStats} from './audio/VocalTreatment'
import type {AudioClip} from './audio/AudioEngine'
import './vocal-treatment.css'

type Props={
 clips:AudioClip[];selected?:string;tracks:string[];locked:boolean;playing:boolean;
 onSelect:(id:string)=>void;onReplace:(old:AudioClip,buffer?:AudioBuffer)=>boolean;
 beforeAudition:()=>boolean;onRecord:()=>void;onPlaylist:()=>void;onLegacy:()=>void
}
type Finished={clip:AudioClip;settings:TreatmentSettings;buffer:AudioBuffer;stats:TreatmentStats}
const dbLabel=(value:number)=>value<=-150?'−∞':value.toFixed(1)+' dB'
function Range({label,suffix='',value,min,max,step=1,disabled,onChange}:{
 label:string;suffix?:string;value:number;min:number;max:number;step?:number;disabled?:boolean;onChange:(n:number)=>void
}){
 return <label className="treatment-range"><span>{label}</span><output>{value}{suffix}</output>
  <input type="range" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled} onChange={e=>onChange(+e.currentTarget.value)}/></label>
}
export function VocalTreatment({clips,selected,tracks,locked,playing,onSelect,onReplace,beforeAudition,onRecord,onPlaylist,onLegacy}:Props){
 const clip=clips.find(c=>c.id===selected)
 const [settings,setSettings]=useState<TreatmentSettings>(defaultTreatment),[prepared,setPrepared]=useState<Finished>()
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[audition,setAudition]=useState<'original'|'treated'>()
 const job=useRef<Worker>(),ctx=useRef<AudioContext>(),source=useRef<AudioBufferSourceNode>(),playSequence=useRef(0)
 const stop=(announce=true)=>{
  playSequence.current++;const node=source.current;source.current=undefined
  if(node){node.onended=null;try{node.stop()}catch{/* Already ended. */}node.disconnect()}
  if(announce)setAudition(undefined)
 }
 const releaseWorker=()=>{job.current?.terminate();job.current=undefined}
 useEffect(()=>()=>{releaseWorker();stop(false);void ctx.current?.close().catch(()=>{})},[])
 useEffect(()=>{
  releaseWorker();stop();setBusy(false);setPrepared(undefined)
 },[clip,settings])
 useEffect(()=>{if(locked||playing)stop()},[locked,playing])
 const set=<K extends keyof TreatmentSettings>(key:K,value:TreatmentSettings[K])=>{setSettings(current=>({...current,[key]:value}));setStatus('')}
 const dry=clip?.originalVocalBuffer??clip?.buffer
 const wet=prepared&&prepared.clip===clip&&prepared.settings===settings?prepared.buffer:undefined
 const auditionWet=wet??(clip?.originalVocalBuffer?clip.buffer:undefined)

 const process=()=>{
  if(!clip||!dry||locked||busy)return
  if(dry.length*dry.numberOfChannels>32000000){setStatus('This source is too long for offline treatment in the browser. Work with a shorter original file.');return}
  stop();releaseWorker();setBusy(true);setStatus('Processing this take…')
  let worker:Worker
  try{worker=new Worker(new URL('./audio/VocalTreatmentWorker.ts',import.meta.url),{type:'module'})}
  catch{setBusy(false);setStatus('Vocal processing is unavailable in this browser.');return}
  job.current=worker
  const finish=()=>{releaseWorker();setBusy(false)}
  worker.onerror=()=>{if(job.current===worker){finish();setStatus('Vocal processing failed. The original is unchanged.')}}
  worker.onmessage=(event:MessageEvent<TreatmentResult|{error:string}>)=>{
   if(job.current!==worker)return
   finish()
   if('error' in event.data){setStatus(event.data.error);return}
   const {channels,stats}=event.data
   const buffer=new AudioBuffer({length:dry.length,numberOfChannels:dry.numberOfChannels,sampleRate:dry.sampleRate})
   channels.forEach((pcm,c)=>buffer.copyToChannel(pcm,c))
   setPrepared({clip,settings,buffer,stats})
   const note=settings.noise&&!stats.noiseProfile?' No clear quiet section for noise reduction; other settings were applied.':''
   setStatus('Ready to compare and replace.'+note)
  }
  const channels=Array.from({length:dry.numberOfChannels},(_,c)=>dry.getChannelData(c).slice())
  const start=Math.max(0,Math.floor(clip.offset*dry.sampleRate))
  const end=Math.min(dry.length,Math.ceil((clip.offset+clip.duration*(clip.playbackRate??1))*dry.sampleRate))
  const request:TreatmentRequest={channels,sampleRate:dry.sampleRate,start,end,settings}
  try{worker.postMessage(request,channels.map(x=>x.buffer))}
  catch{finish();setStatus('Could not send this take to the processor. The original is unchanged.')}
 }

 const play=async(mode:'original'|'treated')=>{
  const buffer=mode==='original'?dry:auditionWet
  if(!clip||!buffer||locked||!beforeAudition())return
  stop();const token=playSequence.current
  try{
   const audio=ctx.current??(ctx.current=new AudioContext())
   await audio.resume()
   const rendered=await prepareStretch({...clip,buffer})
   if(token!==playSequence.current)return
   const node=audio.createBufferSource(),rate=rendered?1:(clip.playbackRate??1),start=rendered?0:clip.offset
   const pcm=rendered??buffer,duration=Math.min(pcm.duration-start,clip.duration*rate)
   if(duration<=0)return
   node.buffer=pcm;node.playbackRate.value=rate;node.connect(audio.destination)
   source.current=node;setAudition(mode)
   node.onended=()=>{node.disconnect();if(source.current===node){source.current=undefined;setAudition(undefined)}}
   node.start(audio.currentTime+.012,start,duration)
  }catch{if(token===playSequence.current)setStatus('Could not audition this take.')}
 }
 const waveform=audition==='original'?dry:wet??clip?.buffer
 return <section className="vocal-studio vocal-treatment" aria-label="Vocal treatment">
  <header className="treatment-header"><div><p>BD AUDIO LAB · SOLO WORKSPACE</p><h2><Mic size={16}/> Vocal Treatment</h2></div>
   <div><button type="button" onClick={onPlaylist}><ArrowLeft size={12}/> Playlist</button><button type="button" onClick={onRecord}><Mic size={12}/> Record in Playlist</button></div></header>
  <div className="treatment-target"><label>PLAYLIST TAKE<select aria-label="Choose Playlist take" value={clip?.id??''} onChange={e=>{setStatus('');onSelect(e.currentTarget.value)}}>
   <option value="">Choose one audio clip…</option>
   {clips.map(c=><option key={c.id} value={c.id}>{c.name} · {tracks[c.track]??'Lane '+(c.track+1)} · beat {+(c.start+1).toFixed(2)}{c.originalVocalBuffer?' · Treated':''}</option>)}
  </select></label><small>Work on one take at a time. The Playlist will keep its position and routing.</small></div>
  {!clip||!waveform?<div className="treatment-empty"><AudioLines size={28}/><strong>No take selected</strong><p>Choose an audio clip above or select a take in the Playlist first. Recordings still start in the Playlist.</p></div>:
  <>
   <div className="treatment-wave" role="img" aria-label={'Waveform of '+clip.name}>
    <PlaylistWave clip={{...clip,buffer:waveform}}/>
    <span>{audition==='original'?'ORIGINAL':wet?'TREATED PREVIEW':clip.originalVocalBuffer?'TREATED IN PLAYLIST':'SOURCE TAKE'}</span><small>{clip.duration.toFixed(2)} s · {waveform.numberOfChannels===1?'MONO':'STEREO'}</small>
   </div>
   <div className="treatment-audition" aria-label="Solo audition">
    <button type="button" aria-pressed={audition==='original'} onClick={()=>void play('original')} disabled={locked||busy}><Headphones size={13}/> Audition Original</button>
    <button type="button" aria-pressed={audition==='treated'} onClick={()=>void play('treated')} disabled={locked||busy||!auditionWet}><Headphones size={13}/> Audition Treated</button>
    <button type="button" onClick={()=>stop()} disabled={!audition}><Square size={11}/> Stop audition</button><small>Solo · no Mixer FX</small>
   </div>
   <div className="treatment-controls">
    <section><h3><Sparkles size={13}/> Cleanup & noise</h3>
     <label><input type="checkbox" checked={settings.clean} onChange={e=>set('clean',e.currentTarget.checked)}/> Clean pauses and low rumble</label>
     <Range label="Noise reduction" suffix="%" value={settings.noise} min={0} max={100} onChange={v=>set('noise',v)}/>
     <small>Estimates steady noise from the quiet parts of this take.</small>
    </section>
    <section><h3><SlidersHorizontal size={13}/> Compression</h3>
     <label><input type="checkbox" checked={settings.compress} onChange={e=>set('compress',e.currentTarget.checked)}/> Enable compressor</label>
     <Range label="Compressor threshold" suffix=" dB" value={settings.threshold} min={-48} max={0} disabled={!settings.compress} onChange={v=>set('threshold',v)}/>
     <Range label="Compression ratio" suffix=":1" value={settings.ratio} min={1.5} max={10} step={.5} disabled={!settings.compress} onChange={v=>set('ratio',v)}/>
    </section>
    <section><h3><AudioLines size={13}/> Output level</h3>
     <label><input type="checkbox" checked={settings.normalize} onChange={e=>set('normalize',e.currentTarget.checked)}/> Peak normalize</label>
     <Range label="Normalization target" suffix=" dBFS" value={settings.target} min={-18} max={-1} disabled={!settings.normalize} onChange={v=>set('target',v)}/>
     <Range label="Output ceiling" suffix=" dBFS" value={settings.ceiling} min={-18} max={0} onChange={v=>set('ceiling',v)}/>
    </section>
   </div>
   {wet&&prepared&&<div className="treatment-metrics">Peak <b>{dbLabel(prepared.stats.before)}FS → {dbLabel(prepared.stats.after)}FS</b><span>Compression max <b>{prepared.stats.reductionDb.toFixed(1)} dB</b></span></div>}
   <div className="treatment-actions">
    <button type="button" disabled={locked||busy} onClick={process}><AudioLines size={13}/> {busy?'Processing…':'Prepare treatment'}</button>
    <button type="button" className="treatment-apply" disabled={locked||busy||!wet} onClick={()=>{stop();if(wet&&onReplace(clip,wet))setStatus('Treated audio replaced the original clip in the Playlist. Undo or restore the original at any time.');else setStatus('The target changed. Prepare it again.')}}><Check size={13}/> Replace in Playlist</button>
    {clip.originalVocalBuffer&&<button type="button" disabled={locked||busy} onClick={()=>{stop();if(onReplace(clip))setStatus('Original audio restored in the same Playlist clip.')}}><RotateCcw size={12}/> Restore original</button>}
   </div>
  </>}
  <footer className="treatment-footer"><span role="status">{status||'The original recording is retained when you replace a take.'}</span><button type="button" onClick={onLegacy}>Legacy vocal editor</button></footer>
 </section>
}
