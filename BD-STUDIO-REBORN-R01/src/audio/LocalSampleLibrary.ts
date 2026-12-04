export type FolderSample={path:string;file:File}
const dbName='bd-studio-sample-library'
function db(){return new Promise<IDBDatabase>((resolve,reject)=>{
 const request=indexedDB.open(dbName,1)
 request.onupgradeneeded=()=>request.result.createObjectStore('samples',{keyPath:'path'})
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
})}
export async function readSampleLibrary(){
 const connection=await db()
 try{return await new Promise<FolderSample[]>((resolve,reject)=>{
  const request=connection.transaction('samples').objectStore('samples').getAll()
  request.onsuccess=()=>resolve(request.result as FolderSample[]);request.onerror=()=>reject(request.error)
 })}finally{connection.close()}
}
export async function writeSampleLibrary(files:FolderSample[]){
 const connection=await db()
 try{await new Promise<void>((resolve,reject)=>{
  const transaction=connection.transaction('samples','readwrite'),store=transaction.objectStore('samples')
  for(const sample of files)store.put(sample)
  transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error)
 })}finally{connection.close()}
}
export const isAudioLibraryFile=(f:File)=>f.type.startsWith('audio/')||/\.(wav|mp3|m4a|aac|ogg|flac|aiff?|opus|wave)$/i.test(f.name)

export type LinkedSample={path:string;name:string;readFile:()=>Promise<File>}
export type LibrarySample=FolderSample|LinkedSample
export const sampleName=(sample:LibrarySample)=>'file'in sample?sample.file.name:sample.name
export const readLibrarySample=(sample:LibrarySample)=>'file'in sample?Promise.resolve(sample.file):sample.readFile()

type ReadPermission='granted'|'prompt'|'denied'
type ReadDirectory=FileSystemDirectoryHandle&{
 values():AsyncIterable<FileSystemHandle>
 queryPermission?:(descriptor:{mode:'read'})=>Promise<ReadPermission>
 requestPermission?:(descriptor:{mode:'read'})=>Promise<ReadPermission>
}
type DirectoryWindow=Window&{showDirectoryPicker?:(options:{id:string;mode:'read';startIn:'downloads'})=>Promise<ReadDirectory>}
const audioName=/\.(wav|mp3|m4a|aac|ogg|flac|aiff?|opus|wave)$/i
export const canLinkDirectory=()=>typeof (window as DirectoryWindow).showDirectoryPicker==='function'
export const chooseReadDirectory=()=>{
 const api=(window as DirectoryWindow).showDirectoryPicker
 if(!api)throw Error('Folder linking is not available in this browser.')
 return api.call(window,{id:'bd-studio-sample-folder',mode:'read',startIn:'downloads'})
}
export async function allowedReadDirectory(handle:ReadDirectory,ask=false){
 if(!handle.queryPermission)return true
 if(await handle.queryPermission({mode:'read'})==='granted')return true
 return !!(ask&&handle.requestPermission&&await handle.requestPermission({mode:'read'})==='granted')
}
export async function indexLinkedDirectory(dir:ReadDirectory):Promise<LinkedSample[]>{
 const found:LinkedSample[]=[],stack:Array<{dir:ReadDirectory;path:string}>=[{dir,path:dir.name}]
 while(stack.length){
  const next=stack.pop()!
  for await(const entry of next.dir.values()){
   if(entry.name.startsWith('.'))continue
   const path=next.path+'/'+entry.name
   if(entry.kind==='directory')stack.push({dir:entry as ReadDirectory,path})
   else if(audioName.test(entry.name))found.push({path,name:entry.name,readFile:()=> (entry as FileSystemFileHandle).getFile()})
  }
 }
 return found
}
function linksDb(){return new Promise<IDBDatabase>((resolve,reject)=>{
 const request=indexedDB.open('bd-studio-sample-folder-link',1)
 request.onupgradeneeded=()=>request.result.createObjectStore('directories')
 request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
})}
export async function loadLinkedDirectory():Promise<ReadDirectory|undefined>{
 const db=await linksDb()
 try{return await new Promise((resolve,reject)=>{
  const request=db.transaction('directories').objectStore('directories').get('library')
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
 })}finally{db.close()}
}
export async function saveLinkedDirectory(handle:ReadDirectory){
 const db=await linksDb()
 try{await new Promise<void>((resolve,reject)=>{
  const transaction=db.transaction('directories','readwrite')
  transaction.objectStore('directories').put(handle,'library')
  transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error)
 })}finally{db.close()}
}
