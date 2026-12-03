import {Archive,Download,History,Plus,Trash2,X} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import {deleteProjectSnapshot,listProjectSnapshots,PROJECT_VAULT_LIMIT,readProjectSnapshot,readProjectSnapshotData,saveProjectSnapshot,type ProjectVaultMeta} from './audio/ProjectVaultStorage'
import './project-vault.css'

type ProjectVaultProps={
 onClose:()=>void;
 getSnapshot:()=>Promise<unknown>;
 onRestore:(data:unknown)=>boolean|void|Promise<boolean|void>;
};
type Notice={error:boolean;text:string};
const timeFormat=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
const formatSize=(bytes:number)=>bytes>=1024*1024?`${(bytes/(1024*1024)).toFixed(1)} MB`:`${(bytes/1024).toFixed(1)} KB`;
function explain(error:unknown,fallback:string){
 if(error instanceof Error){
  if(error.name==='QuotaExceededError')return 'Browser storage is full. Download your important snapshots before removing any.';
  if(error.name==='SecurityError'||error.name==='NotAllowedError')return 'This browser did not allow local project storage. You can still save a portable copy from the File menu.';
  if(error.message)return error.message;
 }
 return fallback;
}
function downloadSnapshot(blob:Blob,title:string){
 const safe=title.replace(/[\u0000-\u001f<>:"/\\|?*]+/g,'_').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'')||'BD Studio project';
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 try{
  link.href=url;link.download=`${safe}.bdstudio.json`;document.body.append(link);link.click();
 }finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),2000)}
}

export function ProjectVault({onClose,getSnapshot,onRestore}:ProjectVaultProps){
 const dialog=useRef<HTMLDialogElement>(null),alive=useRef(false),working=useRef(false);
 const [entries,setEntries]=useState<ProjectVaultMeta[]>([]);
 const [busy,setBusy]=useState(''),[notice,setNotice]=useState<Notice>();
 const [storageReady,setStorageReady]=useState(false);
 const refresh=async()=>{
  const rows=await listProjectSnapshots();
  if(alive.current){setEntries(rows);setStorageReady(true)}
 };
 useEffect(()=>{
  const panel=dialog.current;if(!panel)return;
  alive.current=true;
  panel.showModal();
  void refresh().catch(error=>{if(alive.current)setNotice({error:true,text:explain(error,'Could not load the project vault.')})});
  return()=>{alive.current=false;if(panel.open)panel.close()}
 },[]);
 const run=async(label:string,handler:()=>Promise<void>)=>{
  if(working.current)return;
  working.current=true;setBusy(label);setNotice(undefined);
  try{await handler()}catch(error){if(alive.current)setNotice({error:true,text:explain(error,`Could not ${label.toLowerCase()}.`)})}
  finally{working.current=false;if(alive.current)setBusy('')}
 };
 const save=()=>void run('Save snapshot',async()=>{
  const metadata=await saveProjectSnapshot(await getSnapshot());
  if(!alive.current)return;
  setEntries(rows=>[metadata,...rows]);
  setNotice({error:false,text:`Snapshot saved: ${metadata.title}.`});
  void refresh().catch(()=>{});
 });
 const restore=(row:ProjectVaultMeta)=>{
  if(!window.confirm(`Restore “${row.title}”? This replaces the project currently open. Save a snapshot or a project copy first if you need to keep those edits.`))return;
  void run('Restore snapshot',async()=>{
   const data=await readProjectSnapshotData(row.id);
   if(await onRestore(data)===false)throw new Error('BD Studio could not open this snapshot.');
   onClose();
  });
 };
 const exportCopy=(row:ProjectVaultMeta)=>void run('Download copy',async()=>{
  const {metadata,project}=await readProjectSnapshot(row.id);
  downloadSnapshot(project,metadata.title);
  if(alive.current)setNotice({error:false,text:'Download requested. Check your browser’s downloads for the portable project copy.'});
 });
 const remove=(row:ProjectVaultMeta)=>{
  if(!window.confirm(`Permanently delete the local snapshot “${row.title}”? This does not change the open project or any downloaded copy.`))return;
  void run('Delete snapshot',async()=>{
   await deleteProjectSnapshot(row.id);
   if(!alive.current)return;
   setEntries(rows=>rows.filter(item=>item.id!==row.id));
   setNotice({error:false,text:`Snapshot deleted: ${row.title}.`});
   void refresh().catch(()=>{});
  });
 };
 return <dialog ref={dialog} className="project-vault-dialog" aria-labelledby="project-vault-heading" onCancel={e=>{e.preventDefault();if(!working.current)onClose()}}>
   <header className="project-vault-header">
     <div><p>BD STUDIO · PROJECT STORAGE</p><h2 id="project-vault-heading"><Archive size={23}/> Project Vault</h2></div>
     <button type="button" className="project-vault-close" aria-label="Close Project Vault" onClick={()=>{if(!working.current)onClose()}} disabled={!!busy}><X size={18}/></button>
   </header>
   <div className="project-vault-body">
     <p className="project-vault-intro">Keep copies of working projects, including their audio and settings. Snapshots stay in this browser profile and site address. Clearing browser data can remove them. Download a portable copy for backup.</p>
     <div className="project-vault-controls">
       <button type="button" className="project-vault-primary" disabled={!!busy||!storageReady||entries.length>=PROJECT_VAULT_LIMIT} onClick={save}><Plus size={15}/> Save snapshot</button>
       <span>{entries.length} / {PROJECT_VAULT_LIMIT} snapshots</span>
     </div>
     {entries.length>=PROJECT_VAULT_LIMIT&&<p className="project-vault-limit">Vault full. Download a backup if needed, then delete a snapshot to make room.</p>}
     {!storageReady&&!notice&&<p className="project-vault-empty" role="status">Loading local snapshots…</p>}
     {storageReady&&!entries.length&&<p className="project-vault-empty">No saved snapshots yet. Save a snapshot of the open project to get started.</p>}
     {!!entries.length&&<ul className="project-vault-list" aria-label="Saved snapshots">
      {entries.map(row=><li key={row.id}><div className="project-vault-label">
       <strong title={row.title}>{row.title}</strong>
       <span><time dateTime={new Date(row.createdAt).toISOString()}>{timeFormat.format(row.createdAt)}</time> · {formatSize(row.size)}</span>
      </div><div className="project-vault-actions">
       <button type="button" disabled={!!busy} onClick={()=>restore(row)} aria-label={`Restore ${row.title}`} title="Restore snapshot"><History size={14}/><span>Restore</span></button>
       <button type="button" disabled={!!busy} onClick={()=>exportCopy(row)} aria-label={`Download ${row.title}`} title="Download portable project"><Download size={14}/><span>Download</span></button>
       <button type="button" disabled={!!busy} className="project-vault-delete" onClick={()=>remove(row)} aria-label={`Delete ${row.title}`} title="Delete local snapshot"><Trash2 size={14}/></button>
      </div></li>)}
     </ul>}
     <p className={`project-vault-status${notice?.error?' is-error':''}`} role={notice?.error?'alert':'status'}>{notice?.text||(busy?`${busy}…`:'')}</p>
   </div>
 </dialog>
}
