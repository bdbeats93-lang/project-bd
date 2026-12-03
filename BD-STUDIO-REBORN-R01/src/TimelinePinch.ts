import {useEffect,useLayoutEffect,useRef,type RefObject} from 'react'

type SafariGesture=Event & {scale?:number;clientX?:number}
type Anchor={grid:HTMLElement;fraction:number;x:number}
type Options={
 scroll:RefObject<HTMLElement>;zoom:number;setZoom:(value:number)=>void;min:number;max:number;
 hit:string;dataGrid:string;keyWidth?:number;view?:string;
}

/** One horizontal time axis: the same edit grid, not a browser page zoom. */
export function timelineWidth(zoom:number,reset:number,minimum:number,keys:number){
 const ratio=zoom/reset
 return `max(${keys+minimum}px, calc(${100*ratio}% + ${keys*(1-ratio)}px))`
}

export function useTimelinePinch({scroll,zoom,setZoom,min,max,hit,dataGrid,keyWidth=0,view}:Options){
 const zoomRef=useRef(zoom)
 const anchor=useRef<Anchor|null>(null)
 useLayoutEffect(()=>{
  zoomRef.current=zoom
  const proposed=anchor.current,surface=scroll.current
  anchor.current=null
  if(!surface||!proposed||!proposed.grid.isConnected||!surface.contains(proposed.grid))return
  const rect=proposed.grid.getBoundingClientRect()
  surface.scrollLeft+=rect.left+keyWidth+proposed.fraction*(rect.width-keyWidth)-proposed.x
 },[scroll,zoom,keyWidth,view])
 useEffect(()=>{
  const surface=scroll.current
  if(!surface)return
  let frame=0,requested=zoomRef.current,gestureScale:number|null=null
  const locate=(event:Event,x?:number):Anchor|null=>{
   const target=event.target instanceof Element?event.target.closest<HTMLElement>(hit):null
   if(!target||!surface.contains(target))return null
   const grid=target.matches(dataGrid)?target:target.querySelector<HTMLElement>(dataGrid)??surface.querySelector<HTMLElement>(dataGrid)
   if(!grid)return null
   const rect=grid.getBoundingClientRect()
   const clientX=typeof x==='number'&&Number.isFinite(x)?x:rect.left+rect.width/2
   const width=rect.width-keyWidth
   if(width<=0)return null
   return {grid,x:clientX,fraction:Math.max(0,Math.min(1,(clientX-rect.left-keyWidth)/width))}
  }
  const apply=(factor:number,around:Anchor)=>{
   if(!frame&&Math.abs(requested-zoomRef.current)>.51)requested=zoomRef.current
   requested=Math.max(min,Math.min(max,requested*factor))
   if(frame)return
   frame=requestAnimationFrame(()=>{
    frame=0;const next=Math.round(requested)
    if(next===zoomRef.current)return
    const rect=around.grid.getBoundingClientRect()
    if(rect.width>keyWidth){
     anchor.current={...around,fraction:Math.max(0,Math.min(1,(around.x-rect.left-keyWidth)/(rect.width-keyWidth)))}
    }
    setZoom(next)
   })
  }
  const wheel=(event:WheelEvent)=>{
   if(!event.ctrlKey||!event.deltaY)return
   const around=locate(event,event.clientX)
   if(!around)return
   if(event.cancelable)event.preventDefault()
   if(gestureScale!==null)return
   const factor=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1
   const delta=Math.max(-120,Math.min(120,event.deltaY*factor))
   apply(Math.exp(-delta*.008),around)
  }
  const start=(event:Event)=>{
   const e=event as SafariGesture
   if(!locate(e,e.clientX))return
   if(e.cancelable)e.preventDefault()
   gestureScale=e.scale&&e.scale>0?e.scale:1
  }
  const change=(event:Event)=>{
   const e=event as SafariGesture
   if(gestureScale===null||typeof e.scale!=='number'||!Number.isFinite(e.scale)||e.scale<=0)return
   const around=locate(e,e.clientX)
   if(!around)return
   if(e.cancelable)e.preventDefault()
   apply(e.scale/gestureScale,around)
   gestureScale=e.scale
  }
  const end=()=>{gestureScale=null}
  surface.addEventListener('wheel',wheel,{passive:false})
  surface.addEventListener('gesturestart',start,{passive:false})
  surface.addEventListener('gesturechange',change,{passive:false})
  surface.addEventListener('gestureend',end)
  window.addEventListener('blur',end)
  return ()=>{
   surface.removeEventListener('wheel',wheel);surface.removeEventListener('gesturestart',start)
   surface.removeEventListener('gesturechange',change);surface.removeEventListener('gestureend',end);window.removeEventListener('blur',end)
   if(frame)cancelAnimationFrame(frame)
   anchor.current=null
  }
 },[scroll,setZoom,min,max,hit,dataGrid,keyWidth,view])
}
