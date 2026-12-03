import {useState,type ReactNode} from 'react'
let topLayer=100
export function FloatingWindow({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const [layer,setLayer]=useState(()=>++topLayer),[pin,setPin]=useState(false)
 const [pos,setPos]=useState({x:100,y:120}),[max,setMax]=useState(false),[min,setMin]=useState(false)
 return <section className={'floating-window '+(max?'floating-max':'')+(min?' floating-min':'')} onPointerDownCapture={()=>setLayer(++topLayer)} style={{...(max?{}:{left:pos.x,top:pos.y}),zIndex:layer+(pin?100000:0)}}><header onPointerDown={e=>{if(max||(e.target as HTMLElement).closest('button'))return;const x=e.clientX-pos.x,y=e.clientY-pos.y;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setPos({x:Math.max(0,Math.min(innerWidth-120,ev.clientX-x)),y:Math.max(0,Math.min(innerHeight-40,ev.clientY-y))});e.currentTarget.onpointerup=e.currentTarget.onpointercancel=()=>{e.currentTarget.onpointermove=null}}}>{title}<span/><button title="Always on top" aria-pressed={pin} onClick={()=>setPin(v=>!v)}>{pin?"◆":"◇"}</button><button onClick={()=>setMin(v=>!v)}>−</button><button onClick={()=>{setMax(v=>!v);setMin(false)}}>□</button><button onClick={onClose}>×</button></header>{!min&&<div className="floating-content">{children}</div>}</section>
}
