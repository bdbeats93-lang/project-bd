import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {RotateCcw,VolumeX,Scissors,ZoomIn,ZoomOut} from 'lucide-react'
import {pointerGesture} from './PointerGesture'
import {constrainVocalRange,type VocalWaveEdit} from './audio/VocalWaveEdits'
import './vocal-take-wave.css'

type Selection={start:number;end:number}
type Props={buffer:AudioBuffer;start:number;frames:number;name:string;edited:boolean;original:boolean;locked:boolean;atEditLimit:boolean;canUndo:boolean;
 position:number;auditionPosition?:()=>number;onSeek:(seconds:number)=>void;seekLocked:boolean;
 onEdit:(kind:VocalWaveEdit['kind'],range:Selection)=>void;onUndo:()=>void}
const print=(value:number)=>value.toFixed(3)+' s'
export function VocalTakeWave({buffer,start,frames,name,edited,original,locked,atEditLimit,canUndo,position,auditionPosition,onSeek,seekLocked,onEdit,onUndo}:Props){
 const [zoom,setZoom]=useState(1),[scroll,setScroll]=useState(0),[selection,setSelection]=useState<Selection|null>(null)
 const cancel=useRef<()=>void>(),keyboardAnchor=useRef(0),keyboardPoint=useRef(0)
 const ruler=useRef<HTMLDivElement>(null),line=useRef<HTMLDivElement>(null),clock=useRef<HTMLOutputElement>(null)
 const scrub=useRef<number>(),currentFrame=useRef(0),follow=useRef(true),selecting=useRef(false),keyExtending=useRef(false)
 useEffect(()=>()=>cancel.current?.(),[])
 useEffect(()=>{setSelection(old=>old?constrainVocalRange(old,frames):old)},[frames])
 const visible=Math.max(1,Math.ceil(frames/zoom)),maxScroll=Math.max(0,frames-visible),left=Math.min(maxScroll,scroll)
 const sampleRate=buffer.sampleRate,minimum=Math.max(1,Math.round(sampleRate*.01))
 const selected=selection?constrainVocalRange(selection,frames):null
 const canEdit=!!selected&&selected.end>selected.start&&!locked&&!atEditLimit
 const bars=useMemo(()=>{
  const cols=192,waves=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i))
  return Array.from({length:cols},(_,i)=>{
   const a=start+left+Math.floor(i*visible/cols),b=Math.min(start+frames,Math.max(a+1,start+left+Math.ceil((i+1)*visible/cols)))
   let peak=0;const stride=Math.max(1,Math.floor((b-a)/80))
   for(const wave of waves)for(let f=a;f<b;f+=stride)peak=Math.max(peak,Math.abs(wave[f]))
   return `M${i+.5} ${20-peak*19}V${20+peak*19}`
  })
 },[buffer,start,frames,left,visible])
 const displayFrame=(frame:number)=>{
  const f=Math.max(0,Math.min(frames,frame)),outside=f<left?'before':f>left+visible?'after':''
  // Pixel inset keeps the end markers visible without moving the audio coordinate.
  const fraction=Math.max(0,Math.min(1,(f-left)/visible)),at=`clamp(2px, ${fraction*100}%, calc(100% - 2px))`
  const seconds=f/sampleRate,label=print(seconds)
  if(line.current){line.current.style.left=at;line.current.dataset.edge=outside}
  if(ruler.current){ruler.current.style.setProperty('--take-cursor',at);ruler.current.dataset.edge=outside
   ruler.current.setAttribute('aria-valuenow',seconds.toFixed(3));ruler.current.setAttribute('aria-valuetext',label)}
  if(clock.current){clock.current.value=label;clock.current.dataset.time=seconds.toFixed(5)}
  currentFrame.current=f
 }
 useEffect(()=>{
  let request=0
  const paint=()=>{
   const at=scrub.current??Math.round((auditionPosition?.()??position)*sampleRate)
   displayFrame(at)
   if(scrub.current===undefined&&!selecting.current&&auditionPosition&&follow.current&&(at<left||at>left+visible))
    setScroll(Math.max(0,Math.min(maxScroll,at-Math.round(visible*.15))))
   if(auditionPosition)request=requestAnimationFrame(paint)
  }
  paint();return()=>cancelAnimationFrame(request)
 },[position,auditionPosition,frames,sampleRate,left,visible,maxScroll])
 const reveal=(at:number)=>{
  if(at<left||at>left+visible)setScroll(Math.max(0,Math.min(maxScroll,at-Math.round(visible/2))))
 }
 const seekFrame=(at:number)=>{
  const next=Math.max(0,Math.min(frames,at))
  follow.current=true;displayFrame(next);reveal(next);onSeek(next/sampleRate)
 }
 const frameAt=(rect:DOMRect,x:number)=>left+Math.round(Math.max(0,Math.min(1,(x-rect.left)/rect.width))*visible)
 const startSeek=(e:ReactPointerEvent<HTMLDivElement>)=>{
  if(e.button!==0||seekLocked)return
  e.preventDefault();e.currentTarget.focus({preventScroll:true});cancel.current?.()
  const rect=e.currentTarget.getBoundingClientRect()
  const show=(x:number)=>{scrub.current=frameAt(rect,x);displayFrame(scrub.current)}
  show(e.clientX)
  cancel.current=pointerGesture(e.nativeEvent,end=>seekFrame(frameAt(rect,end.clientX)),{
   capture:e.currentTarget,threshold:1,onMove:event=>show(event.clientX),onEnd:()=>{
    scrub.current=undefined;cancel.current=undefined
    displayFrame(Math.round((auditionPosition?.()??position)*sampleRate))
   }
  })
 }
 const begin=(e:ReactPointerEvent<HTMLDivElement>)=>{
  if(e.button!==0)return
  const rect=e.currentTarget.getBoundingClientRect()
  const at=currentFrame.current
  const atMarker=at>=left&&at<=left+visible&&Math.abs(e.clientX-(rect.left+(at-left)/visible*rect.width))<7
  if(locked||atEditLimit||atMarker&&!e.shiftKey){startSeek(e);return}
  e.preventDefault();e.currentTarget.focus({preventScroll:true});cancel.current?.()
  const frame=(x:number)=>frameAt(rect,x)
  const anchor=frame(e.clientX);keyboardAnchor.current=anchor;keyboardPoint.current=anchor;selecting.current=true;keyExtending.current=false
  const draw=(clientX:number)=>{keyboardPoint.current=frame(clientX);const next=constrainVocalRange({start:anchor,end:keyboardPoint.current},frames);setSelection(next)}
  cancel.current=pointerGesture(e.nativeEvent,(end,moved)=>{
   if(moved){follow.current=false;draw(end.clientX)}
   else{setSelection(null);if(!seekLocked)seekFrame(frame(end.clientX))}
  },{capture:e.currentTarget,threshold:3,onMove:ev=>draw(ev.clientX),onEnd:()=>{selecting.current=false;cancel.current=undefined}})
 }
 const changeZoom=(next:number)=>{
  const at=currentFrame.current
  const center=selected&&selected.end>selected.start?(selected.start+selected.end)/2:at>=left&&at<=left+visible?at:left+visible/2
  follow.current=!(selected&&selected.end>selected.start)
  const nextVisible=Math.max(1,Math.ceil(frames/next))
  setZoom(next);setScroll(Math.max(0,Math.min(Math.max(0,frames-nextVisible),Math.round(center-nextVisible/2))))
 }
 const percent=(frame:number)=>Math.max(0,Math.min(100,(frame-left)*100/visible))
 const edit=(kind:VocalWaveEdit['kind'])=>{
  if(!canEdit||!selected||kind==='delete'&&frames-(selected.end-selected.start)<minimum)return
  onEdit(kind,selected);setSelection(null)
 }
 return <div className="treatment-take-editor" aria-label="Source take editor">
  <div ref={ruler} className="take-wave-ruler" role="slider" tabIndex={0} aria-label="Vocal playhead" aria-valuemin={0} aria-valuemax={frames/sampleRate} aria-disabled={seekLocked}
   title="Click or drag to seek. Home/End and arrows seek by keyboard." onPointerDown={startSeek} onKeyDown={e=>{
    if(seekLocked||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))return
    e.preventDefault();e.stopPropagation()
    const right=e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='PageUp'
    const step=e.key.startsWith('Page')?Math.max(1,Math.round(visible/5)):Math.max(1,Math.round(sampleRate*(e.shiftKey?.1:.01)))
    seekFrame(e.key==='Home'?0:e.key==='End'?frames:currentFrame.current+(right?step:-step))
   }}>
   <span aria-hidden="true">PLAYHEAD</span><output ref={clock} aria-label="Vocal playhead time">{print(position)}</output>
  </div>
  <div className="treatment-wave treatment-editable-wave" tabIndex={0} role="group" aria-label={'Select range in '+name}
   title="Click to seek · Drag to select · Drag the marker to seek · Shift+drag always selects"
   onPointerDown={begin} onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();setSelection(null);keyExtending.current=false;return}
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();edit('delete');return}
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.shiftKey&&(locked||atEditLimit)||!e.shiftKey&&seekLocked)return
    e.preventDefault();e.stopPropagation()
    const delta=Math.max(1,Math.round(visible/100))*(e.key==='ArrowRight'?1:-1)
    if(e.shiftKey&&!keyExtending.current&&!selected){
     keyboardAnchor.current=currentFrame.current;keyboardPoint.current=currentFrame.current
    }
    keyExtending.current=e.shiftKey
    keyboardPoint.current=Math.max(0,Math.min(frames,(e.shiftKey?keyboardPoint.current:currentFrame.current)+delta))
    if(e.shiftKey)setSelection(constrainVocalRange({start:keyboardAnchor.current,end:keyboardPoint.current},frames))
    else{keyboardAnchor.current=keyboardPoint.current;setSelection(null);seekFrame(keyboardPoint.current)}
    if(keyboardPoint.current<left||keyboardPoint.current>left+visible)setScroll(Math.max(0,Math.min(maxScroll,keyboardPoint.current-Math.round(visible/2))))
   }}>
   <svg viewBox="0 0 192 40" preserveAspectRatio="none" role="img" aria-label={'Waveform of '+name}><path className="playlist-wave-baseline" d="M0 20h192"/>{bars.map((d,i)=><path key={i} d={d}/>)}</svg>
   <span>{original?'SOURCE · ORIGINAL':edited?'SOURCE TAKE · EDITED':'SOURCE TAKE'}</span><small>{(frames/sampleRate).toFixed(2)} s · {buffer.numberOfChannels===1?'MONO':'STEREO'}</small>
   <div ref={line} className="take-wave-playhead" aria-hidden="true"/>
   {selected&&selected.end>selected.start&&percent(selected.end)>percent(selected.start)&&<i className="take-wave-selection" aria-hidden="true" style={{left:percent(selected.start)+'%',width:(percent(selected.end)-percent(selected.start))+'%'}}/>}
  </div>
  <div className="take-wave-time"><span>{print(left/sampleRate)}</span><output aria-live="polite" aria-label="Selected source range">{selected&&selected.end>selected.start?`${print(selected.start/sampleRate)} – ${print(selected.end/sampleRate)}`:'Drag to select a range'}</output><span>{print((left+visible)/sampleRate)}</span></div>
  <div className="take-wave-tools" role="group" aria-label="Waveform editing tools">
   <button type="button" disabled={!canEdit} onClick={()=>edit('silence')} title="Silence selected samples without changing duration"><VolumeX size={12}/> Silence</button>
   <button type="button" disabled={!canEdit||!selected||frames-(selected.end-selected.start)<minimum} onClick={()=>edit('delete')} title="Delete selected samples and close the gap; the clip starts at the same place"><Scissors size={12}/> Delete range</button>
   <button type="button" disabled={!canUndo||locked} onClick={onUndo} aria-label="Undo waveform edit" title="Undo the latest draft edit"><RotateCcw size={12}/> Undo</button>
   <button type="button" disabled={zoom===1} onClick={()=>changeZoom(Math.max(1,zoom/2))} aria-label="Zoom out waveform"><ZoomOut size={14}/></button>
   <button type="button" disabled={zoom===128||visible<=minimum} onClick={()=>changeZoom(Math.min(128,zoom*2))} aria-label="Zoom in waveform"><ZoomIn size={14}/></button>
   <output aria-label="Waveform zoom">{zoom}×</output>
  </div>
  {zoom>1&&<label className="take-wave-scroll">Scroll waveform <input type="range" min={0} max={maxScroll} step={1} value={left} aria-label="Waveform scroll" onChange={e=>{follow.current=false;setScroll(+e.currentTarget.value)}}/></label>}
  <small>{atEditLimit?'Waveform edit limit reached. Undo a draft edit to continue.':'Silence keeps time. Delete closes the gap inside this take. Other clips stay in place.'}</small>
 </div>
}
