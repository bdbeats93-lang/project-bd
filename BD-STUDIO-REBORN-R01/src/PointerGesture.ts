// Coalesce visual feedback to one update per frame. Always commit from pointerup,
// not the last painted frame, so quick drags don't lose their final movement.
export function pointerGesture(start: PointerEvent, finish: (end: PointerEvent, moved: boolean)=>void, options:{
 buttonMask?:number;threshold?:number;capture?:HTMLElement;onMove?:(event:PointerEvent)=>void;onEnd?:()=>void
}={}): ()=>void {
 const id=start.pointerId,x=start.clientX,y=start.clientY,mask=options.buttonMask??1,threshold=options.threshold??5;
 const target=options.capture;
 let live=true,moved=false,frame=0,pending:PointerEvent|undefined;
 const cancel=()=>{
  if(!live)return;live=false;
  window.removeEventListener('pointerup',up,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointercancel',lost,true);
  window.removeEventListener('blur',cancel);window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',cancel);
  target?.removeEventListener('lostpointercapture',lost);
  if(target?.hasPointerCapture(id))target.releasePointerCapture(id);
  if(frame)cancelAnimationFrame(frame);
  options.onEnd?.();
 };
 const far=(e:PointerEvent)=>Math.hypot(e.clientX-x,e.clientY-y)>=threshold;
 const up=(e:PointerEvent)=>{if(e.pointerId===id){cancel();finish(e,moved||far(e))}};
 const move=(e:PointerEvent)=>{
  if(e.pointerId!==id)return;
  if(!(e.buttons&mask)){cancel();return}
  moved=moved||far(e);
  if(!moved||!options.onMove)return;
  pending=e;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(live&&pending)options.onMove?.(pending)});
 };
 const lost=(e:PointerEvent)=>{if(e.pointerId===id)cancel()};
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape')cancel()};
 window.addEventListener('pointerup',up,true);window.addEventListener('pointermove',move,true);window.addEventListener('pointercancel',lost,true);
 window.addEventListener('blur',cancel);window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',cancel);
 if(target){
  target.addEventListener('lostpointercapture',lost);
  // Safari and trackpads can decline capture; the window listeners still work.
  try{target.setPointerCapture(id)}catch{/* pointer is no longer active */}
 }
 return cancel;
}
