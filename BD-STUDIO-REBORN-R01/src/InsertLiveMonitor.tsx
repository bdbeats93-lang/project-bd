import {useEffect,useState} from 'react'
import {Activity,Play} from 'lucide-react'
import type {AudioEngine} from './audio/AudioEngine'
import {noInsertSignal} from './audio/InsertSignal'
import './inferno-pack.css'

export function InsertLiveMonitor({engine,channel,index,enabled,toggle,showTest=true}:{engine:AudioEngine;channel:string;index:number;enabled:boolean;toggle:()=>void;showTest?:boolean}){
 const [signal,setSignal]=useState(noInsertSignal),[demo,setDemo]=useState(false)
 useEffect(()=>{
  let timer=0,live=true
  setSignal(noInsertSignal)
  const refresh=()=>{
   if(!live||document.hidden)return
   const next=engine.slotSignal(channel,index)??noInsertSignal
   setSignal(old=>Math.abs(old.before-next.before)<.15&&Math.abs(old.after-next.after)<.15?old:next)
  }
  timer=window.setInterval(refresh,55);return()=>{live=false;clearInterval(timer);engine.releaseSlotSignal(channel,index)}
 },[engine,channel,index])
 useEffect(()=>{if(!demo)return;const id=window.setTimeout(()=>setDemo(false),2500);return()=>clearTimeout(id)},[demo])
 return <div className="insert-live-monitor" aria-label="Live insert monitor">
  <strong><Activity size={13}/> LIVE INSERT</strong>
  {([['IN',signal.before],['OUT',signal.after]] as const).map(([label,db])=><div key={label} className="insert-live-level" data-level={label} data-db={Math.round(db*10)/10}>
   <small>{label}</small><div className="insert-live-bar" aria-hidden="true"><i style={{transform:`scaleX(${Math.min(1,Math.max(0,(db+60)/60))})`}}/></div>
   <output aria-label={label+' peak'}>{db<=-89?'−∞':db.toFixed(1)} dBFS</output>
  </div>)}
  <button type="button" aria-label="Effect enabled" aria-pressed={enabled} onClick={toggle}>{enabled?'ACTIVE':'BYPASSED'}</button>
  {showTest&&<button type="button" disabled={demo} onClick={()=>{setDemo(true);void engine.previewInferno(channel).catch(()=>setDemo(false))}}><Play size={11}/> {demo?'Auditioning':'Test signal'}</button>}
 </div>
}
