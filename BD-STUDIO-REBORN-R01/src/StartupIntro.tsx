import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import './startup-intro.css'
import {InfernoPreIntro} from './InfernoPreIntro'

const PREINTRO_MS=4000, SIGNATURE_MS=2000
const OPENING_MS=PREINTRO_MS+SIGNATURE_MS
// Play one file so Safari only has to authorize a single gesture, and the two cues cannot overlap.
const INTRO_SOUND=import.meta.env.BASE_URL+'intro/bd-trap-signature.mp3'
export const replayStartupIntro=()=>window.dispatchEvent(new Event('bd-replay-startup-intro'))

export function StartupIntro(){
 const layer=useRef<HTMLDialogElement>(null),sound=useRef<HTMLAudioElement>(null)
 const dismissRef=useRef<()=>void>(()=>{}),audibleRef=useRef<()=>void>(()=>{})
 const [showSound,setShowSound]=useState(false)
 useLayoutEffect(()=>{
  const dialog=layer.current,audio=sound.current
  if(!dialog?.showModal||!audio)return
  let stageTimer=0,timer=0,started=0,run=0,wasBlocked=false
  audio.volume=.78
  const stop=()=>{clearTimeout(stageTimer);clearTimeout(timer);run++;audio.pause()}
  const dismiss=()=>{
   stop()
   if(dialog.open)dialog.close()
  }
  const play=(generation:number)=>{
   if(document.hidden)return
   void audio.play().then(()=>{
    if(run!==generation||!dialog.open)return
    const elapsed=Math.max(0,performance.now()-started)/1000
    // Align playback to the logo if fetching/decoding took longer than a frame.
    if(audio.readyState>=1&&elapsed>audio.currentTime+.035&&elapsed<OPENING_MS/1000)audio.currentTime=elapsed
   }).catch((error:unknown)=>{
    if(run===generation&&dialog.open&&error instanceof DOMException&&error.name==='NotAllowedError'){wasBlocked=true;setShowSound(true)}
   })
  }
  const enterSignature=()=>{
   if(!dialog.open)return
   const progress=dialog.querySelector<HTMLProgressElement>(".bd-inferno-meter progress")
   if(progress)progress.value=100
   dialog.dataset.stage="signature"
  }
  const start=(replay=false)=>{
   stop();setShowSound(false);wasBlocked=false
   if(dialog.open&&replay){
    dialog.setAttribute('data-restarting','')
    dialog.dataset.stage='inferno'
    void dialog.offsetWidth
    dialog.removeAttribute('data-restarting')
   }else if(!dialog.open){
    dialog.dataset.stage='inferno'
    try{dialog.showModal()}catch{return}
   }
   started=performance.now()
   dialog.dataset.startedAt=String(started)
   stageTimer=window.setTimeout(enterSignature,PREINTRO_MS)
   timer=window.setTimeout(dismiss,OPENING_MS)
   audio.currentTime=0
   play(run)
  }
  const replay=()=>start(true)
  dismissRef.current=dismiss;audibleRef.current=replay
  const onVisible=()=>{
   if(!dialog.open)return
   if(document.hidden){audio.pause();return}
   const elapsed=performance.now()-started
   if(elapsed>=OPENING_MS){dismiss();return}
   if(elapsed>=PREINTRO_MS)enterSignature()
   if(!wasBlocked&&audio.paused){
    if(audio.readyState>=1)audio.currentTime=elapsed/1000
    play(run)
   }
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
 return <dialog ref={layer} className="bd-startup-intro" style={{'--bd-preintro-time':`${PREINTRO_MS}ms`} as CSSProperties} aria-label="BD Studio opening">
  <audio ref={sound} src={INTRO_SOUND} preload="auto" aria-hidden="true"/>
  <div className="bd-intro-field" aria-hidden="true"/>
  <InfernoPreIntro duration={PREINTRO_MS}/>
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
   <button type="button" className="bd-intro-skip" onClick={()=>dismissRef.current()} aria-label="Skip intro" title="Skip intro"><span className="bd-intro-control-label">Skip intro</span><span className="bd-intro-control-icon" aria-hidden="true">›</span></button>
   {showSound&&<button type="button" className="bd-intro-skip" onClick={()=>audibleRef.current()} aria-label="Play with sound" title="Play with sound"><span className="bd-intro-control-label">Play with sound</span><svg className="bd-intro-control-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2zM11 5q3 3 0 6M13 3q5 5 0 10"/></svg></button>}
  </div>
 </dialog>
}
