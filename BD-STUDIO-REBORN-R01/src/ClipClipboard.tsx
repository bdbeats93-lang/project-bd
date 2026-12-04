import {MousePointer2,ListChecks,Copy,ClipboardPaste,Trash2} from 'lucide-react'
import type {KeyboardEvent} from 'react'
export function clipEditorShortcut(e:KeyboardEvent<HTMLElement>,actions:{all:()=>void;copy:()=>void;paste:()=>void;remove:()=>void;clear:()=>void}){
 const target=e.target as HTMLElement
 if(target.closest('input,textarea,select,[contenteditable],dialog'))return
 // Only the floating window owning this editor can handle its shortcuts.
 const floating=target.closest('.floating-window')
 if(floating&&floating!==e.currentTarget.closest('.floating-window'))return
 let action:(()=>void)|undefined
 if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey){
  const key=e.key.toLowerCase();action=key==='a'?actions.all:key==='c'?actions.copy:key==='v'?actions.paste:undefined
 }else if(!e.metaKey&&!e.ctrlKey&&!e.altKey)action=e.key==='Delete'||e.key==='Backspace'?actions.remove:e.key==='Escape'?actions.clear:undefined
 if(action){e.preventDefault();e.stopPropagation();if(!e.repeat)action()}
}
export const toggleSelectedClip=(current:string[],id:string,multi:boolean)=>!multi?[id]:current.includes(id)?current.filter(x=>x!==id):[...current,id]
export function ClipClipboardToolbar({area,selecting,onSelectMode,hasClips,count,canPaste,pasteAnchor,all,copy,paste,remove,eraser}:{area:string;selecting:boolean;onSelectMode:()=>void;hasClips:boolean;count:number;canPaste:boolean;pasteAnchor?:string;all:()=>void;copy:()=>void;paste:()=>void;remove:()=>void;eraser?:{active:boolean;toggle:()=>void}}){
 return <div className="clip-clipboard-tools" role="group" aria-label={area+' clip editing'}>
  <button type="button" aria-pressed={selecting} onClick={onSelectMode} aria-label={area+' Select tool'} title="Select clips without moving or drawing · Shift-click to toggle"><MousePointer2 size={13}/> Select</button>
  <button type="button" disabled={!hasClips} onClick={all} aria-label={area+' Select all clips'} title="Select all clips · ⌘/Ctrl+A"><ListChecks size={13}/></button>
  <button type="button" disabled={!count} onClick={copy} aria-label={area+' Copy clips'} title="Copy selected clips · ⌘/Ctrl+C"><Copy size={13}/> Copy</button>
  <button type="button" disabled={!canPaste} onClick={paste} aria-label={area+' Paste clips'} title={`Paste ${pasteAnchor??'at the cursor'} · ⌘/Ctrl+V`}><ClipboardPaste size={13}/> Paste</button>
  <button type="button" disabled={eraser?false:!count} aria-pressed={eraser?.active}
   onClick={eraser?.toggle??remove} aria-label={area+' Delete clips'} title={eraser?'Toggle eraser · Click a clip to erase it · Ctrl+click erases without switching tools · Delete/Backspace removes selection':'Delete selected clips · Delete/Backspace'}><Trash2 size={13}/> Delete</button>
  {canPaste&&pasteAnchor&&<small aria-live="polite">Paste → {pasteAnchor}</small>}
  {count>0&&<small>{count} selected</small>}
 </div>
}
