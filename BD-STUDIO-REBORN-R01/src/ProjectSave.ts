import {download} from './audio/ProjectIO'

type WritableProject = Pick<FileSystemWritableFileStream,'write'|'close'|'abort'>
type ProjectDirectoryPicker = (options:{id:string;suggestedName:string;types:{description:string;accept:Record<string,string[]>}[]})=>Promise<{createWritable:()=>Promise<WritableProject>}>
type ProjectDesktop = {save:(name:string,project:string)=>Promise<boolean>}
export const PROJECT_FILE_EXTENSION='.bdstudio'
export const PROJECT_FILE_MIME='application/vnd.bdstudio.project+json'
export const PROJECT_FILE_ACCEPT='.bdstudio,.json,application/json,application/vnd.bdstudio.project+json'
export function projectFilename(name:string){
 const clean=name.trim().replace(/[\x00-\x1f<>:"/\\|?*]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,120)
 return (clean||'Untitled Project')+PROJECT_FILE_EXTENSION
}
export async function saveProjectFile(name:string,serialize:()=>Promise<unknown>):Promise<'saved'|'downloaded'|'cancelled'>{
 const file=projectFilename(name)
 const w=window as Window&{showSaveFilePicker?:ProjectDirectoryPicker;bdProjectFiles?:ProjectDesktop}
 if(w.bdProjectFiles){
  return await w.bdProjectFiles.save(file,JSON.stringify(await serialize()))?'saved':'cancelled'
 }
 if(w.showSaveFilePicker){
  let handle
  try{
   // Open inside the original click/keyboard activation, before encoding audio.
   handle=await w.showSaveFilePicker({id:'bd-studio-project',suggestedName:file,types:[{description:'BD STUDIO project',accept:{[PROJECT_FILE_MIME]:[PROJECT_FILE_EXTENSION]}}]})
  }catch(error){
   if(error instanceof DOMException&&error.name==='AbortError')return 'cancelled'
   if(!(error instanceof DOMException&&['SecurityError','NotSupportedError'].includes(error.name)))throw error
  }
  if(handle){
   const data=JSON.stringify(await serialize()),out=await handle.createWritable()
   try{await out.write(data);await out.close()}catch(error){try{await out.abort()}catch{/* Already closed. */}throw error}
   return 'saved'
  }
 }
 download(new Blob([JSON.stringify(await serialize())],{type:PROJECT_FILE_MIME}),file)
 return 'downloaded'
}
