import {memo,useMemo} from 'react'
import {Keyboard} from 'lucide-react'
import type {Note} from './PianoRoll'
import './rack-note-preview.css'

export type RackPreviewNote={note:Note;source?:{id:string;name:string};silent?:boolean}
type Props={label:string;notes:RackPreviewNote[];steps:number;heads:number[];onOpen:()=>void;openLabel?:string}

export const RackNotePreview=memo(function RackNotePreview({label,notes,steps,heads,onOpen,openLabel}:Props){
 const shown=useMemo(()=>notes.filter(({note})=>Number.isFinite(note.pitch)&&Number.isFinite(note.step)&&Number.isFinite(note.length)&&note.length>0&&note.step<steps&&note.step+note.length>0),[notes,steps])
 if(!shown.length)return null
 const top=Math.max(...shown.map(({note})=>note.pitch)),bottom=Math.min(...shown.map(({note})=>note.pitch))
 const pad=Math.max(0,(11-(top-bottom))*.5),high=top+pad,low=bottom-pad
 const pitchY=(pitch:number)=>2+((high-pitch)/Math.max(1,high-low))*14
 const sources=[...new Set(shown.flatMap(n=>n.source?[n.source.name]:[]))]
 const detail=shown.length+(shown.length===1?' note':' notes')+(sources.length?' · MIDI from '+sources.join(', '):'')
 return <button type="button" className="rack-note-preview" title={label+' · '+detail+' · Open Piano Roll'}
  aria-label={openLabel??'Open '+label+' Piano Roll preview'} aria-description={detail}
  onClick={e=>{e.stopPropagation();onOpen()}}>
  <span className="rack-note-badge" aria-hidden="true"><Keyboard size={9}/>{shown.length}</span>
  <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${steps} 20`} preserveAspectRatio="none">
   {Array.from({length:Math.ceil(steps/4)},(_,index)=><line key={index} className="rack-note-guide" x1={index*4} x2={index*4} y1={0} y2={20}/>)}
   {shown.map(({note,source,silent},index)=>{
    const start=Math.max(0,note.step),end=Math.min(steps,note.step+note.length)
    const active=!note.muted&&!silent&&note.volume!==0&&heads.some(h=>h>=start&&h<end)
    return <rect key={index} className={`rack-note-mark${source?' routed':''}${silent||note.muted||note.volume===0?' quiet':''}${active?' playing':''}`}
     x={start} y={pitchY(note.pitch)} width={Math.max(.018,end-start)} height={2}
     opacity={Math.max(.35,Math.min(1,.35+note.velocity*.0065))} data-note-pitch={note.pitch} data-note-start={start} data-note-length={end-start}
     data-note-source={source?.id}/>
   })}
   {heads.filter(h=>h>=0&&h<steps).map((h,i)=><line key={i} className="rack-note-playhead" x1={h} x2={h} y1={0} y2={20} data-note-playhead={h}/>)}
  </svg>
 </button>
})
