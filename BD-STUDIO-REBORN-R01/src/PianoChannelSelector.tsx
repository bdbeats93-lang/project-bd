import {findTrapPatch} from './audio/TrapBank'
import type {ReactNode} from 'react'
import type {DrumChannel} from './audio/AudioEngine'
import './piano-channel-selector.css'
import {syncVstStatus} from './VstLivePreview'

export function PianoChannelSelector({target,onTarget,channels,channel,onSample,onEditInstrument,canSend,onSend,onCopyGlobal,children}:{target:string;onTarget:(id:string)=>void;channels:DrumChannel[];channel?:DrumChannel;onSample:(part:Partial<DrumChannel>)=>void;onEditInstrument:(id:string)=>void;canSend:boolean;onSend:()=>void;onCopyGlobal?:()=>void;children:ReactNode}){
 const limit=channel?.sample?.duration
 const patch=channel?.sample?undefined:findTrapPatch(channel?.instrumentPresetId)
 return <div className="piano-channel-editor">
  <div className="piano-channel-strip">
   <label>PLAY SOUND <select aria-label="Piano Roll sound" value={target} onChange={e=>onTarget(e.target.value)}>
    <option value="keys">BD Instruments</option>{channels.map(c=><option key={c.id} value={c.id}>{c.name}{c.sampleName?` · ${c.sampleName}`:''}</option>)}
   </select></label>
   <small data-vst-live-status role="status" ref={syncVstStatus}/>
   {channel?.nativeVst&&<button type="button" className="piano-edit-instrument" onClick={()=>onEditInstrument(channel.id)}>Manage VST3 instrument</button>}
   {patch&&channel&&<><small>TRAP ATLAS SYNTH · {patch.name}</small><button type="button" className="piano-edit-instrument" onClick={()=>onEditInstrument(channel.id)}>Edit instrument</button></>}
   {channel&&<button type="button" className="piano-pattern-send" disabled={!canSend} title={canSend?'Create a pattern from this instrument only':'Draw or unmute notes before sending a pattern'} onClick={onSend}>Send to Playlist</button>}
   {onCopyGlobal&&<button type="button" className="piano-pattern-send" onClick={onCopyGlobal}>Move notes to new Rack channel</button>}
   {channel&&!patch&&!channel.nativeVst&&<><label>Root note <select aria-label="Sample root note" value={channel.sampleRootPitch??60} onChange={e=>onSample({sampleRootPitch:+e.target.value})}>{Array.from({length:36},(_,i)=>i+48).map(n=><option key={n} value={n}>{['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1)}</option>)}</select></label>
    {limit!==undefined&&<><label>Sample start <input aria-label="Sample start seconds" type="number" step=".001" min={0} max={Math.max(0,(channel.sampleEnd??limit)-.005)} value={channel.sampleStart??0} onChange={e=>onSample({sampleStart:Math.max(0,Math.min((channel.sampleEnd??limit)-.005,+e.target.value))})}/></label>
     <label>End <input aria-label="Sample end seconds" type="number" step=".001" min={Math.min(limit,(channel.sampleStart??0)+.005)} max={limit} value={channel.sampleEnd??Number(limit.toFixed(3))} onChange={e=>onSample({sampleEnd:Math.min(limit,Math.max((channel.sampleStart??0)+.005,+e.target.value))})}/></label></>}
    <label title="Loop the sample region to sustain longer notes"><input aria-label="Loop sample for held notes" type="checkbox" checked={!!channel.sampleLoop} onChange={e=>onSample({sampleLoop:e.target.checked})}/> Sustain loop</label>
   </>}
  </div>
  {children}
 </div>
}
