import {MIDI_MIN_PITCH,MIDI_MAX_PITCH,MIDI_PITCH_COUNT,PIANO_DEFAULT_TOP,MIDI_PITCH_CLASSES,MIDI_OCTAVE_STARTS,midiNoteName} from './audio/PianoPitch'
import type {NoteGlideMode} from './audio/NoteGlide'
import './roll-r13.css'
import {Group,Ungroup,ClipboardPaste,Copy,MousePointer2,Pencil,RotateCcw,RotateCw,Scissors,SquareDashed,Trash2,VolumeX} from 'lucide-react'
import {PianoNoteProperties,noteColors} from './PianoNoteProperties'
import {PianoVelocity,type NoteParameter} from './PianoVelocity'
import {pointerGesture} from './PointerGesture'
import {timelineWidth,useTimelinePinch} from './TimelinePinch'
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'

export type Note={pitch:number;step:number;length:number;velocity:number;channelId?:string;muted?:boolean;volume?:number;pan?:number;groupId?:string;color?:number;glide?:NoteGlideMode}
type EditTool='Draw'|'Select'|'Slice'|'Mute'|'Erase'
const editModes=['Draw','Select','Slice','Mute'] as const
const snapOptions=[['Off',0],['1/4',4],['1/8',2],['1/16',1],['1/16T',2/3],['1/32',.5],['1/64',.25]] as const
const minimumNote=1/64
const maxZoom=50
type Motion='move'|'start'|'end'
const noteNames:readonly string[]=MIDI_PITCH_CLASSES
const scaleChoices=['Chromatic',...noteNames.flatMap(n=>[n+' Major',n+' Minor'])]
const pitches=Array.from({length:MIDI_PITCH_COUNT},(_,i)=>MIDI_MAX_PITCH-i)
const keyWidth=58
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const keyOf=(n:Note)=>`${n.channelId??''}:${n.pitch}:${n.step}`
const noteName=midiNoteName
// Note data only, not the OS clipboard. It survives docking and switching instruments.
let copiedNotes:Omit<Note,'channelId'>[]=[]
const modeIcons={Draw:Pencil,Select:MousePointer2,Slice:Scissors,Mute:VolumeX}
const overlaps=(a:Note,b:Note)=>a.pitch===b.pitch&&a.step<b.step+b.length-1e-8&&b.step<a.step+a.length-1e-8

export function PianoRoll({notes,onChange,preview,step,steps,channelId,channelLabel='BD KEYS',onUndo,onRedo,canUndo=false,canRedo=false}:{
 steps:number;notes:Note[];onChange:(n:Note[])=>void;preview:(p:number)=>void;step:number;channelId?:string;channelLabel?:string;onUndo?:()=>void;onRedo?:()=>void;canUndo?:boolean;canRedo?:boolean
}){
 const [zoom,setZoom]=useState(25),[height,setHeight]=useState(20)
 const scrollRef=useRef<HTMLDivElement>(null)
 const prevHeight=useRef(0)
 useLayoutEffect(()=>{
  const scroller=scrollRef.current;if(!scroller)return
  const previous=prevHeight.current
  scroller.scrollTop=previous?scroller.scrollTop*height/previous:(MIDI_MAX_PITCH-PIANO_DEFAULT_TOP)*height
  prevHeight.current=height
 },[height])
 const jumpToPitch=(pitch:number)=>{
  const scroller=scrollRef.current;if(!scroller)return
  scroller.scrollTop=Math.max(0,(MIDI_MAX_PITCH-pitch)*height)
  setCursor(old=>({...old,pitch}))
 }
 useTimelinePinch({scroll:scrollRef,zoom,setZoom,min:12,max:maxZoom,hit:'.piano-grid',dataGrid:'.piano-grid',keyWidth})
 const [length,setLength]=useState(2),[velocity,setVelocity]=useState(80),[scale,setScale]=useState('Chromatic'),[chord,setChord]=useState('Single')
 const [tool,setTool]=useState<EditTool>('Draw'),[selection,setSelection]=useState<string[]>([]),[cursor,setCursor]=useState({pitch:PIANO_DEFAULT_TOP,step:0})
 const [snap,setSnap]=useState(1),[liveSelection,setLiveSelection]=useState<string[]>()
 const liveSelectionRef=useRef<string[]>()
 const [editStatus,setEditStatus]=useState('')
 const [properties,setProperties]=useState<string|null>(null)
 const blockClick=useRef(false),cancelGesture=useRef<(() => void)|null>(null)
 const latest=useRef(notes)
 latest.current=notes
 useEffect(()=>()=>cancelGesture.current?.(),[])
 useEffect(()=>{cancelGesture.current?.();setSelection([]);setProperties(null)},[channelId])
 const occupied=useMemo(()=>{
  const cells=new Map<string,Note>()
  for(const note of notes)for(let i=Math.max(0,Math.floor(note.step));i<Math.min(steps,Math.ceil(note.step+note.length-1e-8));i++){
   const k=note.pitch+':'+i;if(!cells.has(k))cells.set(k,note)
  }
  return cells
 },[notes,steps])
 const byPitch=useMemo(()=>{const map=new Map<number,Note[]>();for(const n of notes){const list=map.get(n.pitch);if(list)list.push(n);else map.set(n.pitch,[n])}return map},[notes])
 const displaySelection=liveSelection??selection
 const selectedNotes=notes.filter(n=>displaySelection.includes(keyOf(n)))
 const propertyNote=properties?notes.find(n=>keyOf(n)===properties):undefined
 const groupKeys=(n:Note,current=latest.current)=>n.groupId?current.filter(v=>v.groupId===n.groupId).map(keyOf):[keyOf(n)]
 const expandGroups=(ids:string[])=>[...new Set(latest.current.filter(n=>ids.includes(keyOf(n))).flatMap(n=>groupKeys(n)))]
 const groupSelected=()=>{
  const keys=new Set(expandGroups(selection));if(keys.size<2)return
  const members=latest.current.filter(n=>keys.has(keyOf(n)))
  if(members[0]?.groupId&&members.every(n=>n.groupId===members[0].groupId))return
  const groupId=crypto.randomUUID()
  onChange(latest.current.map(n=>keys.has(keyOf(n))?{...n,groupId}:n))
  setSelection([...keys]);setEditStatus('Grouped '+keys.size+' notes')
 }
 const ungroupSelected=()=>{
  const keys=new Set(expandGroups(selection));if(!latest.current.some(n=>keys.has(keyOf(n))&&n.groupId))return
  onChange(latest.current.map(n=>{if(!keys.has(keyOf(n))||!n.groupId)return n;const {groupId:_,...ungrouped}=n;return ungrouped}))
  setSelection([...keys]);setEditStatus('Ungrouped notes')
 }
 const openProperties=(n:Note)=>{cancelGesture.current?.();setProperties(keyOf(n))}

 const selectAll=()=>setSelection(notes.map(keyOf))
 const remove=()=>{
  if(!selectedNotes.length)return
  onChange(notes.filter(n=>!selection.includes(keyOf(n))));setSelection([]);setEditStatus('Deleted '+selectedNotes.length+' · Undo to restore')
 }
 const copy=()=>{
  if(!selectedNotes.length)return
  const first=Math.min(...selectedNotes.map(n=>n.step))
  copiedNotes=selectedNotes.map(({channelId:_,...n})=>({...n,step:n.step-first}))
  setEditStatus('Copied '+copiedNotes.length+' · choose a destination')
 }
 const paste=()=>{
  if(!copiedNotes.length){setEditStatus('Select and copy notes first');return}
  const dest=clamp(cursor.step,0,lastStep()),current=latest.current
  const fresh=new Map<string,string>()
  const additions=copiedNotes.map(note=>{
   if(note.groupId&&!fresh.has(note.groupId))fresh.set(note.groupId,crypto.randomUUID())
   return {...note,groupId:note.groupId?fresh.get(note.groupId):undefined,step:+(dest+note.step).toFixed(9),...(channelId?{channelId}:{})}
  })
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
 const toggleSelection=(n:Note)=>{const keys=groupKeys(n);setSelection(old=>keys.every(k=>old.includes(k))?old.filter(x=>!keys.includes(x)):[...new Set([...old,...keys])])}
 const select=(n:Note)=>setSelection(groupKeys(n))
 const change=(n:Note,patch:Partial<Note>)=>{
  const updated={...n,...patch};const current=latest.current
  if(!current.includes(n)||current.some(v=>v!==n&&overlaps(v,updated)))return false
  onChange(current.map(v=>v===n?updated:v))
  setSelection(v=>[...new Set([...v.filter(k=>k!==keyOf(n)&&groupKeys(n).includes(k)),keyOf(updated)])])
  return true
 }
 const nudgeNote=(note:Note,pitchDelta:number,stepDelta:number)=>{
  const current=latest.current,linked=new Set(groupKeys(note,current)),members=current.filter(n=>linked.has(keyOf(n)))
  const dx=clamp(stepDelta,-Math.min(...members.map(n=>n.step)),steps-Math.max(...members.map(n=>n.step+n.length)))
  const dy=clamp(pitchDelta,MIDI_MIN_PITCH-Math.min(...members.map(n=>n.pitch)),MIDI_MAX_PITCH-Math.max(...members.map(n=>n.pitch)))
  if(!dx&&!dy)return false
  const next=members.map(n=>({...n,pitch:n.pitch+dy,step:+(n.step+dx).toFixed(7)}))
  if(next.some(n=>current.some(other=>!linked.has(keyOf(other))&&overlaps(other,n))))return false
  const moved=new Map(members.map((n,i)=>[keyOf(n),next[i]]))
  onChange(current.map(n=>moved.get(keyOf(n))??n));setSelection(next.map(keyOf));return true
 }
 const changeExpression=(note:Note,parameter:NoteParameter,value:number)=>{
  const id=keyOf(note),current=latest.current
  if(!current.some(n=>keyOf(n)===id&&n[parameter]!==value))return
  const next=current.map(n=>keyOf(n)===id?{...n,[parameter]:value}:n)
  latest.current=next;onChange(next)
 }
 const split=(n:Note,i:number)=>{
  if(i<=n.step||i>=n.step+n.length)return
  const head={...n,length:i-n.step},tail={...n,step:i,length:n.step+n.length-i}
  onChange(notes.flatMap(v=>v===n?[head,tail]:[v]));setSelection([...new Set([...groupKeys(n).filter(k=>k!==keyOf(n)),keyOf(head),keyOf(tail)])])
 }
 const muteSelection=()=>{
  const mute=selectedNotes.some(n=>!n.muted)
  onChange(notes.map(n=>selection.includes(keyOf(n))?{...n,muted:mute}:n))
 }
 const erase=(n:Note)=>{
  const id=keyOf(n)
  onChange(latest.current.filter(v=>keyOf(v)!==id))
  setSelection(old=>old.filter(k=>k!==id));setEditStatus('Erased '+noteName(n.pitch)+' · click another note')
 }
 const snapAt=(x:number,round: 'floor'|'round'='round')=>snap?Math[round]((x+1e-9)/snap)*snap:+x.toFixed(7)
 const lastStep=()=>steps-minimumNote
 const coordinates=(target:HTMLElement,clientX:number)=>{const rect=target.closest('.piano-row')?.getBoundingClientRect();return rect&&rect.width>keyWidth?(clientX-rect.left-keyWidth)/(rect.width-keyWidth)*steps:0}
 const hitNote=(p:number,x:number)=>byPitch.get(p)?.find(n=>x>=n.step-1e-8&&x<n.step+n.length-1e-8)
 const clickCell=(p:number,i:number,n:Note|undefined,multi:boolean)=>{
  if(blockClick.current)return
  if(n){
   if(tool==='Erase')erase(n)
   else if(multi)toggleSelection(n)
   else if(tool==='Mute')change(n,{muted:!n.muted})
   else if(tool==='Slice')split(n,i)
   else select(n)
   return
  }
  if(tool==='Select')setCursor({pitch:p,step:i})
  if(tool!=='Draw'||!allowed(p)){if(tool==='Select'&&!multi)setSelection([]);return}
  const intervals=chord==='Major'?[0,4,7]:chord==='Minor'?[0,3,7]:chord==='Major 7'?[0,4,7,11]:chord==='Minor 7'?[0,3,7,10]:[0]
  const added=intervals.map(k=>({pitch:p+k,step:i,length:Math.min(length,steps-i),velocity,...(channelId?{channelId}:{})})).filter(n=>n.pitch<=MIDI_MAX_PITCH&&!notes.some(o=>overlaps(o,n)))
  if(!added.length)return
  setCursor({pitch:p,step:i});onChange([...notes,...added]);setSelection(added.map(keyOf));preview(p)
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
  const grouped=new Set(groupKeys(original))
  const group=motion==='move'?(selection.includes(keyOf(original))&&selectedNotes.length>1?selectedNotes:latest.current.filter(n=>grouped.has(keyOf(n)))):[original]
  const ids=new Set(group.map(keyOf)), untouched=latest.current.filter(n=>!ids.has(keyOf(n)))
  const ghosts=group.map(()=>{
   const ghost=document.createElement('span');ghost.className='piano-drag-preview'
   ghost.setAttribute('aria-hidden','true');return ghost
  })
  const head=original.step,tail=original.step+original.length
  const minStart=Math.min(...group.map(n=>n.step)),maxEnd=Math.max(...group.map(n=>n.step+n.length))
  const minPitch=Math.min(...group.map(n=>n.pitch)),maxPitch=Math.max(...group.map(n=>n.pitch))
  const durationMin=Math.min(original.length,!snap||free?minimumNote:snap)
  const calculate=(ev:PointerEvent)=>{
   const dx=(ev.clientX-startX+scroll.scrollLeft-originScroll.x)/column,dy=-(ev.clientY-startY+scroll.scrollTop-originScroll.y)/height
   const snapTo=(x:number)=>free?+x.toFixed(7):snapAt(x)
   let moved:Note[]
   if(motion==='move'){
    const x=clamp(snapTo(head+dx)-head,-minStart,Math.max(0,steps-maxEnd)),y=clamp(Math.round(dy),MIDI_MIN_PITCH-minPitch,MIDI_MAX_PITCH-maxPitch)
    moved=group.map(n=>({...n,step:+(n.step+x).toFixed(7),pitch:n.pitch+y}))
   }else if(motion==='start'){const next=clamp(snapTo(head+dx),0,tail-durationMin);moved=[{...original,step:next,length:tail-next}]}
   else moved=[{...original,length:clamp(snapTo(tail+dx)-head,durationMin,steps-head)}]
   return {moved,valid:!moved.some(note=>untouched.some(v=>overlaps(v,note)))}
  }
  cancelGesture.current=pointerGesture(e.nativeEvent,(ev,moved)=>{
   if(!moved){
    if(e.shiftKey||e.metaKey||e.ctrlKey&&!free)toggleSelection(original)
    else if(!selection.includes(keyOf(original)))select(original)
    return
   }
   const result=calculate(ev)
   if(result.valid&&result.moved.some((note,i)=>note.pitch!==group[i].pitch||Math.abs(note.step-group[i].step)>1e-8||Math.abs(note.length-group[i].length)>1e-8)){
    const map=new Map(group.map((n,i)=>[keyOf(n),result.moved[i]]))
    onChange(latest.current.map(n=>map.get(keyOf(n))??n));setSelection(result.moved.map(keyOf))
    const target=map.get(keyOf(original))!
    if(motion==='move'&&target.pitch!==original.pitch&&!original.muted)preview(target.pitch)
   }
  },{
   threshold:3,buttonMask:e.button===2?2:1,capture:origin,
   onMove:ev=>{
    const rect=scroll.getBoundingClientRect(),dock=grid.querySelector('.piano-velocity-lane')?.getBoundingClientRect().height??0
    if(ev.clientY<startY-6&&ev.clientY<rect.top+16&&ev.clientY>=rect.top-40)scroll.scrollTop-=height
    else if(ev.clientY>startY+6&&ev.clientY>rect.bottom-dock-16&&ev.clientY<=rect.bottom+40)scroll.scrollTop+=height
    if(ev.clientX>startX+6&&ev.clientX>rect.right-14&&ev.clientX<=rect.right+40)scroll.scrollLeft+=column
    else if(ev.clientX<startX-6&&ev.clientX<rect.left+keyWidth+8&&ev.clientX>=rect.left-40)scroll.scrollLeft-=column
    const {moved,valid}=calculate(ev)
    if(!ghosts[0].parentNode){grid.append(...ghosts);origin.classList.add('drag-origin')}
    moved.forEach((note,i)=>{
     const ghost=ghosts[i];ghost.classList.toggle('blocked',!valid)
     ghost.style.transform=`translate3d(${keyWidth+note.step*column}px,${(MIDI_MAX_PITCH+1-note.pitch)*height+2}px,0)`
     ghost.style.width=`${note.length*column}px`;ghost.style.height=`${height-4}px`
    })
   },
   onEnd:()=>{
    ghosts.forEach(ghost=>ghost.remove());origin.classList.remove('drag-origin');cancelGesture.current=null
    window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
   }
  })
 }
 const isShiftSelect=(e:ReactPointerEvent<HTMLElement>)=>e.button===0&&e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey
 const selectBox=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(e.button!==0||(tool!=='Select'&&!isShiftSelect(e)))return
  const origin=e.currentTarget,grid=origin.closest<HTMLElement>('.piano-grid'),scroll=grid?.parentElement
  if(!grid||!scroll)return
  e.preventDefault();e.stopPropagation()
  cancelGesture.current?.();blockClick.current=true
  origin.focus({preventScroll:true})
  const column=(grid.getBoundingClientRect().width-keyWidth)/steps
  if(column<=0){blockClick.current=false;return}
  const point=(clientX:number,clientY:number)=>{
   const bounds=grid.getBoundingClientRect()
   return {x:clamp(clientX-bounds.left-keyWidth,0,column*steps),y:clamp(clientY-bounds.top-height,0,MIDI_PITCH_COUNT*height)}
  }
  const first=point(e.clientX,e.clientY),multi=e.shiftKey||e.metaKey||e.ctrlKey
  const marquee=document.createElement('span')
  marquee.className='piano-selection-box';marquee.setAttribute('aria-hidden','true')
  const box=(event:PointerEvent)=>{
   const end=point(event.clientX,event.clientY)
   return {left:Math.min(first.x,end.x),right:Math.max(first.x,end.x),top:Math.min(first.y,end.y),bottom:Math.max(first.y,end.y)}
  }
  const intersect=(r:ReturnType<typeof box>)=>{
   const hit=latest.current.filter(n=>n.step*column<r.right&&(n.step+n.length)*column>r.left&&
     (MIDI_MAX_PITCH-n.pitch)*height<r.bottom&&(MIDI_MAX_PITCH+1-n.pitch)*height>r.top).map(keyOf)
   return expandGroups(multi?[...selection,...hit]:hit)
  }
  cancelGesture.current=pointerGesture(e.nativeEvent,(event,moved)=>{
   setEditStatus('')
   if(!moved){
    if(!multi)setSelection([])
    setCursor({pitch:Number(origin.dataset.pianoPitch),step:clamp(snapAt(first.x/column,'floor'),0,lastStep())})
    return
   }
   setSelection(intersect(box(event)))
  },{threshold:3,capture:origin,
   onMove:event=>{
    const bounds=scroll.getBoundingClientRect(),dock=grid.querySelector('.piano-velocity-lane')?.getBoundingClientRect().height??0
    if(event.clientX>e.clientX+6&&event.clientX>bounds.right-13)scroll.scrollLeft+=column
    else if(event.clientX<e.clientX-6&&event.clientX<bounds.left+keyWidth+7)scroll.scrollLeft-=column
    if(event.clientY>e.clientY+6&&event.clientY>bounds.bottom-dock-10)scroll.scrollTop+=height
    else if(event.clientY<e.clientY-6&&event.clientY<bounds.top+height+6)scroll.scrollTop-=height
    const r=box(event),ids=intersect(r),prev=liveSelectionRef.current
    if(!prev||prev.length!==ids.length||prev.some((x,i)=>x!==ids[i])){liveSelectionRef.current=ids;setLiveSelection(ids)}
    if(!marquee.parentNode)grid.append(marquee)
    Object.assign(marquee.style,{left:(keyWidth+r.left)+'px',top:(height+r.top)+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'})
   },onEnd:()=>{
    marquee.remove();liveSelectionRef.current=undefined;setLiveSelection(undefined);cancelGesture.current=null
    window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
   }})
 }
 const startNoteGesture=(e:ReactPointerEvent<HTMLElement>,n:Note,cell:number)=>{
  if(isShiftSelect(e)){
   // Temporary additive selection: keep the current tool and prevent its click/drag action.
   e.preventDefault();e.stopPropagation();cancelGesture.current?.();blockClick.current=true
   e.currentTarget.closest('.piano-grid')?.querySelector<HTMLElement>(`[data-piano-pitch="${n.pitch}"][data-piano-step="${Math.floor(cell)}"]`)?.focus({preventScroll:true})
   cancelGesture.current=pointerGesture(e.nativeEvent,(_end,moved)=>{
    if(!moved)toggleSelection(n)
   },{capture:e.currentTarget,threshold:3,onEnd:()=>{
    cancelGesture.current=null;window.setTimeout(()=>{if(!cancelGesture.current)blockClick.current=false},0)
   }})
   return
  }
  if(tool==='Erase')return
  if(e.button===2||(e.button===0&&e.altKey)){editGesture(e,n,cell,'move',true);return}
  if(e.button!==0||(tool!=='Draw'&&tool!=='Select'))return
  const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-note-edge]')?.dataset.noteEdge
  editGesture(e,n,cell,handle==='start'||handle==='end'?handle:'move')
 }
 return <div className={`piano-editor r13-piano${tool==='Erase'?' piano-eraser':''}`} tabIndex={0} aria-label="Piano roll editor" onPointerDownCapture={e=>{if(!(e.target as HTMLElement).closest('button,input,select,textarea'))e.currentTarget.focus({preventScroll:true})}} onKeyDown={e=>{
  if((e.target as HTMLElement).closest('input:not([type=range]),select,textarea,dialog'))return
  if(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['g','h'].includes(e.key.toLowerCase())){
   e.preventDefault();e.stopPropagation();if(!e.repeat){if(e.key.toLowerCase()==='g')groupSelected();else ungroupSelected()}return
  }
  if((e.ctrlKey||e.metaKey)&&!e.altKey){
   const key=e.key.toLowerCase()
   if(key==='a'||key==='c'||key==='v'){
    e.preventDefault();e.stopPropagation()
    if(!e.repeat){if(key==='a'){selectAll();setEditStatus('')}else if(key==='c')copy();else paste()}
   }
  }
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();remove()}
  if(e.key==='Escape'){setSelection([]);setEditStatus('');if(tool==='Erase')setTool('Draw')}
 }}>
  {propertyNote&&<PianoNoteProperties key={properties} note={propertyNote} steps={steps} close={()=>setProperties(null)} apply={patch=>Object.keys(patch).length===0||change(propertyNote,patch)}/>}
  <div className="panel-title">PIANO ROLL — {channelLabel} <span>{steps} STEPS / 1⁄16</span></div>
  <div className="piano-tools piano-edit-modes" aria-label="Note editing tools">
   {editModes.map(t=>{const Icon=modeIcons[t];return <button type="button" aria-label={t} title={t==='Select'?'Select · drag from empty grid · Shift+click or Shift+drag adds without switching tools':t} aria-pressed={tool===t} key={t} onClick={()=>{setTool(t);setEditStatus('')}}><Icon size={14} aria-hidden="true"/><span>{t}</span></button>})}
   <button type="button" disabled={!selectedNotes.length} onClick={muteSelection}>{selectedNotes.length>0&&selectedNotes.every(n=>n.muted)?'Unmute selected':'Mute selected'}</button>
   <span className="piano-edit-divider" aria-hidden="true"/>
   <button type="button" aria-label="Select all notes" title="Select all notes · ⌘/Ctrl+A" onClick={()=>{selectAll();setEditStatus('')}}><SquareDashed size={14} aria-hidden="true"/></button>
   <button type="button" aria-label="Copy selected notes" title="Copy selected notes · ⌘/Ctrl+C" disabled={!selectedNotes.length} onClick={copy}><Copy size={14} aria-hidden="true"/><span>Copy</span></button>
   <button type="button" aria-label="Paste notes" title={`Paste at step ${+(clamp(cursor.step,0,lastStep())+1).toFixed(3)} · ⌘/Ctrl+V`} onClick={paste}><ClipboardPaste size={14} aria-hidden="true"/><span>Paste</span></button>
   <button type="button" disabled={selectedNotes.length<2} onClick={groupSelected} aria-label="Group selected notes" title="Group selected notes · Shift+G"><Group size={14} aria-hidden="true"/><span>Group</span></button>
   <button type="button" disabled={!selectedNotes.some(n=>n.groupId)} onClick={ungroupSelected} aria-label="Ungroup selected notes" title="Ungroup selected notes · Shift+H"><Ungroup size={14} aria-hidden="true"/><span>Ungroup</span></button>
   <button type="button" aria-label="Delete notes individually" title="Eraser · click notes one by one. Delete or Backspace removes the selection." aria-pressed={tool==='Erase'} onClick={()=>{setTool(tool==='Erase'?'Draw':'Erase');setEditStatus(tool==='Erase'?'':'Eraser · click a note to remove it')}}><Trash2 size={14} aria-hidden="true"/><span>Delete</span></button>
   {onUndo&&<button type="button" aria-label="Undo edit" title="Undo project edit · ⌘/Ctrl+Z" disabled={!canUndo} onClick={onUndo}><RotateCcw size={14} aria-hidden="true"/></button>}
   {onRedo&&<button type="button" aria-label="Redo edit" title="Redo project edit · ⌘/Ctrl+Shift+Z" disabled={!canRedo} onClick={onRedo}><RotateCw size={14} aria-hidden="true"/></button>}
   <output className="piano-edit-status" aria-live="polite">{editStatus||`${selectedNotes.length} selected · Paste at step ${+(clamp(cursor.step,0,lastStep())+1).toFixed(3)}`}</output>
   <small title="Drag a note to move it. Right-drag or hold Option/Alt while dragging for free timing. Drag either note edge to resize. In Slice mode click within a note to split at that step. Keyboard: Option/Alt + arrows moves a note; Shift + Left/Right changes length.">Alt-drag free · Pinch zoom</small>
  </div>
  <div className="piano-tools">
   <label>Snap <select aria-label="Piano snap" value={snap} onChange={e=>setSnap(+e.target.value)}>{snapOptions.map(([label,value])=><option key={label} value={value}>{label}</option>)}</select></label>
   <label>Zoom X <input aria-label="Piano horizontal zoom" type="range" min="12" max={maxZoom} value={zoom} aria-valuetext={zoom*4+'%'} onChange={e=>setZoom(+e.target.value)}/><output>{zoom*4}%</output></label>
   <label>Y <input aria-label="Piano vertical zoom" type="range" min="12" max="40" aria-valuetext={height*5+'%'} value={height} onChange={e=>setHeight(+e.target.value)}/><output>{height*5}%</output></label>
   <button onClick={()=>{setZoom(25);setHeight(20)}}>Reset zoom</button>
   <label>Go to <select aria-label="Jump to Piano Roll octave" value="" onChange={e=>{if(e.target.value!=='')jumpToPitch(+e.target.value)}}>
    <option value="">Octave</option>{MIDI_OCTAVE_STARTS.slice().reverse().map(p=><option key={p} value={p}>{noteName(p)}</option>)}
    <option value={MIDI_MAX_PITCH}>{noteName(MIDI_MAX_PITCH)} · highest</option>
   </select></label>
   <button type="button" onClick={()=>jumpToPitch(PIANO_DEFAULT_TOP)} title="Jump to the starting register">Center keys</button>
   <label>Length <select value={length} onChange={e=>setLength(+e.target.value)}>{[1,2,4,8,16].map(n=><option key={n}>{n}</option>)}</select></label>
   <label>Velocity <input aria-label="New note velocity" type="range" min="1" max="100" value={velocity} onChange={e=>setVelocity(+e.target.value)}/>{velocity}</label>
   <select aria-label="Note scale" value={scale} onChange={e=>setScale(e.target.value)}>{scaleChoices.map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Chord mode" value={chord} onChange={e=>setChord(e.target.value)}>{['Single','Major','Minor','Major 7','Minor 7'].map(s=><option key={s}>{s}</option>)}</select>
   <button onClick={()=>{onChange([]);setSelection([])}}>Clear notes</button>
  </div>
  <div className="piano-scroll" ref={scrollRef}><div className="piano-grid" style={{width:timelineWidth(zoom,25,steps*zoom,keyWidth),minWidth:0}} onContextMenu={e=>{if((e.target as HTMLElement).closest('.note-on,.piano-note-region'))e.preventDefault()}}>
   <div className="piano-row piano-ruler" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}}><span title="Full MIDI range: C−1 to G9">KEY</span>{Array.from({length:steps},(_,i)=><button key={i} type="button" aria-label={'Set paste step '+(i+1)} title={'Paste destination · step '+(i+1)} aria-current={Math.floor(cursor.step)===i?'step':undefined} className={i%4===0?'beat-start':undefined} onClick={()=>{setCursor(old=>({...old,step:i}));setEditStatus('')}}>{i+1}</button>)}</div>
   {pitches.map(p=><div className="piano-row" style={{gridTemplateColumns:`${keyWidth}px repeat(${steps},minmax(${zoom}px,1fr))`,height}} key={p} data-key-color={noteNames[p%12].includes('#')?'black':'white'}>
    <button className={noteNames[p%12].includes('#')?'black-key':'white-key'} aria-label={`Preview ${noteName(p)}`} onClick={()=>preview(p)}>{noteName(p)}</button>
    {Array.from({length:steps},(_,i)=>{
     const n=occupied.get(p+':'+i),head=!!n&&Math.floor(n.step)===i,end=!!n&&Math.ceil(n.step+n.length-1e-8)-1===i
     const selected=!!n&&displaySelection.includes(keyOf(n))
     return <button key={i} type="button" title={`${noteName(p)} · step ${i+1}${n?' · velocity '+n.velocity+(n.muted?' · muted':''):''}`} aria-label={`${noteName(p)} step ${i+1}${n?` · ${n.muted?'muted note':'note'}`:' · empty'}`} aria-pressed={!!n}
      data-piano-pitch={p} data-piano-step={i} tabIndex={p===cursor.pitch&&i===Math.floor(clamp(cursor.step,0,lastStep()))?0:-1} onFocus={()=>{setCursor({pitch:p,step:i});setEditStatus(s=>s.startsWith('Copied')?s:'')}}
      onKeyDown={e=>{if(n&&e.key==='Enter'&&tool!=='Erase'){e.preventDefault();openProperties(n);return}const direction={ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];if(!direction)return;e.preventDefault();e.stopPropagation();if(n&&e.shiftKey&&direction[1]){const unit=snap||.25;change(n,{length:clamp(n.length+direction[1]*unit,Math.min(n.length,unit),steps-n.step)});return}const nextP=clamp(p+direction[0],MIDI_MIN_PITCH,MIDI_MAX_PITCH),nextS=clamp(i+direction[1],0,steps-1);if(n&&e.altKey&&!nudgeNote(n,direction[0],direction[1]*(snap||.25)))return;e.currentTarget.closest('.piano-grid')?.querySelector<HTMLElement>(`[data-piano-pitch="${nextP}"][data-piano-step="${nextS}"]`)?.focus()}}
      className={`note-cell ${n?'note-on':''} ${selected?'multi-selected':''} ${n?.muted?'note-muted':''} ${head?'note-start':''} ${end?'note-end':''} ${step===i?'note-playhead':''} ${allowed(p)?'':'off-scale'}`}
      onPointerDown={e=>{const target=hitNote(p,coordinates(e.currentTarget,e.clientX));if(target)startNoteGesture(e,target,i);else selectBox(e)}}
      onDoubleClick={e=>{if(n&&(tool==='Draw'||tool==='Select')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey)openProperties(n)}}
      onClick={e=>{
       const x=e.detail?coordinates(e.currentTarget,e.clientX):i
       clickCell(p,clamp(snapAt(x,'floor'),0,lastStep()),e.detail?hitNote(p,x):n,e.shiftKey||e.metaKey||e.ctrlKey)
      }}>
       {n&&(tool==='Draw'||tool==='Select')&&<>{head&&<span className="note-edge note-edge-start" data-note-edge="start" title="Drag start to resize" aria-hidden="true"/>}{end&&<span className="note-edge note-edge-end" data-note-edge="end" title="Drag end to resize" aria-hidden="true"/>}</>}
     </button>
    })}
    {byPitch.get(p)?.map(n=>{
     const selected=displaySelection.includes(keyOf(n))
     return <span aria-hidden="true" key={'region:'+keyOf(n)} data-note-position={n.step} data-note-duration={n.length} data-note-pitch={n.pitch} data-note-group={n.groupId} data-note-glide={n.glide}
      className={`piano-note-region${n.muted?' muted':''}${selected?' selected':''}`}
      title={`${noteName(p)} · step ${+(n.step+1).toFixed(2)}${n.muted?' · muted':''}${n.glide==='slide'?' · Slide target (no attack)':n.glide==='portamento'?' · Portamento':''}`}
      style={{left:`calc(${keyWidth}px + (100% - ${keyWidth}px) * ${n.step/steps})`,width:`calc((100% - ${keyWidth}px) * ${n.length/steps})`,backgroundColor:n.muted?undefined:`hsl(${noteColors[n.color??0]?.hue??146} 54% ${36+n.velocity*.18}%)`}}
      onPointerDown={e=>startNoteGesture(e,n,n.step)}
      onDoubleClick={e=>{if((tool==='Draw'||tool==='Select')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.stopPropagation();openProperties(n)}}}
      onClick={e=>{if(tool==='Slice'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){const row=e.currentTarget.parentElement?.getBoundingClientRect();if(row&&!blockClick.current){const x=(e.clientX-row.left-keyWidth)/(row.width-keyWidth)*steps;split(n,snapAt(x))}}
      else clickCell(p,Math.floor(n.step),n,e.shiftKey||e.metaKey||e.ctrlKey)}}>
      {n.glide&&<i aria-hidden="true" className="piano-note-glide-mark">{n.glide==='slide'?'◢':'∿'}</i>}
      {(tool==='Draw'||tool==='Select')&&<><i className="note-edge note-edge-start" data-note-edge="start"/><i className="note-edge note-edge-end" data-note-edge="end"/></>}
     </span>
    })}
   </div>)}
   <PianoVelocity notes={notes} selected={displaySelection} steps={steps} playhead={step} keyWidth={keyWidth}
    noteName={noteName} noteKey={keyOf} onEdit={changeExpression} onFocus={n=>{if(!selection.includes(keyOf(n)))select(n)}}/>
  </div></div>
 </div>
}
