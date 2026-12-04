import {createContext,useContext,useEffect,useRef,useState,type InputHTMLAttributes} from 'react'
import {createPortal} from 'react-dom'
import type {AutomationAddress} from './audio/Automation'
import './rotary-control.css'

export const AutomationControls=createContext<(lane:AutomationAddress,value:number)=>void>(()=>{})
export type RotaryProps=Omit<InputHTMLAttributes<HTMLInputElement>,'onChange'|'value'|'min'|'max'|'step'|'type'> & {
 value:number;min:number;max:number;step?:number;onValue:(value:number)=>void;automation?:AutomationAddress;nativeDrag?:boolean;resetValue?:number
}
export function RotaryInput({value,min,max,step=1,onValue,automation,nativeDrag=false,resetValue,...props}:RotaryProps){
 const start=useRef<{id:number;x:number;y:number;value:number}|null>(null)
 const [menu,setMenu]=useState<{x:number;y:number}|null>(null), button=useRef<HTMLButtonElement>(null)
 const send=useContext(AutomationControls)
 useEffect(()=>{if(!menu)return;button.current?.focus();const shut=()=>setMenu(null),key=(e:KeyboardEvent)=>{if(e.key==='Escape')shut()};window.addEventListener('pointerdown',shut);window.addEventListener('keydown',key);return()=>{window.removeEventListener('pointerdown',shut);window.removeEventListener('keydown',key)}},[menu])
 const finish=()=>{if(!start.current)return;start.current=null;window.dispatchEvent(new Event('bd-rotary-end'))}
 useEffect(()=>()=>{if(start.current){window.dispatchEvent(new Event('bd-rotary-end'));start.current=null}},[])
 return <>
  <input {...props} type="range" min={min} max={max} step={step} value={value}
   title={resetValue!==undefined ? [props.title,'Double-click to reset'].filter(Boolean).join(' · ') : props.title}
   className={`bd-rotary-input ${props.className??''}`}
   onChange={e=>onValue(+e.currentTarget.value)}
   onDoubleClick={e=>{
    if(resetValue!==undefined&&!props.disabled){e.preventDefault();e.stopPropagation();const next=Math.max(min,Math.min(max,resetValue));if(value!==next)onValue(next)}
    props.onDoubleClick?.(e)
   }}
   onPointerDown={e=>{if(e.button!==0||props.disabled)return;if(nativeDrag){start.current={id:e.pointerId,x:e.clientX,y:e.clientY,value};window.dispatchEvent(new Event('bd-rotary-start'));return}e.preventDefault();e.currentTarget.focus();start.current={id:e.pointerId,x:e.clientX,y:e.clientY,value};e.currentTarget.setPointerCapture(e.pointerId);window.dispatchEvent(new Event('bd-rotary-start'))}}
   onPointerMove={e=>{const s=start.current;if(nativeDrag||!s||s.id!==e.pointerId)return;const distance=(s.y-e.clientY)+(e.clientX-s.x)*.45;const raw=s.value+distance*(max-min)/(e.shiftKey?940:170);onValue(Math.max(min,Math.min(max,Number((min+Math.round((raw-min)/step)*step).toFixed(6)))))}}
   onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onBlur={e=>{finish();props.onBlur?.(e)}}
   onContextMenu={e=>{if(!automation)return;e.preventDefault();e.stopPropagation();setMenu({x:e.clientX,y:e.clientY})}}
   onKeyDown={e=>{if(!automation||!(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'))return;e.preventDefault();const r=e.currentTarget.getBoundingClientRect();setMenu({x:r.left,y:r.bottom})}}
  />
  {menu&&automation&&createPortal(<div className="bd-rotary-menu" style={{left:Math.max(4,Math.min(menu.x,innerWidth-225)),top:Math.max(4,Math.min(menu.y,innerHeight-60))}} onPointerDown={e=>e.stopPropagation()}>
   <button ref={button} type="button" onClick={()=>{send(automation,value);setMenu(null)}}>Create Playlist automation</button>
  </div>,document.body)}
 </>
}
