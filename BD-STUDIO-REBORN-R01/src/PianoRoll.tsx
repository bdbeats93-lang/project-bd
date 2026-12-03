import './roll-r13.css'
import {ClipboardPaste,Copy,MousePointer2,Pencil,RotateCcw,RotateCw,Scissors,SquareDashed,Trash2,VolumeX} from 'lucide-react'
import {PianoVelocity} from './PianoVelocity'
import {pointerGesture} from './PointerGesture'
import {timelineWidth,useTimelinePinch} from './TimelinePinch'
import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'

export type Note={pitch:number;step:number;length:number;velocity:number;channelId?:string;muted?:boolean}
type EditTool='Draw'|'Select'|'Slice'|'Mute'
type Motion='move'|'start'|'end'
const noteNames=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const scaleChoices=['Chromatic',...noteNames.flatMap(n=>[n+' Major',n+' Minor'])]
const pitches=Array.from({length:36},(_,i)=>83-i)
const keyWidth=58
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const keyOf=(n:Note)=>`${n.channelId??''}:${n.pitch}:${n.step}`
const noteName=(p:number)=>noteNames[p%12]+(Math.floor(p/12)-1)
// Note data only, not the OS clipboard. It survives docking and switching instruments.
let copiedNotes:Omit<Note,'channelId'>[]=[]
const modeIcons={Draw:Pencil,Select:MousePointer2,Slice:Scissors,Mute:VolumeX}
const overlaps=(a:Note,b:Note)=>a.pitch===b.pitch&&a.step<b.step+b.length&&b.step<a.step+a.length

export function PianoRoll({notes,onChange,preview,step,steps,channelId,channelLabel='BD KEYS',onUndo,onRedo,canUndo=false,canRedo=false}:{
 steps:number;notes:Note[];onChange:(n:Note[])=>void;preview:(p:number)=>void;step:number;channelId?:string;channelLabel?:string;onUndo?:()=>void;onRedo?:()=>void;canUndo?:boolean;canRedo?:boolean
}){
 const [zoom,setZoom]=useState(25),[height,setHeight]=useState(20)
 const scrollRef=useRef<HTMLDivElement>(null)
 useTimelinePinch({scroll:scrollRef,zoom,setZoom,min:12,max:90,hit:'.piano-grid',dataGrid:'.piano-grid',keyWidth})
 const [length,setLength]=useState(2),[velocity,setVelocity]=useState(80),[scale,setScale]=useState('Chromatic'),[chord,setChord]=useState('Single')
 const [tool,setTool]=useState<EditTool>('Draw'),[selection,setSelection]=useState<string[]>([]),[cursor,setCursor]=useState({pitch:83,step:0})
 const [editStatus,setEditStatus]=useState('')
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
 const remove=()=>{
  if(!selectedNotes.length)return
  onChange(notes.filter(n=>!selection.includes(keyOf(n))));setSelection([]);setEditStatus('Deleted '+selectedNotes.length+' · Undo to restore')
 }
 const copy=()=>{
  if(!selectedNotes.length)return
  const first=Math.min(...selectedNotes.map(n=>n.step))
  copiedNotes=selectedNotes.map(n=>({pitch:n.pitch,step:n.step-first,length:n.length,velocity:n.velocity,muted:n.muted}))
  setEditStatus('Copied '+copiedNotes.length+' · choose a destination')
 }
 const paste=()=>{
  if(!copiedNotes.length){setEditStatus('Select and copy notes first');return}
  const dest=Math.min(cursor.step,steps-1),current=latest.current
  const additions=copiedNotes.map(note=>({...note,step:+(dest+note.step).toFixed(9),...(channelId?{channelId}:{})}))
  if(additions.some(n=>n.step+n.length>steps+1e-8||current.some(o=>o.pitch===n.pitch&&o.step<n.step+n.length-1e-8&&n.step<o.step+o.length-1e-8))){
   setEditStatus('Paste blocked · choose an empty span that fits');return
  }
  onChange([...current,...additions])
  setSelection(additions.map(keyOf));setEditStatus('Pasted '+additions.length+' · step '+(dest+1))
 }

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
 const changeVelocity=(note:Note,value:number)=>{
  const id=keyOf(note),current=latest.current
  if(!current.some(n=>keyOf(n)===id&&n.velocity!==value))return
  const next=current.map(n=>keyOf(n)===id?{...n,velocity:value}:n)
  latest.current=next;onChange(next)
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
 const editGesture=(e:ReactPointerEvent<HTMLElement>,original:Note,cell:number,motion:Motion,free=false)=>{
  const origin=e.currentTarget,grid=origin.closest<HTMLElement>('.piano-grid'),scroll=grid?.parentElement
  if(!grid||!scroll)return
  e.preventDefault();e.stopPropagation()
  cancelGesture.current?.()
  blockClick.current=true
  grid.querySelector<HTMLElement>(`[data-piano-pitch="${original.pitch}"][data-piano-step="${Math.floor(cell)}"]`)?.focus({preventScroll:true})
  const startX=e.clientX,startY=e.clientY,originScroll={x:scroll.scrollLeft,y:scroll.scrollTop}
  const column=(origin.closest('.piano-row')!.getBoundingClientRect().width-keyWidth)/steps
  if(!Number.isFinite(column)||column<=0){blockClick.current=false;return}
  const ghost=document.createElement('span')
  ghost.className='piano-drag-preview'
  ghost.setAttribute('aria-hidden','true')
  const calculate=(ev:PointerEvent)=>{
   const dx=ev.clientX-startX+scroll.scrollLeft-originScroll.x,dy=ev.clientY-startY+scroll.scrollTop-originScroll.y
   const x=free?dx/column:Math.round(dx/column),y=Math.round(dy/height)
   const head=original.step,tail=original.step+original.length
   let note:Note
   if(motion==='move')note={...original,step:clamp(head+x,0,Math.max(0,steps-original.length)),pitch:clamp(original.pitch-y,48,83)}
   else if(motion==='start'){const next=clamp(head+x,0,tail-1);note={...original,step:next,length:tail-next}}
   else note={...original,length:clamp(tail+x-head,1,steps-head)}
   return {note,valid:!latest.current.some(v=>v!==original&&overlaps(v,note))}
  }
  cancelGesture.current=pointerGesture(e.nativeEvent,(ev,moved)=>{
   if(!moved){
    if(e.shiftKey||e.metaKey||e.ctrlKey&&!free)toggleSelection(original)
    else select(original)
    return
   }
   const {note,valid}=calculate(ev)
   if(valid&&(note.pitch!==original.pitch||note.step!==original.step||note.length!==original.length)){
    if(change(original,note)&&motion==='move'&&note.pitch!==original.pitch&&!original.muted)preview(note.pitch)
   }
  },{
   threshold:3,buttonMask:e.button===2?2:1,capture:origin,
   onMove:ev=>{
    const rect=scroll.getBoundingClientRect()
    // Only scroll when moving toward an edge, not on horizontal motion in the first note row.
    if(ev.clientY<startY-6&&ev.clientY<rect.top+16&&ev.clientY>=rect.top-40)scroll.scrollTop-=height
    else if(ev.clientY>startY+6&&ev.clientY>rect.bottom-16&&ev.clientY<=rect.bottom+40)scroll.scrollTop+=height
    if(ev.clientX>startX+6&&ev.clientX>rect.right-14&&ev.clientX<=rect.right+40)scroll.scrollLeft+=column
    else if(ev.clientX<startX-6&&ev.clientX<rect.left+keyWidth+8&&ev.clientX>=rect.left-40)scroll.scrollLeft-=column
    const {note,valid}=calculate(ev)
    if(!ghost.parentNode){grid.append(ghost);origin.classList.add('drag-origin')}
    ghost.classList.toggle('blocked',!valid)
    ghost.style.transform=`translate3d(${keyWidth+note.step*column}px,${(84-note.pitch)*height+2}px,0)`
    ghost.style.width=`${note.length*column}px`
    ghost.style.height=`${height-4}px`
   },
   onEnd:()=>{
    ghost.remove();origin.classList.remove('drag-origin');cancelGesture.current=null
    window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
   }
  })
 }
 const selectBox=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(tool!=='Select'||e.button!==0)return
  const origin=e.currentTarget,grid=origin.closest<HTMLElement>('.piano-grid'),scroll=grid?.parentElement
  if(!grid||!scroll)return
  e.preventDefault();e.stopPropagation()
  cancelGesture.current?.();blockClick.current=true
  origin.focus({preventScroll:true})
  const column=(grid.getBoundingClientRect().width-keyWidth)/steps
  if(column<=0){blockClick.current=false;return}
  const point=(clientX:number,clientY:number)=>{
   const bounds=grid.getBoundingClientRect()
   return {x:clamp(clientX-bounds.left-keyWidth,0,column*steps),y:clamp(clientY-bounds.top-height,0,36*height)}
  }
  const first=point(e.clientX,e.clientY),multi=e.shiftKey||e.metaKey||e.ctrlKey
  const marquee=document.createElement('span')
  marquee.className='piano-selection-box';marquee.setAttribute('aria-hidden','true')
  const box=(event:PointerEvent)=>{
   const end=point(event.clientX,event.clientY)
   return {left:Math.min(first.x,end.x),right:Math.max(first.x,end.x),top:Math.min(first.y,end.y),bottom:Math.max(first.y,end.y)}
  }
  cancelGesture.current=pointerGesture(e.nativeEvent,(event,moved)=>{
   setEditStatus('')
   if(!moved){if(!multi)setSelection([]);return}
   const r=box(event)
   const hit=latest.current.filter(n=>n.step*column<r.right&&(n.step+n.length)*column>r.left&&
     (83-n.pitch)*height<r.bottom&&(84-n.pitch)*height>r.top).map(keyOf)
   setSelection(old=>multi?[...new Set([...old,...hit])]:hit)
  },{threshold:3,capture:origin,
   onMove:event=>{
    const bounds=scroll.getBoundingClientRect(),dock=grid.querySelector('.piano-velocity-lane')?.getBoundingClientRect().height??0
    if(event.clientX>e.clientX+6&&event.clientX>bounds.right-13)scroll.scrollLeft+=column
    else if(event.clientX<e.clientX-6&&event.clientX<bounds.left+keyWidth+7)scroll.scrollLeft-=column
    if(event.clientY>e.clientY+6&&event.clientY>bounds.bottom-dock-10)scroll.scrollTop+=height
    else if(event.clientY<e.clientY-6&&event.clientY<bounds.top+height+6)scroll.scrollTop-=height
    const r=box(event)
    if(!marquee.parentNode)grid.append(marquee)
    Object.assign(marquee.style,{left:(keyWidth+r.left)+'px',top:(height+r.top)+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'})
   },onEnd:()=>{
    marquee.remove();cancelGesture.current=null
    window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
   }})
 }
 const startNoteGesture=(e:ReactPointerEvent<HTMLElement>,n:Note,cell:number)=>{
  if(e.button===2||(e.button===0&&e.altKey)){editGesture(e,n,cell,'move',true);return}
  if(e.button!==0||(tool!=='Draw'&&tool!=='Select'))return
  const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-note-edge]')?.dataset.noteEdge
  editGesture(e,n,cell,handle==='start'||handle==='end'?handle:'move')
 }
 return <div className="piano-editor r13-piano" tabIndex={0} aria-label="Piano roll editor" onPointerDownCapture={e=>{if(!(e.target as HTMLElement).closest('button,input,select,textarea'))e.currentTarget.focus({preventScroll:true})}} onKeyDown={e=>{
  if((e.target as HTMLElement).closest('input:not([type=range]),select,textarea'))return
  if((e.ctrlKey||e.metaKey)&&!e.altKey){
   const key=e.key.toLowerCase()
   if(key==='a'||key==='c'||key==='v'){
    e.preventDefault();e.stopPropagation()
    if(!e.repeat){if(key==='a'){selectAll();setEditStatus('')}else if(key==='c')copy();else paste()}
   }
  }
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();remove()}
  if(e.key==='Escape'){setSelection([]);setEditStatus('')}
 }}>
  <div className="panel-title">PIANO ROLL — {channelLabel} <span>{steps} STEPS / 1⁄16</span></div>
  <div className="piano-tools piano-edit-modes" aria-label="Note editing tools">
   {(['Draw','Select','Slice','Mute'] as EditTool[]).map(t=>{const Icon=modeIcons[t];return <button type="button" aria-label={t} title={t==='Select'?'Select · drag a box from empty grid; Shift adds':t} aria-pressed={tool===t} key={t} onClick={()=>{setTool(t);setEditStatus('')}}><Icon size={14} aria-hidden="true"/><span>{t}</span></button>})}
   <button type="button" disabled={!selectedNotes.length} onClick={muteSelection}>{selectedNotes.length>0&&selectedNotes.every(n=>n.muted)?'Unmute selected':'Mute selected'}</button>
   <span className="piano-edit-divider" aria-hidden="true"/>
   <button type="button" aria-label="Select all notes" title="Select all notes · ⌘/Ctrl+A" onClick={()=>{selectAll();setEditStatus('')}}><SquareDashed size={14} aria-hidden="true"/></button>
   <button type="button" aria-label="Copy selected notes" title="Copy selected notes · ⌘/Ctrl+C" disabled={!selectedNotes.length} onClick={copy}><Copy size={14} aria-hidden="true"/><span>Copy</span></button>
   <button type="button" aria-label="Paste notes" title={`Paste at step ${Math.min(cursor.step,steps-1)+1} · ⌘/Ctrl+V`} onClick={paste}><ClipboardPaste size={14} aria-hidden="true"/><span>Paste</span></button>
   <button type="button" aria-label="Delete selected notes" title="Delete selected notes · Delete" disabled={!selectedNotes.length} onClick={remove}><Trash2 size={14} aria-hidden="true"/><span>Delete</span></button>
   {onUndo&&<button type="button" aria-label="Undo edit" title="Undo project edit · ⌘/Ctrl+Z" disabled={!canUndo} onClick={onUndo}><RotateCcw size={14} aria-hidden="true"/></button>}
   {onRedo&&<button type="button" aria-label="Redo edit" title="Redo project edit · ⌘/Ctrl+Shift+Z" disabled={!canRedo} onClick={onRedo}><RotateCw size={14} aria-hidden="true"/></button>}
   <output className="piano-edit-status" aria-live="polite">{editStatus||`${selectedNotes.length} selected · Paste at step ${Math.min(cursor.step,steps-1)+1}`}</output>
   <small title="Drag a note to move it. Right-drag or hold Option/Alt while dragging for free timing. Drag either note edge to resize. In Slice mode click within a note to split at that step. Keyboard: Option/Alt + arrows moves a note; Shift + Left/Right changes length.">Alt-drag free · Pinch zoom</small>
  </div>
  <div className="piano-tools">
   <label>Zoom X <input aria-label="Piano horizontal zoom" type="range" min="12" max="90" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
   <label>Y <input aria-label="Piano vertical zoom" type="range" min="12" max="48" value={height} onChange={e=>setHeight(+e.target.value)}/></label>
   <button onClick={()=>{setZoom(25);setHeight(20)}}>Reset zoom</button>
   <label>Length <select value={length} onChange={e=>setLength(+e.target.value)}>{[1,2,4,8,16].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>Velocity <input aria-label="New note velocity" type="range" min="1" max="100" value={velocity} onChange={e=>setVelocity(+e.target.value)}/>{velocity}</label>
   <select aria-label="Note scale" value={scale} onChange={e=>setScale(e.target.value)}>{scaleChoices.map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Chord mode" value={chord} onChange={e=>setChord(e.target.value)}>{['Single','Major','Minor','Major 7','Minor 7'].map(s=><option key={s}>{s}</option>)}</select>
   <button onClick={()=>{onChange([]);setSelection([])}}>Clear notes</button>
  </div>
  <div className="piano-scroll" ref={scrollRef}><div className="piano-grid" style={{width:timelineWidth(zoom,25,steps*zoom,keyWidth),minWidth:0}} onContextMenu={e=>{if((e.target as HTMLElement).closest('.note-on,.piano-note-region'))e.preventDefault()}}>
   <div className="piano-row piano-ruler" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}}><span>KEY</span>{Array.from({length:steps},(_,i)=><button key={i} type="button" aria-label={'Set paste step '+(i+1)} title={'Paste destination · step '+(i+1)} aria-current={cursor.step===i?'step':undefined} className={i%4===0?'beat-start':undefined} onClick={()=>{setCursor(old=>({...old,step:i}));setEditStatus('')}}>{i+1}</button>)}</div>
   {pitches.map(p=><div className="piano-row" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}} key={p} data-key-color={noteNames[p%12].includes('#')?'black':'white'}>
    <button className={noteNames[p%12].includes('#')?'black-key':'white-key'} aria-label={`Preview ${noteName(p)}`} onClick={()=>preview(p)}>{noteName(p)}</button>
    {Array.from({length:steps},(_,i)=>{
     const n=occupied.get(p+':'+i),head=!!n&&Math.floor(n.step)===i,end=!!n&&Math.ceil(n.step+n.length-1e-8)-1===i
     const selected=!!n&&selection.includes(keyOf(n))
     return <button key={i} type="button" title={`${noteName(p)} · step ${i+1}${n?' · velocity '+n.velocity+(n.muted?' · muted':''):''}`} aria-label={`${noteName(p)} step ${i+1}${n?` · ${n.muted?'muted note':'note'}`:' · empty'}`} aria-pressed={!!n}
      data-piano-pitch={p} data-piano-step={i} tabIndex={p===cursor.pitch&&i===Math.min(cursor.step,steps-1)?0:-1} onFocus={()=>{setCursor({pitch:p,step:i});setEditStatus(s=>s.startsWith('Copied')?s:'')}}
      onKeyDown={e=>{const direction={ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];if(!direction)return;e.preventDefault();e.stopPropagation();if(n&&e.shiftKey&&direction[1]){change(n,{length:clamp(n.length+direction[1],1,steps-n.step)});return}const nextP=clamp(p+direction[0],48,83),nextS=clamp(i+direction[1],0,steps-1);if(n&&e.altKey&&!change(n,{pitch:nextP,step:clamp(n.step+direction[1],0,steps-n.length)}))return;e.currentTarget.closest('.piano-grid')?.querySelector<HTMLElement>(`[data-piano-pitch="${nextP}"][data-piano-step="${nextS}"]`)?.focus()}}
      className={`note-cell ${n?'note-on':''} ${selected?'multi-selected':''} ${n?.muted?'note-muted':''} ${head?'note-start':''} ${end?'note-end':''} ${step===i?'note-playhead':''} ${allowed(p)?'':'off-scale'}`}
      onPointerDown={e=>{if(n)startNoteGesture(e,n,i);else selectBox(e)}}
      onClick={e=>clickCell(p,i,n,e.shiftKey||e.metaKey||e.ctrlKey)}>
       {n&&(tool==='Draw'||tool==='Select')&&<>{head&&<span className="note-edge note-edge-start" data-note-edge="start" title="Drag start to resize" aria-hidden="true"/>}{end&&<span className="note-edge note-edge-end" data-note-edge="end" title="Drag end to resize" aria-hidden="true"/>}</>}
     </button>
    })}
    {byPitch.get(p)?.map(n=>{
     const selected=selection.includes(keyOf(n))
     return <span aria-hidden="true" key={'region:'+keyOf(n)} data-note-position={n.step} data-note-duration={n.length}
      className={`piano-note-region${n.muted?' muted':''}${selected?' selected':''}`}
      title={`${noteName(p)} · step ${+(n.step+1).toFixed(2)}${n.muted?' · muted':''}`}
      style={{left:`calc(${keyWidth}px + (100% - ${keyWidth}px) * ${n.step/steps})`,width:`calc((100% - ${keyWidth}px) * ${n.length/steps})`,backgroundColor:n.muted?undefined:`hsl(146 54% ${36+n.velocity*.18}%)`}}
      onPointerDown={e=>startNoteGesture(e,n,n.step)}
      onClick={e=>{if(tool==='Slice'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){const row=e.currentTarget.parentElement?.getBoundingClientRect();if(row&&!blockClick.current){const x=(e.clientX-row.left-keyWidth)/(row.width-keyWidth)*steps;split(n,Math.round(x*8)/8)}}
      else clickCell(p,Math.floor(n.step),n,e.shiftKey||e.metaKey||e.ctrlKey)}}>
      {(tool==='Draw'||tool==='Select')&&<><i className="note-edge note-edge-start" data-note-edge="start"/><i className="note-edge note-edge-end" data-note-edge="end"/></>}
     </span>
    })}
   </div>)}
   <PianoVelocity notes={notes} selected={selection} steps={steps} playhead={step} keyWidth={keyWidth}
    noteName={noteName} noteKey={keyOf} onEdit={changeVelocity} onFocus={n=>{if(!selection.includes(keyOf(n)))select(n)}}/>
  </div></div>
 </div>
}
