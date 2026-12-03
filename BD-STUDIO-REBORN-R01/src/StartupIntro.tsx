import {useLayoutEffect,useRef,useState} from 'react'
import './startup-intro.css'

const INTRO_MS=2000
const INTRO_SOUND=import.meta.env.BASE_URL+'intro/bd-signature.mp3'
export const replayStartupIntro=()=>window.dispatchEvent(new Event('bd-replay-startup-intro'))

export function StartupIntro(){
 const layer=useRef<HTMLDialogElement>(null),sound=useRef<HTMLAudioElement>(null)
 const dismissRef=useRef<()=>void>(()=>{}),audibleRef=useRef<()=>void>(()=>{})
 const [showSound,setShowSound]=useState(false)
 useLayoutEffect(()=>{
  const dialog=layer.current,audio=sound.current
  if(!dialog?.showModal||!audio)return
  let timer=0,deadline=0,run=0
  audio.volume=.78
  const stop=()=>{clearTimeout(timer);run++;audio.pause()}
  const dismiss=()=>{
   stop()
   if(dialog.open)dialog.close()
  }
  const play=(generation:number)=>{
   if(document.hidden)return
   void audio.play().then(()=>{
    if(run!==generation||!dialog.open)return
    const elapsed=Math.max(0,performance.now()-(deadline-INTRO_MS))/1000
    // Align playback to the logo if fetching/decoding took longer than a frame.
    if(audio.readyState>=1&&elapsed>audio.currentTime+.035&&elapsed<INTRO_MS/1000)audio.currentTime=elapsed
   }).catch((error:unknown)=>{
    if(run===generation&&dialog.open&&error instanceof DOMException&&error.name==='NotAllowedError')setShowSound(true)
   })
  }
  const start=(replay=false)=>{
   stop();setShowSound(false)
   if(!dialog.open){
    try{dialog.showModal()}catch{return}
   }else if(replay){
    // Clicking the sound control restarts both parts on the same downbeat.
    dialog.setAttribute('data-restarting','')
    void dialog.offsetWidth
    dialog.removeAttribute('data-restarting')
   }
   deadline=performance.now()+INTRO_MS
   timer=window.setTimeout(dismiss,INTRO_MS)
   audio.currentTime=0
   play(run)
  }
  const replay=()=>start(true)
  dismissRef.current=dismiss;audibleRef.current=replay
  const onVisible=()=>{
   if(document.hidden){audio.pause();return}
   if(dialog.open&&performance.now()>=deadline)dismiss()
  }
  const keys=(event:KeyboardEvent)=>{
   if(!dialog.open||event.key==='Tab')return
   if(event.key==='Escape'){event.preventDefault();dismiss()}
   else if(event.key==='Enter'||event.key===' '){
    const button=(event.target instanceof Element?event.target.closest('button'):null)
    if(button&&dialog.contains(button)){event.preventDefault();button.click()}
   }
   // The DAW has document-wide keyboard commands; do not trigger them from the splash.
   event.stopImmediatePropagation()
  }
  const onClosed=()=>{if(!dialog.open)stop()}
  dialog.addEventListener('close',onClosed)
  window.addEventListener('bd-replay-startup-intro',replay)
  window.addEventListener('keydown',keys,true)
  document.addEventListener('visibilitychange',onVisible)
  start()
  return ()=>{
   dialog.removeEventListener('close',onClosed)
   window.removeEventListener('bd-replay-startup-intro',replay)
   window.removeEventListener('keydown',keys,true)
   document.removeEventListener('visibilitychange',onVisible)
   dismiss()
  }
 },[])
 return <dialog ref={layer} className="bd-startup-intro" aria-label="BD Studio opening">
  <audio ref={sound} src={INTRO_SOUND} preload="auto" aria-hidden="true"/>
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
  <div className="bd-intro-controls">
   <button type="button" className="bd-intro-skip" onClick={()=>dismissRef.current()}>Skip intro <span aria-hidden="true">›</span></button>
   {showSound&&<button type="button" className="bd-intro-skip" onClick={()=>audibleRef.current()}>Play with sound</button>}
  </div>
 </dialog>
}
