// A gesture exists only while the originating button of the pointer is pressed.
export function pointerGesture(start: PointerEvent, finish: (end: PointerEvent, moved: boolean)=>void, options:{buttonMask?:number;onMove?:(event:PointerEvent)=>void;onEnd?:()=>void}={}): ()=>void {
 const id=start.pointerId, x=start.clientX, y=start.clientY;
 let live=true;
 const cancel=()=>{if(!live)return;live=false;window.removeEventListener('pointerup',up,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointercancel',lost,true);window.removeEventListener('blur',cancel);window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',cancel);options.onEnd?.();};
 const up=(e:PointerEvent)=>{if(e.pointerId!==id)return;cancel();finish(e,Math.hypot(e.clientX-x,e.clientY-y)>5)};
 const move=(e:PointerEvent)=>{if(e.pointerId!==id)return;if((e.buttons&(options.buttonMask??1))===0)cancel();else if(Math.hypot(e.clientX-x,e.clientY-y)>5)options.onMove?.(e)};
 const lost=(e:PointerEvent)=>{if(e.pointerId===id)cancel()};
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape')cancel()};
 window.addEventListener('pointerup',up,true);window.addEventListener('pointermove',move,true);window.addEventListener('pointercancel',lost,true);window.addEventListener('blur',cancel);window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',cancel);return cancel;
}
