import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react'
import './clip-gain-line.css'

export const CLIP_GAIN_MIN_DB=-60;
export const CLIP_GAIN_MAX_DB=6;
export const dbToClipGain=(db:number)=>db<=CLIP_GAIN_MIN_DB?0:10**(Math.min(CLIP_GAIN_MAX_DB,db)/20);
export const clipGainToDb=(gain:number)=>gain>0&&Number.isFinite(gain)?Math.max(CLIP_GAIN_MIN_DB,Math.min(CLIP_GAIN_MAX_DB,20*Math.log10(gain))):CLIP_GAIN_MIN_DB;
const clampDb=(db:number)=>Math.max(CLIP_GAIN_MIN_DB,Math.min(CLIP_GAIN_MAX_DB,db));
const gainLabel=(db:number)=>db<=CLIP_GAIN_MIN_DB?'−∞ dB':`${db>0?'+':''}${db.toFixed(1)} dB`;

export function ClipGainLine({name,gain,style,onChange,onSecondaryPointerDown,onPreview,onOpen}:{name:string;gain:number;style:CSSProperties;onChange:(gain:number)=>void;onSecondaryPointerDown:(e:ReactPointerEvent<HTMLButtonElement>)=>void;onPreview?:(gain?:number)=>void;onOpen?:()=>void}){
 const [pending,setPending]=useState<number|null>(null);
 const dragging=useRef<{id:number;y:number;db:number;current:number}|null>(null);
 const db=pending??clipGainToDb(gain);
 const ratio=(db-CLIP_GAIN_MIN_DB)/(CLIP_GAIN_MAX_DB-CLIP_GAIN_MIN_DB);
 const cancel=()=>{
   if(!dragging.current)return;
   dragging.current=null;setPending(null);onPreview?.();
 };
 useEffect(()=>{
   const onBlur=()=>{if(dragging.current){dragging.current=null;setPending(null);onPreview?.()}};
   window.addEventListener('blur',onBlur);
   return()=>window.removeEventListener('blur',onBlur)
 },[gain,onPreview]);
 const commit=(next:number)=>onChange(dbToClipGain(clampDb(next)));
 return <div className="playlist-gain-layer" style={{...style,'--gain-line-y':`${19-ratio*3}px`} as CSSProperties}>
    <button type="button" className="playlist-gain-line" role="slider" aria-label={`Clip gain: ${name}`}
      aria-orientation="vertical" aria-valuemin={CLIP_GAIN_MIN_DB} aria-valuemax={CLIP_GAIN_MAX_DB} aria-valuenow={+db.toFixed(1)} aria-valuetext={gainLabel(db)}
      data-dragging={pending!==null} title={`Gain ${gainLabel(db)} · Drag vertically · Double-click ${onOpen?'for audio settings':'to reset'}`}
      onContextMenu={e=>e.preventDefault()}
      onPointerDown={e=>{
        if(e.button===2||(e.button===0&&(e.altKey||(e.ctrlKey&&!e.metaKey&&!e.shiftKey)))){onSecondaryPointerDown(e);return}if(e.button!==0)return;
        e.preventDefault();e.stopPropagation();e.currentTarget.focus();
        dragging.current={id:e.pointerId,y:e.clientY,db,current:db};e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const state=dragging.current;if(state?.id!==e.pointerId)return;
        if(onOpen&&state.current===state.db&&Math.abs(state.y-e.clientY)<2)return
        const next=clampDb(state.db+(state.y-e.clientY)*(e.shiftKey?.08:.35));
        state.current=next;setPending(next);onPreview?.(dbToClipGain(next));
      }}
      onPointerUp={e=>{
        const state=dragging.current;if(state?.id!==e.pointerId)return;
        dragging.current=null;setPending(null);
        if(state.current!==state.db)commit(state.current);else onPreview?.()
      }}
      onPointerCancel={cancel} onLostPointerCapture={cancel}
      onDoubleClick={e=>{e.preventDefault();e.stopPropagation();if(e.ctrlKey)return;if(onOpen)onOpen();else commit(0)}}
      onKeyDown={e=>{
        if(e.key==='Enter'&&onOpen){e.preventDefault();e.stopPropagation();onOpen();return}
        const step=e.shiftKey?.1:1;
        const next=({ArrowUp:db+step,ArrowRight:db+step,ArrowDown:db-step,ArrowLeft:db-step,PageUp:db+6,PageDown:db-6,Home:CLIP_GAIN_MIN_DB,End:CLIP_GAIN_MAX_DB,'0':0} as Record<string,number>)[e.key];
        if(e.key==='Escape'){cancel();return}
        if(next===undefined||e.ctrlKey||e.metaKey||e.altKey)return;
        e.preventDefault();e.stopPropagation();commit(next);
      }}>
      <span className="playlist-gain-readout" aria-hidden="true">{gainLabel(db)}</span>
    </button>
 </div>
}
