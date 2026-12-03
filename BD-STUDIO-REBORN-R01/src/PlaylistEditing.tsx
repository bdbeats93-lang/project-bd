import {MousePointer2,Scissors,MoveHorizontal,Repeat2} from 'lucide-react'
import './playlist-editing.css'

export type PlaylistTool='move'|'slice'|'trim'
export type PlaylistRange={startBar:number;endBar:number}
export const clipLimit=16
export const toRange=(a:number,b:number):PlaylistRange=>({startBar:Math.min(a,b),endBar:Math.max(a,b)+1})
export function PlaylistEditing({tool,onTool,loop,range,onLoop,onRange,canUseSelection,onUseSelection}:{tool:PlaylistTool;onTool:(t:PlaylistTool)=>void;loop:boolean;range:PlaylistRange;onLoop:()=>void;onRange:(r:PlaylistRange)=>void;canUseSelection:boolean;onUseSelection:()=>void}){
 const setStart=(v:number)=>{const startBar=Math.min(clipLimit-1,Math.max(0,Math.floor(v)-1));onRange({startBar,endBar:Math.max(startBar+1,range.endBar)})}
 const setEnd=(v:number)=>{const endBar=Math.min(clipLimit,Math.max(1,Math.floor(v)));onRange({startBar:Math.min(endBar-1,range.startBar),endBar})}
 return <div className="playlist-editing"><div aria-label="Playlist tools" role="group">{([[MousePointer2,'move','Move or select'],[Scissors,'slice','Click an audio clip to split it'],[MoveHorizontal,'trim','Drag an audio clip edge to shorten or extend it']] as const).map(([Icon,id,hint])=><button type="button" key={id} title={hint} aria-label={'Playlist '+id} aria-pressed={tool===id} onClick={()=>onTool(id)}><Icon size={13}/>{id}</button>)}</div><div aria-label="Playlist loop range" role="group"><button type="button" title="Repeat just the marked bars in Song mode" aria-label="Loop selected bars" aria-pressed={loop} onClick={onLoop}><Repeat2 size={13}/> Loop</button><label>From <input aria-label="Loop start bar" type="number" min="1" max={clipLimit} value={range.startBar+1} onChange={e=>setStart(+e.target.value)}/></label><label>To <input aria-label="Loop last bar" type="number" min="1" max={clipLimit} value={range.endBar} onChange={e=>setEnd(+e.target.value)}/></label><button type="button" disabled={!canUseSelection} onClick={onUseSelection}>From selection</button></div><small>Drag the ruler to mark bars.</small></div>
}
