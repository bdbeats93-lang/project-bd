import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {AudioLines,ArrowLeft,Check,Headphones,Mic,RotateCcw,SlidersHorizontal,Sparkles,Square} from 'lucide-react'
import {VocalTakeWave} from './VocalTakeWave'
import {applyVocalWaveEdits,restoreVocalRegion,VOCAL_WAVE_EDIT_LIMIT,VOCAL_WAVE_MAX_SAMPLES,type VocalWaveEdit,type VocalWaveMetadata} from './audio/VocalWaveEdits'
import {RotaryInput} from './RotaryInput'
import {VocalExtraFX} from './VocalExtraFX'
import {db,liveTreatmentDefaults,makeVocalLiveGraph,referencePeak,renderVocalLiveGraph,type LiveTreatmentSettings,type VocalGraph} from './audio/VocalLiveGraph'
import type {AudioClip} from './audio/AudioEngine'
import type {TreatmentRequest} from './audio/VocalTreatment'
import './vocal-treatment.css'

type Props={
 clips:AudioClip[];selected?:string;tracks:string[];locked:boolean;playing:boolean;
 onSelect:(id:string)=>void;onReplace:(old:AudioClip,buffer?:AudioBuffer,wave?:VocalWaveMetadata,updateDuration?:boolean)=>boolean;
 beforeAudition:()=>boolean;onPlaylist:()=>void
}
type Draft={clip:AudioClip;wave:VocalWaveMetadata}
const noWaveEdits:VocalWaveEdit[]=[]
type Profile={state:'idle'|'working'|'ready'|'none'|'unavailable';buffer?:AudioBuffer;peak?:number}
type Audition='original'|'treated'
type Segment={node:AudioBufferSourceNode;fade:GainNode}
type Session={serial:number;clipId:string;graph:VocalGraph;audio:AudioContext;dry:Segment;denoised?:Segment;retiring:Set<Segment>;
 start:number;offset:number;from:number;len:number;mode:Audition}
const wrap=(position:number,len:number)=>len>0?(position%len+len)%len:0
const playingPosition=(s:Session,at=s.audio.currentTime)=>wrap(s.offset+Math.max(0,at-s.start),s.len)
function startAuditionSegment(audio:AudioContext,buffer:AudioBuffer,destination:AudioNode,from:number,len:number,at:number,offset:number):Segment{
 const node=audio.createBufferSource(),fade=audio.createGain()
 node.buffer=buffer;node.loop=true;node.loopStart=from;node.loopEnd=from+len
 node.connect(fade).connect(destination)
 fade.gain.setValueAtTime(0,at);fade.gain.linearRampToValueAtTime(1,at+.005)
 node.start(at,from+offset)
 return {node,fade}
}
function endAuditionSegment(segment:Segment){
 try{segment.node.stop()}catch{/* Already ended. */}
 segment.node.disconnect();segment.fade.disconnect()
}
function retireAuditionSegment(s:Session,segment:Segment,at:number){
 s.retiring.add(segment)
 segment.fade.gain.cancelScheduledValues(at);segment.fade.gain.setTargetAtTime(0,at,.0012)
 segment.node.onended=()=>{segment.node.disconnect();segment.fade.disconnect();s.retiring.delete(segment)}
 try{segment.node.stop(at+.006)}catch{endAuditionSegment(segment);s.retiring.delete(segment)}
}
type DialProps={label:string;value:number;resetValue:number;min:number;max:number;step?:number;suffix?:string;disabled?:boolean;onChange:(n:number)=>void}
function Dial({label,value,resetValue,min,max,step=1,suffix='',disabled,onChange}:DialProps){
 const angle=(value-min)/(max-min)*270
 return <label className="treatment-dial"><span className="treatment-face" style={{'--arc':angle+'deg','--turn':angle-135+'deg'} as CSSProperties}>
  <RotaryInput aria-label={label} aria-valuetext={value+suffix} min={min} max={max} step={step} disabled={disabled} value={value} resetValue={resetValue}
   onValue={onChange} title="Drag to turn · Shift for fine adjustment"/>
 </span><span>{label}</span><output>{value}{suffix}</output></label>
}
function Meter({session,position,compression}:{session:Session|null;position:number;compression:boolean}){
 const path=useRef<SVGPathElement>(null),level=useRef<SVGRectElement>(null),levelText=useRef<HTMLElement>(null),reduction=useRef<HTMLElement>(null),clock=useRef<HTMLElement>(null)
 useEffect(()=>{
  let frame=0
  const frequency=new Uint8Array(512),time=new Float32Array(1024)
  const draw=()=>{
   const s=session
   let data='M0 64H276',peak=0,gr=0,elapsed=0
   if(s){
    s.graph.analyser.getByteFrequencyData(frequency);s.graph.analyser.getFloatTimeDomainData(time)
    for(const n of time)peak=Math.max(peak,Math.abs(n))
    gr=s.mode==='treated'&&compression?s.graph.reduction():0
    elapsed=Math.max(0,s.audio.currentTime-s.start)
    data='M0 64'
    for(let i=0;i<100;i++){
     const bin=Math.max(1,Math.min(511,Math.floor(Math.exp(i/99*Math.log(512)))))
     const y=63-frequency[bin]/255*57
     data+=' L'+(i*2.78).toFixed(2)+' '+y.toFixed(2)
    }
    data+=' L276 64Z'
   }
   const peakDb=db(peak)
   path.current?.setAttribute('d',data);level.current?.setAttribute('width',String(Math.max(0,Math.min(276,(peakDb+60)/60*276))))
   if(levelText.current)levelText.current.textContent=peak>1e-6?peakDb.toFixed(1)+' dBFS':'−∞ dBFS'
   if(reduction.current)reduction.current.textContent=gr.toFixed(1)+' dB'
   if(clock.current){clock.current.textContent=(s?playingPosition(s):position).toFixed(3)+' s';clock.current.dataset.session=String(s?.serial??0);clock.current.dataset.elapsed=elapsed.toFixed(3)}
   if(s)frame=requestAnimationFrame(draw)
  }
  draw()
  return()=>cancelAnimationFrame(frame)
 },[session,position,compression])
 return <div className="treatment-monitor" aria-label="Measured audition spectrum and level">
  <header><span>VOICE SPECTRUM</span><small>{session?'● LIVE':'○ IDLE'}</small></header>
  <svg viewBox="0 0 276 72" preserveAspectRatio="none" aria-hidden="true">
   <path className="treatment-gridlines" d="M0 16H276M0 32H276M0 48H276M40 0V64M92 0V64M148 0V64M207 0V64M249 0V64"/>
   <path ref={path} className="treatment-spectrum" d="M0 64H276"/>
   <rect x={0} y={68} width={276} height={3} className="treatment-meter-track"/><rect ref={level} x={0} y={68} width={0} height={3} className="treatment-meter-fill"/>
  </svg>
  <footer><span>PEAK <b ref={levelText} data-live-peak>−∞ dBFS</b></span><span>REDUCTION <b ref={reduction}>0.0 dB</b></span><b ref={clock} aria-label="Audition elapsed" data-session="0" data-elapsed="0">0.00 s</b></footer>
 </div>
}
function Curve({settings:s,kind}:{settings:LiveTreatmentSettings;kind:'filter'|'compress'|'deess'}){
 const points=Array.from({length:27},(_,i)=>{
  const fraction=i/26,x=6+fraction*120
  let y:number
  if(kind==='compress'){
   const input=-60+fraction*60
   const output=s.compress&&input>s.threshold?s.threshold+(input-s.threshold)/s.ratio:input
   y=39-(output+60)*.55
  }else{
   const frequency=40*400**fraction
   const high=s.highPass?-10*Math.log10(1+(s.highPass/frequency)**4):0
   const near=(center:number)=>Math.exp(-((Math.log2(frequency/center))**2)/.52)
   const output=kind==='deess'?-s.deess*near(s.deessFrequency):high+s.presence*near(3200)
   y=16-Math.max(-19,Math.min(6,output))
  }
  return x.toFixed(1)+','+y.toFixed(1)
 }).join(' ')
 return <svg className="treatment-model" role="img" aria-label={kind==='compress'?'Compression transfer model':kind==='deess'?'Maximum de-essing guide':'High-pass and presence model'} viewBox="0 0 132 43">
  <path className="treatment-gridlines" d="M4 10H128M4 20H128M4 30H128M31 3V40M62 3V40M94 3V40"/>
  <polyline points={points}/>
 </svg>
}

export function VocalTreatment({clips,selected,tracks,locked,playing,onSelect,onReplace,beforeAudition,onPlaylist}:Props){
 const clip=clips.find(c=>c.id===selected)
 const original=clip?.originalVocalBuffer??clip?.buffer
 const [draftHistory,setDraftHistory]=useState<Draft[]>([])
 const draft=draftHistory[draftHistory.length-1],pendingDraft=draft&&draft.clip===clip?draft:undefined,wave=pendingDraft?.wave??clip?.vocalWave
 const rate=clip?.playbackRate??1,sampleRate=original?.sampleRate??44100
 const sourceOffset=clip?.offset??0,fromFrame=Math.round(sourceOffset*sampleRate),from=fromFrame/sampleRate
 const storedFrames=original?Math.max(0,Math.min(original.length-fromFrame,Math.round((clip?.duration??0)*rate*sampleRate))):0
 const frames=pendingDraft?.wave.appliedFrames??storedFrames
 const originalLen=clip&&original?restoreVocalRegion(clip.vocalWave,original,clip.offset,clip.duration,rate)*rate:0
 const edits=wave?.edits??noWaveEdits
 const canEditSource=!!original&&original.length*original.numberOfChannels<=VOCAL_WAVE_MAX_SAMPLES
 const dry=useMemo(()=>original?(canEditSource?applyVocalWaveEdits(original,edits):clip?.buffer):undefined,[original,edits,canEditSource,clip?.buffer])
 const len=frames/sampleRate
 useEffect(()=>{setDraftHistory([])},[clip])
 const [settings,setSettings]=useState<LiveTreatmentSettings>(liveTreatmentDefaults),[profile,setProfile]=useState<Profile>({state:'idle'})
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[session,setSession]=useState<Session|null>(null)
 const [position,setPosition]=useState(0),resumeAt=useRef(0)
 const remember=(seconds:number)=>{resumeAt.current=seconds;setPosition(seconds)}
 const auditionPosition=useCallback(()=>session?playingPosition(session):resumeAt.current,[session])
 useEffect(()=>{resumeAt.current=0;setPosition(0)},[clip?.id])
 const ctx=useRef<AudioContext>(),run=useRef<Session|null>(null),sequence=useRef(0),life=useRef(0)
 const current=useRef({settings,profile,clip,locked,dry,from,len,peak:0})
 const editWave=(kind:VocalWaveEdit['kind'],range:{start:number;end:number})=>{
  if(!clip||!original||!canEditSource||locked||busy||edits.length>=VOCAL_WAVE_EDIT_LIMIT||range.start<0||range.end>frames||range.end<=range.start)return
  const removed=kind==='delete'?range.end-range.start:0
  if(frames-removed<Math.max(1,Math.round(sampleRate*.01)))return
  const operation={kind,start:fromFrame+range.start,end:fromFrame+range.end,tail:fromFrame+frames}
  stop()
  if(removed){
   const f=Math.round(resumeAt.current*sampleRate),mapped=f>=range.end?f-removed:f>range.start?range.start:f
   remember(mapped/sampleRate)
  }
  const originalFrames=Math.max(frames,Math.min(original.length-fromFrame,Math.round(originalLen*sampleRate)))
  setDraftHistory(old=>[...old,{clip,wave:{
   edits:[...edits,operation],regionStart:fromFrame,originalFrames,appliedFrames:frames-removed
  }}])
  setStatus(kind==='silence'?'Range silenced in this draft; duration unchanged.':'Range deleted from this draft; later audio moved left inside this take.')
 }
 const undoWave=()=>{
  if(locked||busy||!pendingDraft)return
  stop();setDraftHistory(old=>old.slice(0,-1));setStatus('Undid the last waveform edit.')
 }
 const sourcePeak=useRef({buffer:undefined as AudioBuffer|undefined,from:0,len:0,peak:0})
 if(sourcePeak.current.buffer!==dry||sourcePeak.current.from!==from||sourcePeak.current.len!==len){
  sourcePeak.current={buffer:dry,from,len,peak:dry?referencePeak(dry,from,from+len):0}
 }
 current.current={settings,profile,clip,locked,dry,from,len,peak:sourcePeak.current.peak}
 const set=<K extends keyof LiveTreatmentSettings>(key:K,value:LiveTreatmentSettings[K])=>{setSettings(old=>({...old,[key]:value}));setStatus('')}
 const stop=(notify=true)=>{
  sequence.current++;const s=run.current;run.current=null
  if(s){
   if(notify&&s.clipId===current.current.clip?.id)remember(playingPosition(s))
   for(const part of [s.dry,s.denoised,...s.retiring])if(part)endAuditionSegment(part)
   s.retiring.clear();s.graph.dispose()
  }
  if(notify)setSession(null)
 }
 useEffect(()=>()=>{life.current++;stop(false);void ctx.current?.close().catch(()=>{})},[])
 useEffect(()=>{
  stop();life.current++;setBusy(false);setProfile({state:'idle'})
  if(!dry||len<=0)return
  if(dry.length*dry.numberOfChannels>32000000){setProfile({state:'unavailable'});return}
  let worker:Worker
  try{worker=new Worker(new URL('./audio/VocalTreatmentWorker.ts',import.meta.url),{type:'module'})}
  catch{setProfile({state:'unavailable'});return}
  setProfile({state:'working'})
  let active=true
  worker.onerror=()=>{if(active)setProfile({state:'unavailable'});worker.terminate()}
  worker.onmessage=(event:MessageEvent<{channels?:Float32Array<ArrayBuffer>[];noProfile?:boolean;error?:string}>)=>{
   worker.terminate();if(!active)return
   if(!event.data.channels){setProfile({state:event.data.noProfile?'none':'unavailable'});return}
   const buffer=new AudioBuffer({length:dry.length,numberOfChannels:dry.numberOfChannels,sampleRate:dry.sampleRate})
   event.data.channels.forEach((pcm,c)=>buffer.copyToChannel(pcm,c))
   setProfile({state:'ready',buffer,peak:referencePeak(buffer,from,from+len)})
  }
  const channels=Array.from({length:dry.numberOfChannels},(_,c)=>dry.getChannelData(c).slice())
  const request:TreatmentRequest={channels,sampleRate:dry.sampleRate,start:Math.floor(from*dry.sampleRate),end:Math.min(dry.length,Math.ceil((from+len)*dry.sampleRate)),settings}
  try{worker.postMessage(request,channels.map(x=>x.buffer))}catch{worker.terminate();setProfile({state:'unavailable'})}
  return()=>{active=false;worker.terminate()}
 },[dry,from,len,clip?.id])
 useEffect(()=>{if(locked||playing)stop()},[locked,playing])
 const update=(s:Session)=>{
  const state=current.current
  if(s.mode==='treated'&&state.profile.buffer&&!s.denoised){
   const at=Math.max(s.start,s.audio.currentTime+.012)
   s.denoised=startAuditionSegment(s.audio,state.profile.buffer,s.graph.profile,s.from,s.len,at,playingPosition(s,at))
  }
  s.graph.update(state.settings,{dry:state.peak,profile:state.profile.peak??state.peak},!!s.denoised,s.mode==='treated')
 }
 useEffect(()=>{if(run.current)update(run.current)},[settings,profile])
 const seek=(seconds:number)=>{
  if(locked||busy||!Number.isFinite(seconds))return
  const active=run.current
  const next=Math.max(0,Math.min(active?.len??len,seconds))
  remember(next)
  if(!active)return
  const buffer=active.dry.node.buffer
  if(!buffer)return
  const at=Math.max(active.audio.currentTime+.012,active.start),offset=wrap(next,active.len)
  retireAuditionSegment(active,active.dry,at)
  if(active.denoised){retireAuditionSegment(active,active.denoised,at);active.denoised=undefined}
  active.start=at;active.offset=offset
  active.dry=startAuditionSegment(active.audio,buffer,active.graph.dry,active.from,active.len,at,offset)
  update(active);setSession({...active})
 }
 const play=async(mode:Audition)=>{
  if(!clip||!dry||!original||!len||locked)return
  const buffer=mode==='original'?original:dry,span=mode==='original'?Math.min(original.duration-from,originalLen):len
  if(span<=0)return
  const active=run.current
  if(active&&active.dry.node.buffer===buffer&&active.len===span){active.mode=mode;update(active);setSession({...active});return}
  if(active)stop()
  if(!beforeAudition())return
  const token=++sequence.current
  try{
   const audio=ctx.current??(ctx.current=new AudioContext())
   await audio.resume()
   const graph=await makeVocalLiveGraph(audio,buffer.numberOfChannels)
   if(token!==sequence.current||current.current.locked){graph.dispose();return}
   const start=audio.currentTime+.025,offset=wrap(Math.min(resumeAt.current,span),span)
   const part=startAuditionSegment(audio,buffer,graph.dry,from,span,start,offset)
   const s:Session={serial:token,clipId:clip.id,graph,audio,dry:part,retiring:new Set(),start,offset,from,len:span,mode}
   run.current=s;update(s);setSession({...s})
  }catch{if(token===sequence.current)setStatus('Live audition could not start in this browser.')}
 }
 const replace=async()=>{
  if(!clip||!dry||locked||busy||profile.state==='working'&&settings.noise>0)return
  if(dry.length*dry.numberOfChannels>32000000){setStatus('Use a shorter source file to render treatment in this browser.');return}
  stop();const token=++life.current;setBusy(true);setStatus('Rendering the current settings…')
  try{
   const rendered=await renderVocalLiveGraph(dry,profile.buffer,settings,{dry:sourcePeak.current.peak,profile:profile.peak??sourcePeak.current.peak})
   if(token!==life.current||current.current.clip!==clip||current.current.locked)return
   if(current.current.settings!==settings){setStatus('Controls changed during rendering. Replace again to use the latest settings.');return}
   if(onReplace(clip,rendered,wave,!!pendingDraft))setStatus('Replaced the same clip in Playlist. The original is retained.')
   else setStatus('This take changed. Select it again before replacing.')
  }catch{if(token===life.current)setStatus('Render failed; the Playlist clip is unchanged.')}
  finally{if(token===life.current)setBusy(false)}
 }
 return <section className="vocal-studio vocal-treatment" aria-label="Vocal treatment">
  <header className="treatment-header"><div><p>BD AUDIO LAB · SOLO WORKSPACE</p><h2><Mic size={16}/> Vocal Treatment</h2></div>
   <div><button type="button" onClick={onPlaylist}><ArrowLeft size={12}/> Playlist</button></div></header>
  <div className="treatment-target"><label>PLAYLIST TAKE<select aria-label="Choose Playlist take" value={clip?.id??''} onChange={e=>{stop();remember(0);setStatus('');onSelect(e.currentTarget.value)}}>
   <option value="">Choose one audio clip…</option>
   {clips.map(c=><option key={c.id} value={c.id}>{c.name} · {tracks[c.track]??'Lane '+(c.track+1)} · beat {+(c.start+1).toFixed(2)}{c.originalVocalBuffer?' · Treated':''}</option>)}
  </select></label><small>One take · start and Mixer routing stay fixed; Delete can shorten it.</small></div>
  {!clip||!dry?<div className="treatment-empty"><AudioLines size={28}/><strong>No take selected</strong><p>Choose an audio clip above or select a take in the Playlist first.</p></div>:
  <>
   <div className="treatment-deck">
    <VocalTakeWave key={clip.id} buffer={session?.mode==='original'?original!:dry} start={fromFrame}
     frames={session?.mode==='original'?Math.min(original!.length-fromFrame,Math.round(originalLen*sampleRate)):frames}
     name={clip.name} edited={!!edits.length} original={session?.mode==='original'}
     locked={locked||busy||!canEditSource||session?.mode==='original'} atEditLimit={edits.length>=VOCAL_WAVE_EDIT_LIMIT}
     position={position} auditionPosition={session?auditionPosition:undefined} onSeek={seek} seekLocked={locked||busy}
     canUndo={!!pendingDraft} onEdit={editWave} onUndo={undoWave}/>
    <Meter session={session} position={position} compression={settings.compress}/>
   </div>
   <div className="treatment-audition" aria-label="Solo audition">
    <button type="button" aria-pressed={session?.mode==='original'} onClick={()=>void play('original')} disabled={locked||busy}><Headphones size={13}/> Audition Original</button>
    <button type="button" aria-pressed={session?.mode==='treated'} onClick={()=>void play('treated')} disabled={locked||busy}><Headphones size={13}/> Audition Treated</button>
    <button type="button" onClick={()=>stop()} disabled={!session} title="Pause audition and keep the playhead position"><Square size={11}/> Stop audition</button><small>Original stays untouched · Treated includes waveform edits · before Playlist stretch and Mixer FX</small>
   </div>
   <div className="treatment-controls">
    <section>
     <h3><Sparkles size={13}/> Cleanup & EQ</h3>
     <Curve settings={settings} kind="filter"/>
     <label className="treatment-check"><input type="checkbox" checked={settings.clean} onChange={e=>set('clean',e.currentTarget.checked)}/> Expand quiet gaps</label>
     <div className="treatment-dials">
      <Dial label="High-pass" value={settings.highPass} resetValue={liveTreatmentDefaults.highPass} min={0} max={250} step={1} suffix={settings.highPass?' Hz':' · Off'} onChange={v=>set('highPass',v)}/>
      <Dial label="Presence EQ" value={settings.presence} resetValue={liveTreatmentDefaults.presence} min={-9} max={9} step={.5} suffix=" dB" onChange={v=>set('presence',v)}/>
     </div>
     <small>Expands quiet gaps separately from Noise Print.</small>
    </section>
    <section>
     <h3><SlidersHorizontal size={13}/> Dynamics</h3>
     <Curve settings={settings} kind="compress"/>
     <label className="treatment-check"><input type="checkbox" checked={settings.compress} onChange={e=>set('compress',e.currentTarget.checked)}/> Enable compressor</label>
     <div className="treatment-dials">
      <Dial label="Compressor threshold" value={settings.threshold} resetValue={liveTreatmentDefaults.threshold} min={-48} max={0} suffix=" dB" disabled={!settings.compress} onChange={v=>set('threshold',v)}/>
      <Dial label="Compression ratio" value={settings.ratio} resetValue={liveTreatmentDefaults.ratio} min={1.5} max={10} step={.5} suffix=":1" disabled={!settings.compress} onChange={v=>set('ratio',v)}/>
      <Dial label="Output ceiling" value={settings.ceiling} resetValue={liveTreatmentDefaults.ceiling} min={-18} max={0} suffix=" dBFS" onChange={v=>set('ceiling',v)}/>
     </div>
    </section>
    <section>
     <h3><AudioLines size={13}/> De-ess & output</h3>
     <Curve settings={settings} kind="deess"/>
     <label className="treatment-check"><input type="checkbox" checked={settings.normalize} onChange={e=>set('normalize',e.currentTarget.checked)}/> Normalize input peak</label>
     <div className="treatment-dials">
      <Dial label="De-ess amount" value={settings.deess} resetValue={liveTreatmentDefaults.deess} min={0} max={18} suffix=" dB" onChange={v=>set('deess',v)}/>
      <Dial label="De-ess frequency" value={settings.deessFrequency} resetValue={liveTreatmentDefaults.deessFrequency} min={2700} max={12000} step={100} suffix=" Hz" onChange={v=>set('deessFrequency',v)}/>
      <Dial label="Normalization target" value={settings.target} resetValue={liveTreatmentDefaults.target} min={-18} max={-1} suffix=" dBFS" disabled={!settings.normalize} onChange={v=>set('target',v)}/>
     </div>
     <small>The final limiter respects the ceiling after treatment.</small>
    </section>
   </div>
   <VocalExtraFX settings={settings} set={set} profileState={profile.state}/>
   <div className="treatment-actions">
    <button type="button" className="treatment-apply" disabled={locked||busy||profile.state==='working'&&settings.noise>0} onClick={()=>void replace()}><Check size={13}/> {busy?'Rendering…':'Replace in Playlist'}</button>
    {clip.originalVocalBuffer&&<button type="button" disabled={locked||busy} onClick={()=>{stop();if(onReplace(clip))setStatus('Original audio restored in the same Playlist clip.')}}><RotateCcw size={12}/> Restore original</button>}
   </div>
  </>}
  <footer className="treatment-footer"><span role="status">{status||'Changes are audible during treated audition. Your original recording is retained.'}</span></footer>
 </section>
}
