import {useEffect,useRef,useState} from 'react'
import {Piano} from 'lucide-react'
import type {AudioEngine} from './audio/AudioEngine'
import './computer-piano.css'

export const computerNotes:Readonly<Record<string,number>>=Object.freeze({
 KeyA:60,KeyW:61,KeyS:62,KeyE:63,KeyD:64,KeyF:65,KeyT:66,KeyG:67,
 KeyY:68,KeyH:69,KeyU:70,KeyJ:71,KeyK:72,KeyO:73,KeyL:74,KeyP:75,Semicolon:76,
})
const preferenceKey='bd-studio-computer-piano'
const mapping='White keys: A S D F G H J K L and the key to the right of L · Black keys: W E T Y U O P · C4–E5'
function isEditing(target: EventTarget|null){
 return target instanceof Element&&!!target.closest('dialog[open],input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=combobox]')
}
export function ComputerPiano({engine,targetChannelId}:{engine:AudioEngine;targetChannelId?:string}){
 const target=useRef(targetChannelId);target.current=targetChannelId
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(preferenceKey)==='true'}catch{return false}})
 useEffect(()=>{
   try{localStorage.setItem(preferenceKey,String(enabled))}catch{/* storage can be disabled */}
   if(!enabled)return
   const press=(e:KeyboardEvent)=>{
     const pitch=computerNotes[e.code];
     if(pitch===undefined||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||isEditing(e.target))return;
     e.preventDefault();
     if(!e.repeat)void engine.startComputerNote(e.code,pitch,target.current).catch(()=>{/* Web Audio may reject when unavailable */})
   };
   const release=(e:KeyboardEvent)=>{if(computerNotes[e.code]!==undefined)engine.endComputerNote(e.code)};
   const releaseAll=()=>engine.releaseComputerNotes();
   const visibility=()=>{if(document.visibilityState!=='visible')releaseAll()};
   const focusIn=(e:FocusEvent)=>{if(isEditing(e.target))releaseAll()};
   window.addEventListener('keydown',press);window.addEventListener('keyup',release,true);
   window.addEventListener('blur',releaseAll);window.addEventListener('pagehide',releaseAll);
   document.addEventListener('visibilitychange',visibility);document.addEventListener('focusin',focusIn);
   return ()=>{
     window.removeEventListener('keydown',press);window.removeEventListener('keyup',release,true);
     window.removeEventListener('blur',releaseAll);window.removeEventListener('pagehide',releaseAll);
     document.removeEventListener('visibilitychange',visibility);document.removeEventListener('focusin',focusIn);releaseAll()
   };
 },[enabled,engine])
 return <button type="button" className="computer-piano" aria-label="Computer keyboard piano" title={mapping} aria-description={mapping} aria-pressed={enabled} onClick={()=>{if(!enabled)void engine.initialize().catch(()=>{});setEnabled(!enabled)}}><Piano size={15}/><span>QWERTY</span></button>
}
