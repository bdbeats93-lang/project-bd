import {useEffect,useRef,useState} from 'react'
import {allowedReadDirectory,canLinkDirectory,chooseReadDirectory,indexLinkedDirectory,loadLinkedDirectory,saveLinkedDirectory,type LinkedSample} from './audio/LocalSampleLibrary'
type Directory=Awaited<ReturnType<typeof chooseReadDirectory>>
export function useLinkedSampleFolder(notify:(text:string)=>void){
 const [saved,setSaved]=useState<Directory>(),[samples,setSamples]=useState<LinkedSample[]>([])
 const [busy,setBusy]=useState(false),[needsPermission,setNeedsPermission]=useState(false)
 const active=useRef(false),generation=useRef(0)
 useEffect(()=>{
  let mounted=true
  if(!canLinkDirectory())return
  const checkpoint=generation.current
  void (async()=>{
   try{
    const handle=await loadLinkedDirectory()
    if(!handle||!mounted||checkpoint!==generation.current)return
    setSaved(handle)
    if(!await allowedReadDirectory(handle)){
     if(mounted&&checkpoint===generation.current)setNeedsPermission(true);return
    }
    const items=await indexLinkedDirectory(handle)
    if(mounted&&checkpoint===generation.current)setSamples(items)
   }catch{if(mounted&&checkpoint===generation.current)setNeedsPermission(true)}
  })()
  return()=>{mounted=false}
 },[])
 const run=async(reconnect=false)=>{
  if(active.current)return
  active.current=true
  setBusy(true);generation.current++
  try{
   const handle=(reconnect&&saved)?saved:await chooseReadDirectory()
   if(reconnect&&!await allowedReadDirectory(handle,true)){setNeedsPermission(true);notify('Read access was not granted.');return}
   const items=await indexLinkedDirectory(handle)
   if(!items.length){notify('No supported audio files found. Your current linked folder is unchanged.');return}
   setSaved(handle);setSamples(items);setNeedsPermission(false)
   notify(`${items.length} audio files linked. Originals remain in your folder.`)
   try{await saveLinkedDirectory(handle)}catch{notify('Folder linked for this session only. Your browser could not save the connection.')}
  }catch(error){
   if(!(error instanceof DOMException&&error.name==='AbortError'))notify('Could not read the selected folder. Check access or use Import sample folder.')
  }finally{active.current=false;setBusy(false)}
 }
 return {samples,busy,needsPermission,folderName:saved?.name,supported:canLinkDirectory(),choose:()=>void run(),reconnect:()=>void run(true)}
}
