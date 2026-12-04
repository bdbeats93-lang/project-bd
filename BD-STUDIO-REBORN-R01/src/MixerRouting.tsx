import {useEffect,useState,type CSSProperties,type RefObject} from 'react'
import {ArrowDown,ArrowUp,ArrowUpRight,Link2,Unlink2} from 'lucide-react'
import {RotaryInput} from './RotaryInput'
import type {MixerRoutes} from './audio/MixerRoutes'
import './mixer-routing.css'

type RoutePortProps={
 source:string;sourceName:string;target:string;targetName:string
 amount:number|undefined;canConnect:boolean
 onToggle:()=>void;onAmount:(amount:number)=>void
}
export function MixerRoutePort({source,sourceName,target,targetName,amount,canConnect,onToggle,onAmount}:RoutePortProps){
 const connected=amount!==undefined
 const label=`Route ${sourceName} to ${targetName}`
 return <div className="mixer-route-port" data-mixer-port={target} data-connected={connected} data-source={source===target&&source!=='master'}>
  {source===target&&source!=='master'?<span className="mixer-route-source" title={`Routing source: ${sourceName}`} aria-label={`Routing source: ${sourceName}`}><ArrowDown size={16}/></span>:source!=='master'&&source!==target?<><button
   type="button" aria-pressed={connected} aria-label={label}
   aria-disabled={!connected&&!canConnect}
   title={connected?`Disconnect ${sourceName} → ${targetName}`:canConnect?`Connect ${sourceName} → ${targetName}`:`Cannot connect ${sourceName} → ${targetName}: feedback loop`}
   onClick={e=>{e.stopPropagation();onToggle()}}>{connected?<ArrowUp size={12}/>:<ArrowUpRight size={12}/>}</button>
   {connected&&<span className="mixer-send-knob" style={{'--send-angle':`${amount/100*270-135}deg`,'--send-arc':`${amount/100*270}deg`} as CSSProperties} onClick={e=>e.stopPropagation()}>
    <span aria-hidden="true"/>
    <RotaryInput aria-label={`${sourceName} send to ${targetName}`} aria-valuetext={`${amount}%`} min={0} max={100} value={amount} onValue={onAmount}
     onDoubleClick={()=>onAmount(100)}
     title={`${amount}% post-fader send · Drag to adjust · Double-click for unity`}/>
   </span>}</>:null}
 </div>
}

type Geometry={width:number;centers:Record<string,number>}
export function MixerRouteWires({layout,source,routes}:{layout:RefObject<HTMLDivElement>;source:string;routes:MixerRoutes}){
 const [{width,centers},setGeometry]=useState<Geometry>({width:0,centers:{}})
 useEffect(()=>{
  const el=layout.current
  if(!el)return
  const recompute=()=>{
   const base=el.getBoundingClientRect()
   if(!base.width)return
   const centers=Object.fromEntries(Array.from(el.querySelectorAll<HTMLElement>('[data-mixer-port]'),port=>{
    const rect=port.getBoundingClientRect()
    return [port.dataset.mixerPort!, Math.round((rect.left+rect.width/2-base.left)*2)/2]
   }))
   setGeometry(previous=>previous.width===base.width&&Object.keys(previous.centers).length===Object.keys(centers).length&&Object.entries(centers).every(([id,x])=>previous.centers[id]===x)?previous:{width:base.width,centers})
  }
  recompute()
  const observer=new ResizeObserver(recompute)
  observer.observe(el)
  const mutations=new MutationObserver(recompute)
  mutations.observe(el,{childList:true})
  return ()=>{observer.disconnect();mutations.disconnect()}
 },[layout])
 const start=centers[source], targets=Object.entries(routes).filter(([id])=>Number.isFinite(centers[id]))
 return <svg className="mixer-route-wires" aria-hidden="true" viewBox={`0 0 ${Math.max(width,1)} 44`} preserveAspectRatio="none">
  {Number.isFinite(start)&&targets.map(([id,n])=>{
   const end=centers[id],length=Math.abs(start-end),depth=Math.min(43,14+length*.16)
   return <path key={id} data-route-from={source} data-route-to={id} data-silent={n===0} d={`M${start} 0 C${start} ${depth},${end} ${depth},${end} 0`}/>
  })}
 </svg>
}

export function MixerRoutingStatus({name,master,count,error}:{name:string;master:boolean;count:number;error:string}){
 return <span className="mixer-routing-status" role="status" title={error||(master?'Select another strip to connect its outputs.':`Routing from ${name}. Green cables show post-fader outputs.`)}>
  {error?<><Unlink2 size={12}/>{error}</>:master?'STEREO / LIVE':<>{count?<Link2 size={12}/>:<Unlink2 size={12}/>}<span>{count?`${name} → ${count} ${count===1?'output':'outputs'}`:`${name} · No output`}</span></>}
 </span>
}
