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
