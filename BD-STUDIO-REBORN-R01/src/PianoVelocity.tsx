import {useMemo,useState} from 'react'
import type {Note} from './PianoRoll'

export type NoteParameter='velocity'|'volume'|'pan'
const controls={velocity:['Velocity','VEL',1,80],volume:['Volume','VOL',0,100],pan:['Pan','PAN',-100,0]} as const
const level=(n:Note,mode:NoteParameter)=>{
 const v=n[mode],[,,min,fallback]=controls[mode]
 return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(100,v)):fallback
}
const read=(value:number,mode:NoteParameter)=>mode==='pan'?(value<0?'L'+-value:value>0?'R'+value:'C'):String(value)
type Props={
 notes:Note[];selected:string[];steps:number;playhead:number;keyWidth:number;
 noteName:(pitch:number)=>string;noteKey:(note:Note)=>string;onEdit:(note:Note,mode:NoteParameter,value:number)=>void;onFocus:(note:Note)=>void
}

/** Rendered within the same scrollable grid as the note regions, so alignment never depends on scroll events. */
export function PianoVelocity({notes,selected,steps,playhead,keyWidth,noteName,noteKey,onEdit,onFocus}:Props){
 const [active,setActive]=useState<string>(),[mode,setMode]=useState<NoteParameter>('velocity')
 const [name,,minimum]=controls[mode]
 const groups=useMemo(()=>{
  const byTime=new Map<number,Note[]>()
  for(const n of notes){const group=byTime.get(n.step);if(group)group.push(n);else byTime.set(n.step,[n])}
  return [...byTime.entries()].sort(([a],[b])=>a-b).map(([time,group])=>({time,group:group.sort((a,b)=>a.pitch-b.pitch)}))
 },[notes])
 const selectedKeys=new Set(selected)
 const focused=notes.find(n=>noteKey(n)===active)??(selected.length===1?notes.find(n=>noteKey(n)===selected[0]):undefined)
 return <section className="piano-velocity-lane" aria-label={`Note ${mode} timeline`}
   title="Drag each bar up or down. Arrow keys adjust the focused note; Home and End set the limits.">
  <div className="piano-velocity-label" style={{width:keyWidth}}><div className="piano-expression-modes" role="group" aria-label="Note expression lane">
    {(Object.keys(controls) as NoteParameter[]).map(k=><button type="button" key={k} aria-label={'Show note '+k} title={controls[k][0]} aria-pressed={mode===k} onClick={()=>{setMode(k);setActive(undefined)}}>{controls[k][1]}</button>)}
   </div>
   <small>{focused?noteName(focused.pitch)+' '+read(level(focused,mode),mode):selected.length?selected.length+' sel.':mode==='pan'?'L · C · R':minimum+'–100'}</small>
  </div>
  <div className={'piano-velocity-time'+(mode==='pan'?' balance':'')} style={{left:keyWidth}}>
   <div className="piano-velocity-rules" aria-hidden="true" style={{gridTemplateColumns:`repeat(${steps},minmax(0,1fr))`}}>
    {Array.from({length:steps},(_,i)=><i key={i} className={(i%4===0?'beat ':'')+(i===playhead?'playhead':'')}/>)}
   </div>
   {groups.map(({time,group},index)=>{
    // Adjacent fractional starts may be closer than a whole column. Never place a chord hit target over the next onset.
    const available=Math.min(1,(groups[index+1]?.time??steps)-time)
    return <div key={time} className="piano-velocity-onset" data-velocity-position={time}
     style={{left:`${time/steps*100}%`,width:`min(${available/steps*100}%, ${Math.max(14,group.length*10)}px)`}}>
     {group.map(n=>{
      const id=noteKey(n),pitch=noteName(n.pitch)
      const description=`${name} ${pitch} step ${+(n.step+1).toFixed(3)}${n.muted?' · muted':''}`
      const value=level(n,mode)
      return <label key={id} className={'piano-velocity-note'+(selectedKeys.has(id)?' selected':'')+(n.muted?' muted':'')}
       title={description+' · '+read(value,mode)} style={{'--note-velocity':value+'%','--pan-top':(50-Math.max(0,value)/2)+'%','--pan-amount':Math.abs(value)/2+'%','--note-color':`hsl(${140+(n.pitch%12)*5} 61% 58%)`} as React.CSSProperties}
       onPointerEnter={()=>setActive(id)} onPointerLeave={()=>setActive(undefined)}>
       <span aria-hidden="true" className="piano-velocity-bar"/>
       <input aria-label={description} type="range" min={minimum} max={100} step={1} value={value} aria-valuetext={read(value,mode)}
        onFocus={()=>{setActive(id);onFocus(n)}} onBlur={()=>setActive(undefined)}
        onChange={e=>onEdit(n,mode,Number(e.target.value))}/>
      </label>
     })}
    </div>
   })}
  </div>
 </section>
}
