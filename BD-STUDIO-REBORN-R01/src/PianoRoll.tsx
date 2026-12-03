import './roll-r13.css'
import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'

export type Note={pitch:number;step:number;length:number;velocity:number;channelId?:string;muted?:boolean}
type EditTool='Draw'|'Select'|'Slice'|'Mute'
type Motion='move'|'start'|'end'
type Draft={original:Note;note:Note;valid:boolean}
const noteNames=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const scaleChoices=['Chromatic',...noteNames.flatMap(n=>[n+' Major',n+' Minor'])]
const pitches=Array.from({length:36},(_,i)=>83-i)
const keyWidth=58
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const keyOf=(n:Note)=>`${n.channelId??''}:${n.pitch}:${n.step}`
const noteName=(p:number)=>noteNames[p%12]+(Math.floor(p/12)-1)
const overlaps=(a:Note,b:Note)=>a.pitch===b.pitch&&a.step<b.step+b.length&&b.step<a.step+a.length

export function PianoRoll({notes,onChange,preview,step,steps,channelId,channelLabel='BD KEYS'}:{
 steps:number;notes:Note[];onChange:(n:Note[])=>void;preview:(p:number)=>void;step:number;channelId?:string;channelLabel?:string
}){
 const [zoom,setZoom]=useState(25),[height,setHeight]=useState(20)
 const [length,setLength]=useState(2),[velocity,setVelocity]=useState(80),[scale,setScale]=useState('Chromatic'),[chord,setChord]=useState('Single')
 const [tool,setTool]=useState<EditTool>('Draw'),[selection,setSelection]=useState<string[]>([]),[cursor,setCursor]=useState({pitch:83,step:0})
 const [draft,setDraft]=useState<Draft|null>(null)
 const blockClick=useRef(false),cancelGesture=useRef<(() => void)|null>(null)
 const latest=useRef(notes)
 latest.current=notes
 useEffect(()=>()=>cancelGesture.current?.(),[])
 useEffect(()=>{cancelGesture.current?.();setSelection([])},[channelId])
 const occupied=useMemo(()=>{
  const cells=new Map<string,Note>()
  for(const note of notes)for(let i=Math.max(0,Math.floor(note.step));i<Math.min(steps,Math.ceil(note.step+note.length-1e-8));i++){
   const k=note.pitch+':'+i;if(!cells.has(k))cells.set(k,note)
  }
  return cells
 },[notes,steps])
 const byPitch=useMemo(()=>{const map=new Map<number,Note[]>();for(const n of notes){const list=map.get(n.pitch);if(list)list.push(n);else map.set(n.pitch,[n])}return map},[notes])
 const selectedNotes=notes.filter(n=>selection.includes(keyOf(n)))
 const selectAll=()=>setSelection(notes.map(keyOf))
 const remove=()=>{onChange(notes.filter(n=>!selection.includes(keyOf(n))));setSelection([])}
 const [rootName,mode]=scale.split(' ')
 const root=noteNames.indexOf(rootName)
 const degrees=mode==='Minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]
 const allowed=(p:number)=>root<0||degrees.includes((p-root+12)%12)
 const toggleSelection=(n:Note)=>{const k=keyOf(n);setSelection(old=>old.includes(k)?old.filter(x=>x!==k):[...old,k])}
 const select=(n:Note)=>setSelection([keyOf(n)])
 const change=(n:Note,patch:Partial<Note>)=>{
  const updated={...n,...patch};const current=latest.current
  if(!current.includes(n)||current.some(v=>v!==n&&overlaps(v,updated)))return false
  onChange(current.map(v=>v===n?updated:v))
  setSelection([keyOf(updated)])
  return true
 }
 const split=(n:Note,i:number)=>{
  if(i<=n.step||i>=n.step+n.length)return
  const head={...n,length:i-n.step},tail={...n,step:i,length:n.step+n.length-i}
  onChange(notes.flatMap(v=>v===n?[head,tail]:[v]));setSelection([keyOf(head),keyOf(tail)])
 }
 const muteSelection=()=>{
  const mute=selectedNotes.some(n=>!n.muted)
  onChange(notes.map(n=>selection.includes(keyOf(n))?{...n,muted:mute}:n))
 }
 const clickCell=(p:number,i:number,n:Note|undefined,multi:boolean)=>{
  if(blockClick.current)return
  if(n){
   if(multi)toggleSelection(n)
   else if(tool==='Mute')change(n,{muted:!n.muted})
   else if(tool==='Slice')split(n,i)
   else select(n)
   return
  }
  if(tool!=='Draw'||!allowed(p)){if(tool==='Select'&&!multi)setSelection([]);return}
  const intervals=chord==='Major'?[0,4,7]:chord==='Minor'?[0,3,7]:chord==='Major 7'?[0,4,7,11]:chord==='Minor 7'?[0,3,7,10]:[0]
  const added=intervals.map(k=>({pitch:p+k,step:i,length:Math.min(length,steps-i),velocity,...(channelId?{channelId}:{})})).filter(n=>n.pitch<=83&&!notes.some(o=>overlaps(o,n)))
  if(!added.length)return
  onChange([...notes,...added]);setSelection(added.map(keyOf));preview(p)
 }
 const editGesture=(e:ReactPointerEvent<HTMLElement>,original:Note,cell:number,motion:Motion)=>{
  const grid=e.currentTarget.closest<HTMLElement>('.piano-grid'),scroll=grid?.parentElement
  if(!grid||!scroll)return
  e.preventDefault();e.stopPropagation()
  const focusCell=grid.querySelector<HTMLElement>(`[data-piano-pitch="${original.pitch}"][data-piano-step="${Math.floor(cell)}"]`)
  focusCell?.focus({preventScroll:true})
  cancelGesture.current?.()
  blockClick.current=true
  const startX=e.clientX,startY=e.clientY,id=e.pointerId,mask=e.button===2?2:1,originScroll={x:scroll.scrollLeft,y:scroll.scrollTop}
  const column=(grid.getBoundingClientRect().width-keyWidth)/steps
  let moved=false,live=true
  const calculate=(ev:PointerEvent):Draft=>{
   const dx=ev.clientX-startX+scroll.scrollLeft-originScroll.x,dy=ev.clientY-startY+scroll.scrollTop-originScroll.y
   const x=motion==='move'&&mask===2?dx/column:Math.round(dx/column),y=Math.round(dy/height)
   const head=original.step,tail=original.step+original.length
   let note:Note
   if(motion==='move')note={...original,step:clamp(head+x,0,Math.max(0,steps-original.length)),pitch:clamp(original.pitch-y,48,83)}
   else if(motion==='start'){const next=clamp(head+x,0,tail-1);note={...original,step:next,length:tail-next}}
   else note={...original,length:clamp(tail+x-head,1,steps-head)}
   return {original,note,valid:!latest.current.some(v=>v!==original&&overlaps(v,note))}
  }
  const clean=()=>{
   if(!live)return;live=false
   window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',lost,true)
   window.removeEventListener('blur',abort);window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',abort)
   cancelGesture.current=null;setDraft(null)
   window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
  }
  const abort=()=>clean(),lost=(ev:PointerEvent)=>{if(ev.pointerId===id)clean()},key=(ev:KeyboardEvent)=>{if(ev.key==='Escape')clean()}
  const move=(ev:PointerEvent)=>{
   if(ev.pointerId!==id)return
   if(!(ev.buttons&mask)){clean();return}
   moved=moved||Math.hypot(ev.clientX-startX,ev.clientY-startY)>4
   if(!moved)return
   const rect=scroll.getBoundingClientRect()
   if(ev.clientY<rect.top+16&&ev.clientY>=rect.top-40)scroll.scrollTop-=height
   else if(ev.clientY>rect.bottom-16&&ev.clientY<=rect.bottom+40)scroll.scrollTop+=height
   if(ev.clientX>rect.right-14&&ev.clientX<=rect.right+40)scroll.scrollLeft+=column
   else if(ev.clientX<rect.left+keyWidth+8&&ev.clientX>=rect.left-40)scroll.scrollLeft-=column
   setDraft(calculate(ev))
  }
  const up=(ev:PointerEvent)=>{
   if(ev.pointerId!==id)return
   moved=moved||Math.hypot(ev.clientX-startX,ev.clientY-startY)>4
   const result=calculate(ev)
   clean()
   if(moved&&result.valid&&(result.note.pitch!==original.pitch||result.note.step!==original.step||result.note.length!==original.length)){
    if(change(original,result.note)&&motion==='move'&&result.note.pitch!==original.pitch&&!original.muted)preview(result.note.pitch)
   }else if(!moved)select(original)
  }
  cancelGesture.current=clean
  setCursor({pitch:original.pitch,step:cell})
  window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',lost,true)
  window.addEventListener('blur',abort);window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',abort)
 }
 return <div className="piano-editor r13-piano" tabIndex={0} aria-label="Piano roll editor" onPointerDownCapture={e=>{if(!(e.target as HTMLElement).closest('button,input,select,textarea'))e.currentTarget.focus()}} onKeyDown={e=>{
  if((e.target as HTMLElement).closest('input,select,textarea'))return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();e.stopPropagation();selectAll()}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();remove()}
  if(e.key==='Escape')setSelection([])
 }}>
  <div className="panel-title">PIANO ROLL — {channelLabel} <span>{steps} STEPS / 1⁄16</span></div>
  <div className="piano-tools piano-edit-modes" aria-label="Note editing tools">
   {(['Draw','Select','Slice','Mute'] as EditTool[]).map(t=><button type="button" aria-pressed={tool===t} key={t} onClick={()=>setTool(t)}>{t}</button>)}
   <button type="button" disabled={!selectedNotes.length} onClick={muteSelection}>{selectedNotes.length>0&&selectedNotes.every(n=>n.muted)?'Unmute selected':'Mute selected'}</button>
   <small title="Hold right mouse button on a note and drag without time snapping. Drag either note edge to resize. In Slice mode click within a note to split at that step. Keyboard: Option/Alt + arrows moves a note; Shift + Left/Right changes length.">Right-drag notes · drag edges to stretch</small>
  </div>
  <div className="piano-tools">
   <label>Zoom X <input aria-label="Piano horizontal zoom" type="range" min="12" max="90" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
   <label>Y <input aria-label="Piano vertical zoom" type="range" min="12" max="48" value={height} onChange={e=>setHeight(+e.target.value)}/></label>
   <button onClick={()=>{setZoom(25);setHeight(20)}}>Reset zoom</button>
   <label>Length <select value={length} onChange={e=>setLength(+e.target.value)}>{[1,2,4,8,16].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>Velocity <input aria-label="New note velocity" type="range" min="1" max="100" value={velocity} onChange={e=>setVelocity(+e.target.value)}/>{velocity}</label>
   <select aria-label="Note scale" value={scale} onChange={e=>setScale(e.target.value)}>{scaleChoices.map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Chord mode" value={chord} onChange={e=>setChord(e.target.value)}>{['Single','Major','Minor','Major 7','Minor 7'].map(s=><option key={s}>{s}</option>)}</select>
   <button onClick={selectAll}>Select all</button><button disabled={!selectedNotes.length} onClick={remove}>Delete selected</button>
   <button onClick={()=>{onChange([]);setSelection([])}}>Clear notes</button>
  </div>
  <div className="piano-scroll"><div className="piano-grid" style={{minWidth:keyWidth+steps*zoom}} onContextMenu={e=>{if((e.target as HTMLElement).closest('.note-on,.piano-note-region'))e.preventDefault()}}>
   <div className="piano-row piano-ruler" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}}><span>KEY</span>{Array.from({length:steps},(_,i)=><span key={i} className={i%4===0?'beat-start':undefined}>{i+1}</span>)}</div>
   {pitches.map(p=><div className="piano-row" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}} key={p} data-key-color={noteNames[p%12].includes('#')?'black':'white'}>
    <button className={noteNames[p%12].includes('#')?'black-key':'white-key'} aria-label={`Preview ${noteName(p)}`} onClick={()=>preview(p)}>{noteName(p)}</button>
    {Array.from({length:steps},(_,i)=>{
     const n=occupied.get(p+':'+i),head=!!n&&Math.floor(n.step)===i,end=!!n&&Math.ceil(n.step+n.length-1e-8)-1===i
     const ghost=draft&&draft.note.pitch===p&&i+1>draft.note.step&&i<draft.note.step+draft.note.length
     const selected=!!n&&selection.includes(keyOf(n))
     return <button key={i} type="button" title={`${noteName(p)} · step ${i+1}${n?' · velocity '+n.velocity+(n.muted?' · muted':''):''}`} aria-label={`${noteName(p)} step ${i+1}${n?` · ${n.muted?'muted note':'note'}`:' · empty'}`} aria-pressed={!!n}
      data-piano-pitch={p} data-piano-step={i} tabIndex={p===cursor.pitch&&i===Math.min(cursor.step,steps-1)?0:-1} onFocus={()=>setCursor({pitch:p,step:i})}
      onKeyDown={e=>{const direction={ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];if(!direction)return;e.preventDefault();e.stopPropagation();if(n&&e.shiftKey&&direction[1]){change(n,{length:clamp(n.length+direction[1],1,steps-n.step)});return}const nextP=clamp(p+direction[0],48,83),nextS=clamp(i+direction[1],0,steps-1);if(n&&e.altKey&&!change(n,{pitch:nextP,step:clamp(n.step+direction[1],0,steps-n.length)}))return;e.currentTarget.closest('.piano-grid')?.querySelector<HTMLElement>(`[data-piano-pitch="${nextP}"][data-piano-step="${nextS}"]`)?.focus()}}
      className={`note-cell ${n?'note-on':''} ${selected?'multi-selected':''} ${n?.muted?'note-muted':''} ${head?'note-start':''} ${end?'note-end':''} ${step===i?'note-playhead':''} ${allowed(p)?'':'off-scale'} ${draft?.original===n&&n?'note-drag-origin':''} ${ghost?(draft?.valid?'note-drag-target':'note-drag-blocked'):''}`}
      onPointerDown={e=>{if(!n)return;if(e.button===2)editGesture(e,n,i,'move');else if(e.button===0&&(tool==='Draw'||tool==='Select')){
       const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-note-edge]')?.dataset.noteEdge
       if(handle==='start'||handle==='end')editGesture(e,n,i,handle)
      }}}
      onClick={e=>clickCell(p,i,n,e.shiftKey||e.metaKey||e.ctrlKey)}>
       {n&&(tool==='Draw'||tool==='Select')&&<>{head&&<span className="note-edge note-edge-start" data-note-edge="start" title="Drag start to resize" aria-hidden="true"/>}{end&&<span className="note-edge note-edge-end" data-note-edge="end" title="Drag end to resize" aria-hidden="true"/>}</>}
     </button>
    })}
    {byPitch.get(p)?.map(n=>{
     const selected=selection.includes(keyOf(n))
     return <span aria-hidden="true" key={'region:'+keyOf(n)} data-note-position={n.step} data-note-duration={n.length}
      className={`piano-note-region${n.muted?' muted':''}${selected?' selected':''}${draft?.original===n?' drag-origin':''}`}
      title={`${noteName(p)} · step ${+(n.step+1).toFixed(2)}${n.muted?' · muted':''}`}
      style={{left:`calc(${keyWidth}px + (100% - ${keyWidth}px) * ${n.step/steps})`,width:`calc((100% - ${keyWidth}px) * ${n.length/steps})`,backgroundColor:n.muted?undefined:`hsl(146 54% ${36+n.velocity*.18}%)`}}
      onPointerDown={e=>{if(e.button===2)editGesture(e,n,n.step,'move');else if(e.button===0&&(tool==='Draw'||tool==='Select')){
       const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-note-edge]')?.dataset.noteEdge
       if(handle==='start'||handle==='end')editGesture(e,n,n.step,handle)
      }}}
      onClick={e=>{if(tool==='Slice'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){const row=e.currentTarget.parentElement?.getBoundingClientRect();if(row&&!blockClick.current){const x=(e.clientX-row.left-keyWidth)/(row.width-keyWidth)*steps;split(n,Math.round(x*8)/8)}}
      else clickCell(p,Math.floor(n.step),n,e.shiftKey||e.metaKey||e.ctrlKey)}}>
      {(tool==='Draw'||tool==='Select')&&<><i className="note-edge note-edge-start" data-note-edge="start"/><i className="note-edge note-edge-end" data-note-edge="end"/></>}
     </span>
    })}
   </div>)}
  </div></div>
  <div className="piano-tools piano-velocity"><span>VELOCITY</span>{selectedNotes.length>0&&<output>{selectedNotes.length} SELECTED</output>}{notes.map((n,i)=><input key={keyOf(n)} aria-label={`Velocity ${noteName(n.pitch)} step ${n.step+1}`} title={`${n.pitch} velocity`} type="range" min="1" max="100" value={n.velocity} onChange={e=>onChange(notes.map((x,j)=>j===i?{...x,velocity:+e.target.value}:x))}/>)}</div>
 </div>
}
