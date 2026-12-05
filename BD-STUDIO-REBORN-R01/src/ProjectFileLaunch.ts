import {useEffect,useRef} from 'react'
import {PROJECT_FILE_EXTENSION,PROJECT_FILE_MIME} from './ProjectSave'

type LaunchQueue={setConsumer:(handler:(p:{files?:FileSystemFileHandle[]})=>void)=>void}
type DesktopOpen={
 onOpen?:(listener:()=>void)=>()=>void
 takeOpen?:()=>Promise<{name:string;content:string}|null>
}

export function useProjectFileLaunch(open:(file:File)=>Promise<boolean>, confirmReplace:()=>boolean, report:(text:string)=>void){
 const current=useRef({open,confirmReplace,report});current.current={open,confirmReplace,report}
 useEffect(()=>{
  const host=window as Window&{launchQueue?:LaunchQueue;bdProjectFiles?:DesktopOpen}
  let alive=true,processing=false,draining=false
  const files:(()=>Promise<File>)[]=[]
  const notify=()=>{if(alive)current.current.report('The project file could not be opened. Try File → Open project.')}
  const process=()=>{
   if(processing||!files.length)return
   processing=true
   void (async()=>{
    try{
     while(alive&&files.length){
      try{
       const file=await files.shift()!()
       if(!alive)return
       const actions=current.current
       if(file.size>512*1024*1024){actions.report('Project file is too large to open.');continue}
       if(actions.confirmReplace())await actions.open(file)
      }catch{notify()}
     }
    }finally{processing=false}
   })()
  }
  const drainDesktop=()=>{
   const take=host.bdProjectFiles?.takeOpen
   if(!take||!alive||draining)return
   draining=true
   void (async()=>{
    try{
     while(alive){
      const item=await take()
      if(!item||!alive)break
      files.push(async()=>new File([item.content],item.name,{type:PROJECT_FILE_MIME}))
      process()
     }
    }catch{notify()}finally{draining=false}
   })()
  }
  // Register after the StrictMode probe so a pending OS launch cannot be
  // consumed by a transient mount.
  let detach:undefined|(()=>void)
  queueMicrotask(()=>{
   if(!alive)return
   host.launchQueue?.setConsumer(({files:incoming})=>{
    if(!alive)return
    for(const handle of incoming?.slice(0,8)??[]){
     if(handle.name.toLowerCase().endsWith(PROJECT_FILE_EXTENSION))files.push(()=>handle.getFile())
    }
    process()
   })
   detach=host.bdProjectFiles?.onOpen?.(drainDesktop)
   drainDesktop()
  })
  return()=>{alive=false;files.length=0;detach?.()}
 },[])
}
