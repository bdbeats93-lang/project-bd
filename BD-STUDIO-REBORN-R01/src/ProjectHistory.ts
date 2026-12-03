import {useEffect,useLayoutEffect,useRef,useState} from 'react'
const MaxHistory=48
export function useProjectHistory<T extends object>(value:T,resetKey:number,restore:(value:T)=>void){
 const back=useRef<T[]>([]),forward=useRef<T[]>([])
 const current=useRef(value),key=useRef(resetKey),ignore=useRef(false),group=useRef(0),saved=useRef(0)
 const sequence=useRef(0),[marks,setMarks]=useState({canUndo:false,canRedo:false})
 const refresh=()=>{
  const canUndo=back.current.length>0,canRedo=forward.current.length>0
  setMarks(prev=>prev.canUndo===canUndo&&prev.canRedo===canRedo?prev:{canUndo,canRedo})
 }
 useEffect(()=>{
  const begin=()=>{group.current=++sequence.current},end=()=>{group.current=0}
  window.addEventListener('bd-rotary-start',begin);window.addEventListener('bd-rotary-end',end)
  return()=>{window.removeEventListener('bd-rotary-start',begin);window.removeEventListener('bd-rotary-end',end)}
 },[])
 useLayoutEffect(()=>{
  if(key.current!==resetKey){key.current=resetKey;current.current=value;back.current=[];forward.current=[];ignore.current=false;refresh();return}
  if(Object.keys(value).every(k=>Object.is(value[k as keyof T],current.current[k as keyof T])))return
  const previous=current.current;current.current=value
  if(ignore.current){ignore.current=false;refresh();return}
  if(!group.current||group.current!==saved.current){back.current=[...back.current.slice(1-MaxHistory),previous];saved.current=group.current}
  forward.current=[];refresh()
 })
 const undo=()=>{const next=back.current.pop();if(!next)return;forward.current.push(current.current);ignore.current=true;restore(next);refresh()}
 const redo=()=>{const next=forward.current.pop();if(!next)return;back.current.push(current.current);ignore.current=true;restore(next);refresh()}
 return {...marks,undo,redo}
}
