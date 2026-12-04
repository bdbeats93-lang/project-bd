import {useEffect,useRef} from 'react'
import infernoSkull from './assets/inferno-skull.jpg'
import {attachInferno} from './inferno-opening-gl'
import './inferno-pre-intro.css'

export function InfernoPreIntro({duration}:{duration:number}){
 const stage=useRef<HTMLElement>(null), canvas=useRef<HTMLCanvasElement>(null)
 const image=useRef<HTMLImageElement>(null), meter=useRef<HTMLProgressElement>(null)
 useEffect(()=>{
  const root=stage.current, surface=canvas.current, art=image.current, progress=meter.current
  const dialog=root?.closest('dialog')
  if(!root||!surface||!art||!dialog||!progress)return
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
  let renderer:ReturnType<typeof attachInferno>, frame=0,lastPaint=-Infinity,lastValue=-1, disposed=false
  const active=()=>dialog.open&&dialog.dataset.stage==='inferno'&&!document.hidden
  const animate=(now:number)=>{
   frame=0
   if(!active())return
   const elapsed=Math.max(0, now-Number(dialog.dataset.startedAt??now))
   const percent=Math.min(100,Math.floor(elapsed/duration*100))
   if(lastValue!==percent){progress.value=percent;lastValue=percent}
   if(!motion.matches&&renderer&&now-lastPaint>=32){
    const drawn=renderer.draw(elapsed/1000)
    if(drawn)root.dataset.gpu='on'
    else delete root.dataset.gpu
    lastPaint=now
   }
   if(elapsed<duration)frame=requestAnimationFrame(animate)
  }
  const restart=()=>{
   if(!active()){cancelAnimationFrame(frame);frame=0;return}
   lastPaint=-Infinity
   if(!frame)frame=requestAnimationFrame(animate)
  }
  const setup=()=>{
   if(disposed||motion.matches||renderer)return
   renderer=attachInferno(surface,art)
   restart()
  }
  const reduce=()=>{
   if(motion.matches)delete root.dataset.gpu
   else if(art.complete&&art.naturalWidth)setup()
   restart()
  }
  const lost=()=>{delete root.dataset.gpu}
  const observer=new MutationObserver(restart)
  observer.observe(dialog,{attributes:true,attributeFilter:['open','data-stage','data-started-at']})
  document.addEventListener('visibilitychange',restart)
  surface.addEventListener('webglcontextlost',lost)
  motion.addEventListener('change',reduce)
  void art.decode().then(setup).catch(()=>{})
  restart()
  return ()=>{
   disposed=true;cancelAnimationFrame(frame)
   observer.disconnect();renderer?.release()
   document.removeEventListener('visibilitychange',restart)
   surface.removeEventListener('webglcontextlost',lost)
   motion.removeEventListener('change',reduce)
   delete root.dataset.gpu
  }
 },[duration])
 return <section ref={stage} className="bd-preintro" aria-label="BD INFERNO pre-intro">
  <div className="bd-inferno-set" aria-hidden="true">
   <div className="bd-inferno-grid"/>
   <svg className="bd-inferno-reticle" viewBox="0 0 360 360">
    <circle cx="180" cy="180" r="151" strokeDasharray="2 7"/>
    <circle cx="180" cy="180" r="138" strokeDasharray="48 12 6 8"/>
    <path d="M27 180h22m262 0h22M180 27v22m0 262v22"/>
   </svg>
   <div className="bd-preintro-portrait">
    <img ref={image} src={infernoSkull} alt="" decoding="async"/>
   </div>
   <canvas ref={canvas} className="bd-inferno-canvas"/>
  </div>
  <div className="bd-inferno-meter">
   <progress ref={meter} max="100" value="0" aria-label="Opening sequence progress"/>
  </div>
 </section>
}
