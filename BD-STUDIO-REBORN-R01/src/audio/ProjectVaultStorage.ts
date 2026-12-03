/** User-triggered checkpoints, isolated from ProjectIO's single autosave. */
export const PROJECT_VAULT_LIMIT=5;
const DB_NAME='bd-studio-project-vault';
const INDEX='snapshots';
const PAYLOAD='payloads';

export type ProjectVaultMeta={id:string;title:string;createdAt:number;size:number};
export type ProjectVaultEntry={metadata:ProjectVaultMeta;project:Blob};
export class ProjectVaultLimitError extends Error {
 constructor(){super(`There are already ${PROJECT_VAULT_LIMIT} saved snapshots. Delete one or download a copy before making room.`);this.name='ProjectVaultLimitError'}
}

function openVault(){
 return new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,1);
  request.onupgradeneeded=()=>{
   request.result.createObjectStore(INDEX,{keyPath:'id'});
   request.result.createObjectStore(PAYLOAD)
  };
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db)};
  request.onerror=()=>reject(request.error??new Error('Could not open project storage.'));
 });
}
async function withVault<T>(operation:(db:IDBDatabase)=>Promise<T>){
 const db=await openVault();
 try{return await operation(db)}finally{db.close()}
}
function result<T>(request:IDBRequest<T>){
 return new Promise<T>((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error??new Error('Could not read project storage.'));
 });
}
function completion(tx:IDBTransaction){
 return new Promise<void>((resolve,reject)=>{
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error??new Error('Project storage write did not finish.'));
 });
}
function isProject(value:unknown):value is {format:'bd-studio-project';name?:string} {
 return !!value&&typeof value==='object'&&'format' in value&&value.format==='bd-studio-project';
}
export const listProjectSnapshots=()=>withVault(async db=>{
 const rows=await result<ProjectVaultMeta[]>(db.transaction(INDEX).objectStore(INDEX).getAll());
 return rows.sort((a,b)=>b.createdAt-a.createdAt||a.title.localeCompare(b.title));
});
export async function saveProjectSnapshot(data:unknown){
 if(!isProject(data))throw new Error('The active project could not be captured.');
 const title=(typeof data.name==='string'?data.name.trim():'').slice(0,120)||'Untitled project';
 const project=new Blob([JSON.stringify(data)],{type:'application/json'});
 const metadata:ProjectVaultMeta={id:crypto.randomUUID(),title,createdAt:Date.now(),size:project.size};
 return withVault(async db=>{
  const tx=db.transaction([INDEX,PAYLOAD],'readwrite'),index=tx.objectStore(INDEX);
  const completed=completion(tx);
  let atLimit=false;
  // Checking the cap and inserting share one transaction, even across simultaneous tabs.
  const count=index.count();
  count.onsuccess=()=>{
   if(count.result>=PROJECT_VAULT_LIMIT){atLimit=true;tx.abort();return}
   index.add(metadata);
   tx.objectStore(PAYLOAD).add(project,metadata.id);
  };
  try{await completed}catch(error){if(atLimit)throw new ProjectVaultLimitError();throw error}
  return metadata;
 });
}
export const readProjectSnapshot=(id:string)=>withVault(async db=>{
 const tx=db.transaction([INDEX,PAYLOAD]);
 const [metadata,project]=await Promise.all([
  result<ProjectVaultMeta|undefined>(tx.objectStore(INDEX).get(id)),
  result<Blob|undefined>(tx.objectStore(PAYLOAD).get(id))
 ]);
 if(!metadata||!(project instanceof Blob))throw new Error('This snapshot no longer exists on this browser.');
 return {metadata,project};
});
export async function readProjectSnapshotData(id:string){
 const {project}=await readProjectSnapshot(id);
 const data:unknown=JSON.parse(await project.text());
 if(!isProject(data))throw new Error('This snapshot is not a valid BD Studio project.');
 return data;
}
export const deleteProjectSnapshot=(id:string)=>withVault(async db=>{
 const tx=db.transaction([INDEX,PAYLOAD],'readwrite'),done=completion(tx);
 tx.objectStore(INDEX).delete(id);
 tx.objectStore(PAYLOAD).delete(id);
 await done;
});
