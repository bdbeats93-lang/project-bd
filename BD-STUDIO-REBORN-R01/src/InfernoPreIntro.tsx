import {useEffect,useRef} from 'react'
import infernoSkull from './assets/inferno-skull.jpg'
import './inferno-pre-intro.css'

export function InfernoPreIntro({duration}:{duration:number}){
 const meter=useRef<HTMLProgressElement>(null)
 useEffect(()=>{
  const progress=meter.current,dialog=progress?.closest('dialog')
  if(!dialog||!progress)return
  let frame=0
  const active=()=>dialog.open&&dialog.dataset.stage==='inferno'&&!document.hidden
  const draw=(now:number)=>{
   frame=0
   if(!active())return
   const elapsed=Math.max(0,now-Number(dialog.dataset.startedAt??now))
   progress.value=Math.min(100,Math.floor(elapsed/duration*100))
   if(elapsed<duration)frame=requestAnimationFrame(draw)
  }
  const update=()=>{
   if(!active()){cancelAnimationFrame(frame);frame=0}
   else if(!frame)frame=requestAnimationFrame(draw)
  }
  const observer=new MutationObserver(update)
  observer.observe(dialog,{attributes:true,attributeFilter:['open','data-stage','data-started-at']})
  document.addEventListener('visibilitychange',update)
  update()
  return ()=>{
   cancelAnimationFrame(frame)
   observer.disconnect()
   document.removeEventListener('visibilitychange',update)
  }
 },[duration])
 return <section className="bd-preintro" aria-label="BD INFERNO pre-intro">
  <svg className="bd-preintro-icon" viewBox="86 13 314 430" aria-hidden="true">
   <defs>
    <filter id="bd-preintro-matte" colorInterpolationFilters="sRGB">
     <feComponentTransfer>
      <feFuncR type="linear" slope="1.09" intercept="-.09"/>
      <feFuncG type="linear" slope="1.025" intercept="-.025"/>
      <feFuncB type="linear" slope="1.025" intercept="-.025"/>
     </feComponentTransfer>
    </filter>
   </defs>
   <image href={infernoSkull} width="460" height="460" filter="url(#bd-preintro-matte)"/>
  </svg>
  <div className="bd-inferno-meter">
   <progress ref={meter} max="100" value="0" aria-label="Opening sequence progress"/>
  </div>
 </section>
}
