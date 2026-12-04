import {useEffect,useMemo,useState,type CSSProperties,type ReactNode} from 'react'
import {AudioLines,Clock3,ToggleLeft,Wrench} from 'lucide-react'
import {FloatingWindow} from './FloatingWindow'
import {RotaryInput} from './RotaryInput'
import {PlaylistWave} from './PlaylistWave'
import {CLIP_GAIN_MIN_DB,CLIP_GAIN_MAX_DB,clipGainToDb,dbToClipGain} from './ClipGainLine'
import {PLAYLIST_LENGTH,RATE_MIN,RATE_MAX} from './PlaylistClip'
import {clipEffectBuffer,clipPan,type ClipSampleEffects} from './audio/ClipEffects'
import {defaultClipMixerDestination} from './audio/ClipMixerDestination'
import type {AudioClip} from './audio/AudioEngine'
import './playlist-clip-inspector.css'

type Patch=Partial<Pick<AudioClip,'gain'|'pan'|'muted'|'start'|'mixerDestination'|'offset'|'duration'|'playbackRate'|'preservePitch'|'syncTempoBpm'|'sampleEffects'>>
type Props={clip:AudioClip;tracks:string[];mixerTargets:readonly {id:string;name:string}[];bpm:number;locked:boolean;onClose:()=>void;onChange:(patch:Patch)=>void;onTreat?:()=>void}
const finite=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(Math.max(lo,hi),v))
const flags:[keyof ClipSampleEffects,string,string][]=[
 ['normalize','Normalize','Bring the rendered sample peak to −0.18 dBFS before clip gain.'],
 ['removeDC','Remove DC offset','Subtract the mean signal level from each channel.'],
 ['reversePolarity','Reverse polarity','Invert each audio sample; this does not reverse time.'],
 ['swapStereo','Swap stereo','Exchange the left and right channels.'],
]
const formatPan=(n:number)=>n===0?'C':(n<0?'L ':'R ')+Math.abs(n)+'%'
const formatGain=(n:number)=>n<=CLIP_GAIN_MIN_DB?'−∞ dB':(n>0?'+':'')+n.toFixed(1)+' dB'
function Field({label,value,min,max,step=.001,onCommit}:{
 label:string;value:number;min:number;max:number;step?:number;onCommit:(value:number)=>void
}){
 const [draft,setDraft]=useState(value.toFixed(3))
 useEffect(()=>setDraft(value.toFixed(3)),[value])
 const commit=()=>{const parsed=Number(draft);if(draft.trim()&&Number.isFinite(parsed)){const v=finite(parsed,min,max);setDraft(v.toFixed(3));if(Math.abs(v-value)>1e-8)onCommit(v)}else setDraft(value.toFixed(3))}
 return <label className="clip-inspector-field">{label}<input type="number" min={min} max={Math.max(min,max)} step={step} value={draft}
  onChange={event=>setDraft(event.currentTarget.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}}/></label>
}
function Dial({label,name,min,max,step,value,display,onValue}:{
 label:string;name:string;min:number;max:number;step:number;value:number;display:string;onValue:(n:number)=>void
}){
 const angle=finite((value-min)/Math.max(1e-9,max-min),0,1)*270
 return <label className="clip-inspector-dial"><span className="clip-inspector-face" style={{'--clip-knob-fill':angle+'deg','--clip-knob-angle':(angle-135)+'deg'} as CSSProperties}>
  <RotaryInput aria-label={name} aria-valuetext={display} min={min} max={Math.max(min,max)} step={step} resetValue={name==='Audio clip stretch rate'?1:0} value={value} onValue={onValue}/>
 </span><span>{label}</span><output>{display}</output></label>
}
function Card({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}){
 return <section className="clip-inspector-card"><h3>{icon}{title}</h3>{children}</section>
}
export function PlaylistClipInspector({clip,tracks,mixerTargets,bpm,locked,onClose,onChange,onTreat}:Props){
 const automatic=defaultClipMixerDestination(clip)
 const defaultName=mixerTargets.find(target=>target.id===automatic)?.name??tracks[clip.track]??'Playlist lane'
 const missing=clip.mixerDestination&&!mixerTargets.some(target=>target.id===clip.mixerDestination)
 const rate=clip.playbackRate??1,src=clip.buffer.duration,sourceLength=Math.min(src-clip.offset,clip.duration*rate)
 const secondsPerBeat=60/bpm,maxTime=Math.max(.001,(PLAYLIST_LENGTH-clip.start)*secondsPerBeat),minSource=Math.min(.01,src)
 const gain=clipGainToDb(clip.gain),pan=clipPan(clip.pan),minimumRate=Math.min(rate,Math.max(RATE_MIN,sourceLength/maxTime))
 const wave=useMemo(()=>({...clip,buffer:clipEffectBuffer(clip.buffer,clip.sampleEffects)}),[clip])
 const stretch=(next:number)=>{
  const playbackRate=finite(next,Math.max(RATE_MIN,sourceLength/maxTime),RATE_MAX)
  onChange({playbackRate,duration:sourceLength/playbackRate,syncTempoBpm:undefined})
 }
 return <FloatingWindow title={'Audio Clip · '+clip.name} onClose={onClose}>
  <section className="playlist-clip-inspector" aria-label="Playlist audio clip properties" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
   <fieldset disabled={locked}>
    <div className="clip-inspector-strip">
     <div className="clip-inspector-id"><AudioLines size={22}/><div><strong title={clip.name}>{clip.name}</strong><small>{clip.buffer.numberOfChannels===1?'MONO':'STEREO'} · {clip.buffer.sampleRate/1000} kHz{clip.sourceBpm?' · '+clip.sourceBpm+' BPM source':''}</small></div></div>
     <label className="clip-inspector-enabled"><input type="checkbox" checked={!clip.muted} onChange={e=>onChange({muted:!e.currentTarget.checked})}/> ON</label>
     <Dial label="PAN" name="Audio clip pan" min={-100} max={100} step={1} value={pan} display={formatPan(pan)} onValue={next=>onChange({pan:next})}/>
     <Dial label="GAIN" name="Audio clip gain" min={CLIP_GAIN_MIN_DB} max={CLIP_GAIN_MAX_DB} step={.1} value={gain} display={formatGain(gain)} onValue={next=>onChange({gain:dbToClipGain(next)})}/>
     <button type="button" className="clip-inspector-reset" onClick={()=>onChange({gain:1})}>Reset gain</button>
    </div>
    <div className="clip-inspector-grid">
     <Card title="Content & placement" icon={<AudioLines size={13}/>}>
      <label className="clip-inspector-field">Mixer destination<select value={clip.mixerDestination??''} onChange={e=>onChange({mixerDestination:e.currentTarget.value||undefined})}>
       <option value="">Automatic · {defaultName}</option>
       {missing&&<option value={clip.mixerDestination} disabled>Unavailable · using {defaultName}</option>}
       {mixerTargets.map(target=><option key={target.id} value={target.id}>{target.name}</option>)}
      </select></label>
      <Field label="Timeline start (beats)" value={clip.start} min={0} max={Math.max(0,PLAYLIST_LENGTH-clip.duration/secondsPerBeat)} onCommit={start=>onChange({start})}/>
      <Field label="Source start (s)" value={clip.offset} min={0} max={Math.max(0,src-minSource)} onCommit={offset=>onChange({offset,duration:Math.min(clip.duration,(src-offset)/rate),syncTempoBpm:undefined})}/>
      <Field label="Source length (s)" value={sourceLength} min={Math.min(minSource,src-clip.offset)} max={Math.min(src-clip.offset,maxTime*rate)} onCommit={length=>onChange({duration:length/rate,syncTempoBpm:undefined})}/>
      <small>Playlist lane: {clip.track+1} · {tracks[clip.track]??'Audio'}. Mixer routing does not move the clip.</small>
     </Card>
     <div className="clip-inspector-processing">
      <Card title="Time stretching" icon={<Clock3 size={13}/>}>
       <div className="clip-inspector-stretch">
        <Dial label="RATE" name="Audio clip stretch rate" min={minimumRate} max={RATE_MAX} step={.005} value={rate} display={rate.toFixed(3)+'×'} onValue={stretch}/>
        <div><label className="clip-inspector-field">Mode<select value={clip.preservePitch?'pitch':'speed'} onChange={e=>onChange({preservePitch:e.currentTarget.value==='pitch'})}>
         <option value="speed">Resample · change pitch</option><option value="pitch">Stretch · keep pitch</option>
        </select></label><small>Play length: {clip.duration.toFixed(3)} s</small></div>
       </div>
      </Card>
      <Card title="Precomputed effects" icon={<Wrench size={13}/>}>
       <div className="clip-inspector-checks">{flags.map(([key,label,help])=><label key={key} title={help}><input type="checkbox"
        disabled={key==='swapStereo'&&clip.buffer.numberOfChannels<2} checked={clip.sampleEffects?.[key]===true} onChange={e=>onChange({sampleEffects:{...clip.sampleEffects,[key]:e.currentTarget.checked}})}/>{label}</label>)}</div>
      </Card>
     </div>
    </div>
   </fieldset>
   <div className="clip-inspector-wave" role="img" aria-label={'Audio waveform of '+clip.name}><PlaylistWave clip={wave}/><span>Audio Clip</span><small>{clip.offset.toFixed(3)}s → {(clip.offset+sourceLength).toFixed(3)}s · SOURCE</small></div>
   <footer><ToggleLeft size={11}/> Non-destructive · edits apply to this clip only{locked?' · Finish recording to edit':''}{onTreat&&<button type="button" onClick={onTreat} disabled={locked}>Treat in Vocal Studio</button>}</footer>
  </section>
 </FloatingWindow>
}
