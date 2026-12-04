import {displayedMixerStrips,insertLabel} from './MixerConsoleState'
import {InsertLiveMonitor} from './InsertLiveMonitor'
import {MixerRoutePort,MixerRouteWires,MixerRoutingStatus} from './MixerRouting'
import {canRoute,customMixerIds,routesFor,type MixerRoutes} from './audio/MixerRoutes'
import {PresetControls,applySavedMix,captureMix,insertProcessingPreset} from './UserPresets'
import {VocalChainPresets} from './VocalChainPresets'
import {RotaryInput} from './RotaryInput'
import './mixer-strip-controls.css'
import './mixer-plugin-drag.css'
import {endMixerPluginDrag,isMixerPluginDrag,readMixerPluginDrag} from './MixerPluginDrag'
import {ctl} from './audio/Automation'
import {SignatureFX} from "./SignatureFX"
import {lazy,Suspense,useEffect,useMemo,useRef,useState,type DragEvent} from 'react'
import {FloatingWindow} from "./FloatingWindow"
import {EQPanel} from "./EQPanel"
import {defaultEQ,defaultStrip,fxNames,type FXKind,type FXSlot,type StripSettings} from './audio/Mixer'
import type {AudioEngine} from './audio/AudioEngine'
const FactoryEffectPresets=lazy(()=>import('./FactoryEffectPresets').then(m=>({default:m.FactoryEffectPresets})))
const maxCustomMixerBuses=32
const levelReadout=(v:number)=>v===0?'−∞ dB':`${(20*Math.log10(v/100)).toFixed(1)} dB`
function MixerStripControls({id,name,level,pan,onChange}:{id:string;name:string;level:number;pan:number;onChange:(patch:Partial<StripSettings>)=>void}){
 const panText=pan===0?'Center':`${Math.abs(pan)}% ${pan<0?'left':'right'}`
 const knobs=[
  ['level','VOL',level,0,120,100,levelReadout(level),'Mixer volume'],
  ['pan','PAN',pan,-100,100,0,panText,'pan'],
 ] as const
 return <div className="mixer-strip-controls">{knobs.map(([key,label,value,min,max,reset,readout,accessible])=><div key={key} className="mixer-strip-control" data-control={key}>
  <i aria-hidden="true" className="mixer-strip-dial" style={{transform:`rotate(${(value-min)/(max-min)*270-135}deg)`}}/>
  <RotaryInput aria-label={`${name} ${accessible}`} aria-valuetext={readout}
    title={`${readout} · Drag to adjust · Double-click to reset · Right-click to automate`}
    min={min} max={max} value={value} onValue={v=>onChange({[key]:v})}
    onDoubleClick={()=>onChange({[key]:reset})} automation={ctl(id,key,`${name} · ${key==='level'?'fader':key}`,min,max)}/>
  <b aria-hidden="true">{label}</b>
 </div>)}</div>
}
export function MixerPanel({engine,channels,mix,onChange,onClose,focusRequest,dockMaximize=true,order,autoNames,neutralNames,onOrder,onMoveSlot}:{engine:AudioEngine;channels:{id:string;name:string}[];mix:Record<string,StripSettings>;onChange:(m:Record<string,StripSettings>)=>void;onClose:()=>void;focusRequest?:{id:string;index:number}|null;dockMaximize?:boolean;order:string[];autoNames:Record<string,string>;neutralNames:boolean;onOrder:(order:string[])=>void;onMoveSlot:(id:string,from:number,to:number)=>void}){
 const [maximized,setMaximized]=useState(false)
 const maximizeButton=useRef<HTMLButtonElement>(null)
 const expanded=dockMaximize&&maximized
 useEffect(()=>{if(!dockMaximize)setMaximized(false)},[dockMaximize])
 const [eqOpen,setEqOpen]=useState(false),[inserts,setInserts]=useState(false);const [selected,setSelected]=useState('master'),[meters,setMeters]=useState<Record<string,number>>({});
 useEffect(()=>{const timer=window.setInterval(()=>setMeters(engine.meters()),50);return()=>clearInterval(timer)},[engine]);
 const [routeError,setRouteError]=useState(''),[renaming,setRenaming]=useState(false),[nameDraft,setNameDraft]=useState('')
 const stripLayout=useRef<HTMLDivElement>(null)
 const strips=useMemo(()=>displayedMixerStrips([...channels,{id:'keys',name:'BD Keys'}],mix,order,neutralNames,autoNames),[channels,mix,order,neutralNames,autoNames])
 const custom=customMixerIds(mix),ids=useMemo(()=>[...new Set([...strips.map(c=>c.id),...Object.keys(mix)])],[strips,mix])
 const active=strips.find(c=>c.id===selected)||strips[0],s=mix[active.id]||defaultStrip()
 const routing=useMemo(()=>{
  const routes=routesFor(active.id,mix,ids)
  const allowed=new Set(active.id==='master'?[]:strips.filter(c=>canRoute(active.id,c.id,mix,ids)).map(c=>c.id))
  return {routes,allowed}
 },[active.id,mix,ids,strips])
 const {routes,allowed}=routing
 const pickStrip=(id:string)=>{if(id===active.id)return;setSelected(id);setRenaming(false);setRouteError('')}
 const addInsert=()=>{
  if(custom.length>=maxCustomMixerBuses)return
  const id='bus-'+crypto.randomUUID()
  onChange({...mix,[id]:defaultStrip()})
  pickStrip(id)
  requestAnimationFrame(()=>stripLayout.current?.querySelector<HTMLElement>(`[data-mixer-strip="${id}"] .strip-name`)?.focus())
 }
 const nameInsert=()=>{
  const name=nameDraft.trim()
  if(!name||active.id==='master')return
  if(strips.some(c=>c.id!==active.id&&c.name.toLowerCase()===name.toLowerCase())){setRouteError('Name is already in use.');return}
  setRouteError('');patch(active.id,{busName:name.slice(0,40)});setRenaming(false)
 }
 const toggleRoute=(target:string)=>{
  if(active.id==='master'||target===active.id)return
  const next:MixerRoutes={...routes}
  if(Object.hasOwn(next,target))delete next[target]
  else{
   if(!allowed.has(target)){setRouteError('Feedback loop blocked.');return}
   next[target]=100
  }
  setRouteError('');patch(active.id,{routes:next})
 }
 const changeSend=(target:string,n:number)=>{
  if(!Object.hasOwn(routes,target))return
  if(n>0&&!allowed.has(target)){setRouteError('Feedback loop blocked.');return}
  setRouteError('');patch(active.id,{routes:{...routes,[target]:Math.max(0,Math.min(100,n))}})
 }
 const [editor,setEditor]=useState<{id:string;index:number}|null>(null);const slots=Array.from({length:10},(_,i)=>s.slots?.[i]||null);const editSlot=(id:string,index:number,value:FXSlot|null)=>{const a=Array.from({length:10},(_,i)=>mix[id]?.slots?.[i]||null);a[index]=value;patch(id,{slots:a})};const edited=editor?mix[editor.id]?.slots?.[editor.index]:null;
 useEffect(()=>{if(focusRequest){setSelected(focusRequest.id);setInserts(true);setEditor(focusRequest);setRenaming(false);setRouteError('')}},[focusRequest]);
 const [slotSelection,setSlotSelection]=useState<{id:string;index:number;value:FXSlot|null}>()
 const editorIdentity=useRef<FXSlot|null>(null)
 const slotFocus=(id:string,index:number)=>setSlotSelection(old=>{
  const value=mix[id]?.slots?.[index]??null
  return old?.id===id&&old.index===index&&old.value===value?old:{id,index,value}
 })
 useEffect(()=>{
  if(!slotSelection)return
  const available=mix[slotSelection.id]?.slots
  if(slotSelection.value&&available){
   const next=available.indexOf(slotSelection.value)
   if(next>=0&&next!==slotSelection.index){setSlotSelection({...slotSelection,index:next});return}
  }
  const value=available?.[slotSelection.index]??null
  if(value!==slotSelection.value)setSlotSelection({...slotSelection,value})
 },[mix,slotSelection])
 useEffect(()=>{
  if(!editor){editorIdentity.current=null;return}
  const available=mix[editor.id]?.slots
  if(available&&editorIdentity.current){
   const index=available.indexOf(editorIdentity.current)
   if(index>=0&&index!==editor.index){setEditor({...editor,index});return}
  }
  editorIdentity.current=available?.[editor.index]??null
 },[mix,editor])
 const editSlotWindow=(id:string,index:number)=>{
  editorIdentity.current=mix[id]?.slots?.[index]??null
  setEditor({id,index})
 }
 const reorderKeys=(e:React.KeyboardEvent<HTMLDivElement>)=>{
  const el=e.target as HTMLElement
  if(!e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||el.closest('input,textarea,[contenteditable=true]'))return false
  if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&el.closest('.strip')){
   const id=el.closest<HTMLElement>('.strip')?.dataset.mixerStrip
   const index=strips.findIndex(c=>c.id===id),to=index+(e.key==='ArrowLeft'?-1:1)
   if(!id||el.closest('.mixer-route-port')||index<1||to<1||to>=strips.length)return false
   e.preventDefault();e.stopPropagation();if(e.repeat)return true
   const next=strips.slice(1).map(c=>c.id),panel=e.currentTarget
   ;[next[index-1],next[to-1]]=[next[to-1],next[index-1]]
   onOrder([...next,...order.filter(key=>!next.includes(key))]);pickStrip(id)
   requestAnimationFrame(()=>[...panel.querySelectorAll<HTMLButtonElement>('.strip-name')].find(button=>button.closest<HTMLElement>('.strip')?.dataset.mixerStrip===id)?.focus({preventScroll:true}))
   return true
  }
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   const slot=el.closest<HTMLElement>('[data-mixer-slot]')
   if(!slot)return false
   const from=Number(slot.dataset.mixerSlot),to=from+(e.key==='ArrowUp'?-1:1)
   if(!Number.isInteger(from)||!slots[from]||to<0||to>=slots.length)return false
   e.preventDefault();e.stopPropagation();if(e.repeat)return true
   const panel=e.currentTarget
   setSlotSelection({id:active.id,index:to,value:slots[from]});onMoveSlot(active.id,from,to)
   requestAnimationFrame(()=>panel.querySelector<HTMLButtonElement>('[data-mixer-slot="'+to+'"] .mixer-slot-select')?.focus({preventScroll:true}))
   return true
  }
  return false
 }
 const patch=(id:string,p:Partial<StripSettings>)=>onChange({...mix,[id]:{...(mix[id]||defaultStrip()),...p}});
 const [fxDropTarget,setFxDropTarget]=useState(''),[fxDropNotice,setFxDropNotice]=useState('')
 const fxDropTimer=useRef<number>()
 useEffect(()=>{
  const clear=()=>setFxDropTarget('')
  window.addEventListener('dragend',clear)
  return()=>{window.removeEventListener('dragend',clear);window.clearTimeout(fxDropTimer.current)}
 },[])
 const firstFreeFx=(id:string)=>Array.from({length:10},(_,i)=>i).find(i=>!mix[id]?.slots?.[i])??-1
 const fxDragOver=(e:DragEvent,id:string,index=firstFreeFx(id))=>{
  if(!isMixerPluginDrag(e.dataTransfer))return
  e.preventDefault();e.stopPropagation()
  e.dataTransfer.dropEffect=index<0?'none':'copy'
  setFxDropTarget(e.currentTarget.getAttribute('data-fx-drop')??'')
 }
 const fxDragLeave=(e:DragEvent)=>{
  if(e.relatedTarget instanceof Node&&e.currentTarget.contains(e.relatedTarget))return
  const target=e.currentTarget.getAttribute('data-fx-drop')
  setFxDropTarget(current=>current===target?'':current)
 }
 const fxDrop=(e:DragEvent,id:string,name:string,index=firstFreeFx(id))=>{
  if(!isMixerPluginDrag(e.dataTransfer))return
  e.preventDefault();e.stopPropagation();setFxDropTarget('')
  const kind=readMixerPluginDrag(e.dataTransfer)
  endMixerPluginDrag()
  if(!kind)return
  window.clearTimeout(fxDropTimer.current)
  if(index<0||mix[id]?.slots?.[index]){
   setFxDropNotice(index<0?'No free inserts on '+name+'.':'Insert '+(index+1)+' is occupied. No plugin replaced.')
  }else{
   editSlot(id,index,{kind,enabled:true,amount:50})
   pickStrip(id)
   setFxDropNotice(fxNames[kind]+' added to '+name+' · Insert '+String(index+1).padStart(2,'0')+'.')
  }
  fxDropTimer.current=window.setTimeout(()=>setFxDropNotice(''),4200)
 }
 const addButton=<button className="mixer-add-insert" type="button" aria-label="Add Mixer channel" title={custom.length>=maxCustomMixerBuses?'32 custom Mixer inserts already added':'Add a Mixer insert for routing, effects or sends'} disabled={custom.length>=maxCustomMixerBuses} onClick={addInsert}>＋ Insert</button>
 const renameButton=active.id!=='master'&&<button className="mixer-rename-trigger" type="button" aria-label="Rename Mixer channel" onClick={()=>{setNameDraft(active.name);setRouteError('');setRenaming(v=>!v)}}>Name</button>
 const renameForm=renaming&&<form className="mixer-rename-form" onSubmit={e=>{e.preventDefault();nameInsert()}}>
  <input autoFocus aria-label="Mixer insert name" value={nameDraft} maxLength={40} onChange={e=>setNameDraft(e.target.value)}/>
  <button type="submit" disabled={!nameDraft.trim()}>Rename</button>
  <button type="button" onClick={()=>{setRenaming(false);setRouteError('')}}>Cancel</button>
  {routeError&&<small role="alert">{routeError}</small>}
 </form>
 const dial=(label:string,key:'low'|'mid'|'high'|'reverb'|'delay',min:number,max:number)=><label className="fxdial" key={key}><span>{label}</span><RotaryInput aria-label={label} min={min} max={max} resetValue={0} value={s[key]} onValue={v=>patch(active.id,{[key]:v})} automation={ctl(active.id,key,active.name+" · "+label,min,max)}/><output>{s[key]}{min<0?' dB':'%'}</output></label>;
 return <div className={"panel mixer pro-mixer"+(inserts?" mix-edit-view":"")+(expanded?" mixer-maximized":"")} onKeyDown={e=>{
  if(reorderKeys(e))return
  if(e.key!=='Escape'||e.defaultPrevented||!e.currentTarget.contains(e.target as Node))return
  if(renaming){e.preventDefault();e.stopPropagation();setRenaming(false);return}
  if(!expanded)return
  e.preventDefault();e.stopPropagation();setMaximized(false);maximizeButton.current?.focus({preventScroll:true})
 }}><div className="panel-title mixer-console-title">MIXER · CONSOLE <span className="mix-head-actions">{inserts&&<>{addButton}{renameButton}</>}<button aria-label="Show insert effects" aria-pressed={inserts} onClick={()=>setInserts(v=>!v)}>{inserts?"STRIPS":"INSERT FX"}</button>{dockMaximize&&<button type="button" ref={maximizeButton} aria-label={expanded?'Restore Mixer':'Maximize Mixer'} aria-pressed={expanded} title={expanded?'Restore docked Mixer (Esc)':'Maximize docked Mixer'} onClick={()=>setMaximized(v=>!v)}>{expanded?'↙ Restore':'↗ Maximize'}</button>}<button aria-label="Close mixer" onClick={onClose}>×</button></span></div>{fxDropNotice&&<div className="mixer-fx-drop-notice" role="status">{fxDropNotice}</div>}<div className="mix-subhead"><span className="mixer-insert-tools">INSERTS {addButton}{renameButton}</span><MixerRoutingStatus name={active.name} master={active.id==='master'} count={Object.keys(routes).length} error={routeError}/></div><div className="strips"><div className="mixer-route-layout" ref={stripLayout}>{strips.map((c,i)=>{const v=mix[c.id]||defaultStrip();return <div key={c.id} data-mixer-strip={c.id} data-fx-drop={'strip:'+c.id} data-fx-drop-hover={fxDropTarget==='strip:'+c.id?(firstFreeFx(c.id)<0?'blocked':'ready'):undefined} onDragOver={e=>fxDragOver(e,c.id)} onDragLeave={fxDragLeave} onDrop={e=>fxDrop(e,c.id,c.name)} className={'strip '+(active.id===c.id?'mix-selected':'')} onClick={()=>pickStrip(c.id)}><button className="strip-name" aria-pressed={active.id===c.id} title={`${insertLabel(i)} · ${c.name}`} onClick={()=>pickStrip(c.id)}>{c.name}</button><small>{i===0?'MST':String(i).padStart(2,'0')}</small><MixerStripControls id={c.id} name={c.name} level={v.level} pan={v.pan} onChange={p=>patch(c.id,p)}/><small>{v.pan===0?'C':v.pan<0?'L'+-v.pan:'R'+v.pan}</small><div className="fader-area"><div className="meter-scale" aria-hidden="true">{[0,-6,-12,-24,-48].map(db=><span key={db} style={{top:`${-db/60*100}%`}}>{db===0?'0':'−'+Math.abs(db)}</span>)}</div><div className="live-meter" title="Post-fader peak · dBFS" aria-hidden="true"><i style={{height:`${(meters[c.id]||0)*100}%`}}/></div><RotaryInput aria-label={c.name+' fader'} min={0} max={120} value={v.level} onValue={n=>patch(c.id,{level:n})} automation={ctl(c.id,'level',c.name+' · fader',0,120)}/></div><small>{levelReadout(v.level)}</small><button className={v.mute?'mix-on':''} onClick={()=>patch(c.id,{mute:!v.mute})}>M</button>{i!==0&&<button className={v.solo?'mix-on':''} onClick={()=>patch(c.id,{solo:!v.solo})}>S</button>}<MixerRoutePort source={active.id} sourceName={active.name} target={c.id} targetName={c.name} amount={routes[c.id]} canConnect={allowed.has(c.id)} onToggle={()=>toggleRoute(c.id)} onAmount={n=>changeSend(c.id,n)}/></div>})}<MixerRouteWires layout={stripLayout} source={active.id} routes={routes}/></div></div><div className="panel-title mixer-insert-title">INSERT FX <select aria-label="Mixer insert channel" title={active.name} value={active.id} onChange={e=>pickStrip(e.target.value)}>{strips.map(c=><option key={c.id} value={c.id} title={c.name}>{c.name}</option>)}</select></div><div className="fx-rack"><div className="fx-slots">{renameForm}<strong>PLUGIN INSERTS · 10 SLOTS</strong><details className="mixer-user-presets"><summary>USER MIXER PRESETS</summary><PresetControls label="Channel" capture={()=>({type:'strip',settings:s})} match={p=>p.type==='strip'} apply={p=>{if(p.type==='strip'){if(!window.confirm(`Replace processing and inserts on ${active.name}? Routing stays unchanged.`))return '';onChange({...mix,[active.id]:insertProcessingPreset(p.settings,s)});return 'Applied channel preset.'}}}/><PresetControls label="Full mix" capture={()=>({type:'mix',strips:captureMix(strips,mix)})} match={p=>p.type==='mix'} apply={p=>p.type==='mix'?applySavedMix(p.strips,strips,mix,onChange):''}/></details><VocalChainPresets key={active.id} slots={slots} channel={active.name} onChange={next=>patch(active.id,{slots:next})}/>{slots.map((slot,i)=><div className="fx-slot" key={i} data-fx-drop={'slot:'+active.id+':'+i} data-fx-drop-hover={fxDropTarget==='slot:'+active.id+':'+i?(slot?'blocked':'ready'):undefined} onDragOver={e=>fxDragOver(e,active.id,slot?-1:i)} onDragLeave={fxDragLeave} onDrop={e=>fxDrop(e,active.id,active.name,i)} data-mixer-slot={i} data-slot-selected={slotSelection?.id===active.id&&slotSelection.index===i||undefined} onFocusCapture={()=>slotFocus(active.id,i)} onClick={()=>slotFocus(active.id,i)}><button type="button" className="mixer-slot-select" aria-label={'Select effect slot '+(i+1)} title="Select effect slot · Shift+↑/↓ to reorder" aria-pressed={slotSelection?.id===active.id&&slotSelection.index===i}>{String(i+1).padStart(2,'0')}</button><select aria-label={'Effect slot '+(i+1)} value={slot?.kind||''} onChange={e=>editSlot(active.id,i,e.target.value?{kind:e.target.value as FXKind,enabled:true,amount:50}:null)}><option value="">{slot?'Remove plugin':'＋ Add plugin'}</option>{Object.entries(fxNames).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>{slot&&<><button title="Bypass" aria-pressed={slot.enabled} onClick={()=>editSlot(active.id,i,{...slot,enabled:!slot.enabled})}>{slot.enabled?'ON':'OFF'}</button><button aria-label={`Edit effect slot ${i+1}`} onClick={()=>editSlotWindow(active.id,i)}>EDIT</button></>}</div>)}</div>{editor&&edited&&<FloatingWindow title={fxNames[edited.kind]+' · '+(strips.find(c=>c.id===editor.id)?.name||editor.id)} onClose={()=>setEditor(null)}><Suspense fallback={<small>Loading factory presets…</small>}><FactoryEffectPresets key={editor.id+':'+editor.index+':'+edited.kind} slot={edited} onChange={v=>editSlot(editor.id,editor.index,v)}/></Suspense><PresetControls key={edited.kind} label="Plugin" capture={()=>({type:'plugin',slot:edited})} match={p=>p.type==='plugin'&&p.slot.kind===edited.kind} apply={p=>{if(p.type==='plugin')editSlot(editor.id,editor.index,structuredClone(p.slot))}}/><InsertLiveMonitor key={editor.id+':'+editor.index} engine={engine} channel={editor.id} index={editor.index} enabled={edited.enabled} toggle={()=>editSlot(editor.id,editor.index,{...edited,enabled:!edited.enabled})} showTest={edited.kind!=='tune'}/><SignatureFX slot={edited} onChange={v=>editSlot(editor.id,editor.index,v)} engine={engine} channel={editor.id} index={editor.index}/></FloatingWindow>}<div className="fx-heading">BUILT-IN CHANNEL PROCESSING</div><button onClick={()=>setEqOpen(!eqOpen)}>BD EQ PRO <span>{eqOpen?"CLOSE":"OPEN"}</span></button>{eqOpen&&<FloatingWindow title={"BD EQ PRO · "+active.name} onClose={()=>setEqOpen(false)}><EQPanel engine={engine} id={active.id} bands={s.eq||defaultEQ()} onChange={eq=>patch(active.id,{eq})}/></FloatingWindow>}<div className="fx-heading">01 / THREE BAND EQ</div>{dial('LOW','low',-12,12)}{dial('MID','mid',-12,12)}{dial('HIGH','high',-12,12)}<button className={s.compressor?'mix-on':''} onClick={()=>patch(active.id,{compressor:!s.compressor})}>02 / COMPRESSOR <span>{s.compressor?'ON':'OFF'}</span></button><div className="fx-heading">03 / ROOM REVERB</div>{dial('MIX','reverb',0,100)}<div className="fx-heading">04 / TEMPO DELAY</div>{dial('MIX','delay',0,100)}<button className={s.limiter?'mix-on':''} onClick={()=>patch(active.id,{limiter:!s.limiter})}>05 / PEAK LIMITER <span>{s.limiter?'ON':'OFF'}</span></button><button onClick={()=>patch(active.id,{...defaultStrip(),slots:[]})}>Reset insert</button></div></div>
}
