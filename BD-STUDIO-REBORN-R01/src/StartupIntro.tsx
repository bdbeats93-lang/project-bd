import {useLayoutEffect, useRef} from 'react'
import './startup-intro.css'

const INTRO_MS=1850
const STILL_MS=800

export function StartupIntro(){
 const layer=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
  const dialog=layer.current
  if(!dialog?.showModal)return
  try{dialog.showModal()}catch{return}
  const duration=window.matchMedia('(prefers-reduced-motion: reduce)').matches?STILL_MS:INTRO_MS
  const deadline=performance.now()+duration
  const dismiss=()=>{
   if(dialog.open)dialog.close()
  }
  const timer=window.setTimeout(dismiss,duration)
  const onVisible=()=>{if(!document.hidden&&performance.now()>=deadline)dismiss()}
  const keys=(event:KeyboardEvent)=>{
   if(!dialog.open||event.key==='Tab')return
   if(event.key==='Escape'||((event.key==='Enter'||event.key===' ')&&(event.target as HTMLElement|null)?.closest('.bd-intro-skip'))){
    event.preventDefault()
    dismiss()
   }
   // The DAW has document-wide keyboard commands. Do not send them to the
   // transport, QWERTY instruments, MIDI editor, or project during this splash.
   event.stopImmediatePropagation()
  }
  window.addEventListener('keydown',keys,true)
  document.addEventListener('visibilitychange',onVisible)
  return ()=>{
   window.clearTimeout(timer)
   window.removeEventListener('keydown',keys,true)
   document.removeEventListener('visibilitychange',onVisible)
   dismiss()
  }
 },[])
 return <dialog ref={layer} className="bd-startup-intro" aria-label="BD Studio opening">
  <div className="bd-intro-field" aria-hidden="true"/>
  <div className="bd-intro-corner bd-intro-corner-left" aria-hidden="true"/>
  <div className="bd-intro-corner bd-intro-corner-right" aria-hidden="true"/>
  <div className="bd-intro-lockup">
   <div className="bd-intro-wordmark" aria-label="BD STUDIO">
    <strong className="bd-intro-bd" aria-hidden="true">BD</strong>
    <div className="bd-intro-studio" aria-hidden="true"><b>STUDIO</b><small>PROFESSIONAL EDITION</small></div>
   </div>
   <div className="bd-intro-meter" aria-hidden="true">
    <svg viewBox="0 0 448 18" preserveAspectRatio="none" focusable="false">
     <path className="bd-intro-meter-base" d="M0 9H448"/>
     <path className="bd-intro-meter-wave" pathLength="1" d="M0 9H160l8-2 8 4 9-7 6 9 10-13 9 17 10-10 8 3 11-2 8 2 9-1H448"/>
    </svg>
   </div>
   <p>SIGNATURE SERIES</p>
  </div>
  <button type="button" className="bd-intro-skip" onClick={()=>layer.current?.close()}>Skip intro <span aria-hidden="true">›</span></button>
 </dialog>
}
