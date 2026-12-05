import {useEffect,useRef,useState,type KeyboardEvent, type MouseEvent} from 'react'
import {ChevronRight,Ellipsis,Music2,AudioLines,Disc3,Mic,Piano,Drum,Radio} from 'lucide-react'
import {findTrapPatch} from './audio/TrapBank'
import {factoryVoiceName} from './audio/FactorySamples'
import {canRouteMidi} from './audio/MidiRoutes'
import type {DrumChannel} from './audio/AudioEngine'
import './channel-rack-menu.css'

export const rackIcons={none:null,drum:Drum,piano:Piano,audio:AudioLines,mic:Mic,disc:Disc3,synth:Radio}
const palette=['#54cfa1','#6fabeb','#d687d7','#f2ac65','#ee7373','#d8cc71','#9ea6b5']
export const rackColors=palette
export const rackVelocity=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(1,Math.min(100,v)):100
export type RackMenuAction='piano'|'graph'|'appearance'|'random-color'|'insert'|'replace'|'clone'|'delete'|'send'|'cut'|'copy'|'paste'|'fill2'|'fill4'|'fill8'|'fill-custom'|'left'|'right'|'midi-in'|'midi-out'
export type RackPopup={id:string;mode:'menu'|'appearance'|'graph'|'fill'|'midi-in'|'midi-out';x:number;y:number;generation:number}
const columns: ReadonlyArray<ReadonlyArray<ReadonlyArray<[RackMenuAction,string]>>>=[
 [[['piano','Open Piano Roll'],['graph','Graph editor · velocity']],[['appearance','Rename, color and icon…'],['random-color','Random color']],[['insert','Insert instrument'],['replace','Replace instrument']],[['clone','Clone channel'],['delete','Delete channel…']],[['send','Send to Playlist…']]],
 [[['cut','Cut steps and notes'],['copy','Copy steps and notes'],['paste','Paste steps and notes']],[['fill2','Fill each 2 steps'],['fill4','Fill each 4 steps'],['fill8','Fill each 8 steps'],['fill-custom','Advanced fill…']],[['left','Rotate left'],['right','Rotate right']],[['midi-in','Receive notes from…'],['midi-out','Transmit notes to…']]]
]

function instrumentName(channel:DrumChannel){
 return channel.nativeVst?'VST3 · Live instrument':channel.sample ? channel.sampleName||'Custom sample' :
  findTrapPatch(channel.instrumentPresetId)?.name||channel.factorySoundName||factoryVoiceName(channel.name)||'Synth channel'
}
export function rackInstrumentLabel(channel:DrumChannel){
 const sound=instrumentName(channel)
 return sound===channel.name?channel.name:`${channel.name} · ${sound}`
}
export function RackChannelLabel({channel,onMenu,onSelect}:{channel:DrumChannel;onMenu:(e:MouseEvent<HTMLElement>|KeyboardEvent<HTMLElement>)=>void;onSelect:()=>void}){
 const icon=channel.rackIcon??'none'
 const Icon=Object.prototype.hasOwnProperty.call(rackIcons,icon)?rackIcons[icon]:null
 const color=/^#[0-9a-f]{6}$/i.test(channel.rackColor??'')?channel.rackColor:undefined
 return <><button type="button" className="channel-name rack-channel-label" style={{borderInlineStartColor:color}} title={rackInstrumentLabel(channel)}
     onClick={e=>{e.stopPropagation();onSelect()}} onContextMenu={onMenu} onKeyDown={e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')onMenu(e)}}>
     <b>{Icon&&<Icon aria-hidden="true" size={11}/>}<span>{channel.name}</span></b><small data-assigned={Boolean(channel.sampleName||channel.nativeVst)} title={rackInstrumentLabel(channel)}>{instrumentName(channel)}</small>
   </button><button type="button" className="rack-channel-menu-trigger" title="Channel options" aria-label={`Channel options: ${channel.name}`} aria-haspopup="dialog" onClick={onMenu}><Ellipsis size={13}/></button></>
}

export function RackChannelPopup({popup,channel,disabled,close,action,onSave,onVelocity,onFill,channels,onRoutes}:{
 popup:RackPopup;channel:DrumChannel;disabled:RackMenuAction[];close:()=>void;action:(command:RackMenuAction)=>void;
 onSave:(patch:Partial<DrumChannel>)=>void;onVelocity:(step:number,velocity:number)=>void;onFill:(every:number,offset:number)=>void;channels:DrumChannel[];onRoutes:(changes:Map<string,string|undefined>)=>void
}){
 const dialog=useRef<HTMLDialogElement>(null)
 const editing=useRef(false)
 const endVelocity=()=>{if(editing.current){editing.current=false;window.dispatchEvent(new Event('bd-rotary-end'))}}
 const [name,setName]=useState(channel.name),[color,setColor]=useState(channel.rackColor??''),[icon,setIcon]=useState(channel.rackIcon??'none')
 const [every,setEvery]=useState(3),[offset,setOffset]=useState(0)
 const currentSource=channels.find(c=>c.id===channel.midiReceiveFrom)?.id??''
 const [source,setSource]=useState(currentSource)
 const [destinations,setDestinations]=useState(()=>new Set(channels.filter(c=>c.midiReceiveFrom===channel.id).map(c=>c.id)))
 const position=(id:string)=>channels.findIndex(c=>c.id===id)+1
 const routeLabel=(c:DrumChannel)=>position(c.id)+'. '+c.name

 useEffect(()=>{
  const el=dialog.current;if(!el)return;el.showModal()
  const positionMenu=()=>{
   if(popup.mode!=='menu')return
   const gutter=6,root=document.documentElement
   const {width,height}=el.getBoundingClientRect()
   el.style.left=Math.max(gutter,Math.min(popup.x,root.clientWidth-width-gutter))+'px'
   el.style.top=Math.max(gutter,Math.min(popup.y,root.clientHeight-height-gutter))+'px'
  }
  positionMenu()
  window.addEventListener('resize',positionMenu)
  return()=>{window.removeEventListener('resize',positionMenu);endVelocity();if(el.open)el.close()}
 },[popup.mode,popup.x,popup.y])
 const keyboard=(e:KeyboardEvent)=>{
  if(popup.mode!=='menu'||!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  const root=dialog.current;if(!root)return
  const lists=Array.from(root.querySelectorAll('.rack-popup-column')).map(column=>Array.from(column.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')))
  const col=Math.max(0,lists.findIndex(buttons=>buttons.includes(e.target as HTMLButtonElement))),set=lists[col],i=set.indexOf(e.target as HTMLButtonElement)
  if(!set.length)return
  e.preventDefault()
  const dest=e.key==='Home'?set[0]:e.key==='End'?set[set.length-1]:e.key==='ArrowLeft'||e.key==='ArrowRight'?lists[1-col][Math.max(0,Math.min(lists[1-col].length-1,i))]:set[(Math.max(0,i)+(e.key==='ArrowDown'?1:set.length-1))%set.length]
  dest?.focus()
 }
 return <dialog ref={dialog} className={`rack-popup rack-popup-${popup.mode}`} aria-label={`Channel options: ${channel.name}`}
  onCancel={e=>{e.preventDefault();close()}} onKeyDown={keyboard} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
  <header><Music2 size={13}/><strong>{channel.name}</strong><button type="button" onClick={close} aria-label="Close channel options">×</button></header>
  {popup.mode==='menu'&&<div className="rack-popup-columns">{columns.map((groups,i)=><div className="rack-popup-column" key={i}>{groups.map((group,j)=><section key={j}>{group.map(([id,text],k)=><button type="button" key={id} autoFocus={i===0&&j===0&&k===0} disabled={disabled.includes(id)} onClick={()=>action(id)}>{text}{(id==='insert'||id==='replace')&&<ChevronRight size={13}/>}</button>)}</section>)}</div>)}</div>}
  {popup.mode==='appearance'&&<form onSubmit={e=>{e.preventDefault();if(!name.trim())return;onSave({name:name.trim(),rackColor:color||undefined,rackIcon:icon})}}>
   <label>Channel name<input autoFocus required value={name} maxLength={70} onChange={e=>setName(e.target.value)}/></label>
   <label>Color<select aria-label="Color" value={color} onChange={e=>setColor(e.target.value)}><option value="">Default</option>{palette.map((hex,i)=><option key={hex} value={hex}>{['Emerald','Blue','Violet','Amber','Coral','Gold','Silver'][i]}</option>)}</select></label>
   <label>Icon<select aria-label="Icon" value={icon} onChange={e=>setIcon(e.target.value as keyof typeof rackIcons)}>{Object.keys(rackIcons).map(x=><option key={x}>{x}</option>)}</select></label>
   <button type="submit">Apply appearance</button>
  </form>}
  {popup.mode==='fill'&&<form onSubmit={e=>{e.preventDefault();onFill(every,offset)}}>
   <p>Replace this channel’s step triggers. Piano Roll notes stay unchanged.</p>
   <label>Spacing (steps)<input autoFocus type="number" min={1} max={channel.steps.length} value={every} onChange={e=>setEvery(+e.target.value)}/></label>
   <label>Starting offset (steps)<input type="number" min={0} max={channel.steps.length-1} value={offset} onChange={e=>setOffset(+e.target.value)}/></label>
   <button type="submit">Apply fill</button>
  </form>}
  {popup.mode==='midi-in'&&<form onSubmit={e=>{e.preventDefault();onRoutes(new Map([[channel.id,source||undefined]]))}}>
   <p>Layer this channel under another channel’s notes and step triggers. Its own sequence still plays.</p>
   <label>Receive notes from<select aria-label="Receive notes from" autoFocus value={source} onChange={e=>setSource(e.target.value)}>
    <option value="">None</option>{channels.filter(c=>c.id!==channel.id).map(c=><option key={c.id} value={c.id} disabled={c.id!==currentSource&&!canRouteMidi(channels,c.id,channel.id)}>{routeLabel(c)}</option>)}
   </select></label>
   <button type="submit">Apply MIDI input</button>
  </form>}
  {popup.mode==='midi-out'&&<form onSubmit={e=>{
    e.preventDefault()
    const edits=new Map<string,string|undefined>()
    for(const c of channels){if(c.id===channel.id)continue;if(destinations.has(c.id))edits.set(c.id,channel.id);else if(c.midiReceiveFrom===channel.id)edits.set(c.id,undefined)}
    onRoutes(edits)
  }}>
   <p>Layer these channels under this channel. Choosing one replaces its previous MIDI source.</p>
   <div className="rack-midi-targets">{channels.filter(c=>c.id!==channel.id).map(c=><label key={c.id}>
    <input type="checkbox" checked={destinations.has(c.id)} disabled={!destinations.has(c.id)&&!canRouteMidi(channels,channel.id,c.id)} onChange={e=>{
      const checked=e.target.checked;setDestinations(old=>{const next=new Set(old);if(checked)next.add(c.id);else next.delete(c.id);return next})
    }}/>
    <span>{routeLabel(c)}{c.midiReceiveFrom&&c.midiReceiveFrom!==channel.id?' · other source':''}</span>
   </label>)}</div>
   <button type="submit">Apply MIDI outputs</button>
  </form>}
  {popup.mode==='graph'&&<section className="rack-velocity"><p>Step velocity · enabled steps only · 100 = original level</p>
   <div className="rack-velocity-steps">{channel.steps.map((on,i)=><label key={i}><span>{i+1}</span><input type="range" min={1} max={100} aria-label={`Step ${i+1} velocity`} disabled={!on} value={rackVelocity(channel.stepVelocity?.[i])} onPointerDown={()=>{if(!editing.current){editing.current=true;window.dispatchEvent(new Event('bd-rotary-start'))}}} onPointerUp={endVelocity} onPointerCancel={endVelocity} onBlur={endVelocity} onChange={e=>onVelocity(i,+e.target.value)}/><output>{on?rackVelocity(channel.stepVelocity?.[i]):'–'}</output></label>)}</div>
  </section>}
 </dialog>
}
