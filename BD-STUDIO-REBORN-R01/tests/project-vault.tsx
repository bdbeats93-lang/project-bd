import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ProjectVault} from '../src/ProjectVault'
import {autosave,recover} from '../src/audio/ProjectIO'
import {PROJECT_VAULT_LIMIT,deleteProjectSnapshot,listProjectSnapshots,readProjectSnapshot,readProjectSnapshotData,saveProjectSnapshot} from '../src/audio/ProjectVaultStorage'

const fixture=(title:string)=>({format:'bd-studio-project',version:11,name:title,notes:[{pitch:64,step:0,length:4,velocity:85}],lanes:[],clips:[],channels:[],samplePayload:'RIFF-fixture'})
function assert(condition:unknown,reason:string){if(!condition)throw new Error(reason)}
async function testStorage(){
 await autosave(fixture('Separate autosave'));
 const jobs=await Promise.allSettled(Array.from({length:PROJECT_VAULT_LIMIT+3},(_,i)=>saveProjectSnapshot(fixture('Session '+(i+1)))));
 const saved=jobs.filter(item=>item.status==='fulfilled'),rejected=jobs.filter(item=>item.status==='rejected');
 assert(saved.length===PROJECT_VAULT_LIMIT&&rejected.length===3&&rejected.every(r=>r.reason?.name==='ProjectVaultLimitError'),'Concurrent saves must enforce the cap without eviction');
 const rows=await listProjectSnapshots();
 assert(rows.length===PROJECT_VAULT_LIMIT&&rows.every(r=>typeof r.title==='string'&&typeof r.createdAt==='number'&&typeof r.size==='number'&&!('project' in r)),'List must return only the snapshot metadata');
 const row=rows[0],entry=await readProjectSnapshot(row.id),data=await readProjectSnapshotData(row.id) as ReturnType<typeof fixture>;
 assert(entry.project.size===row.size&&data.name===row.title&&data.samplePayload==='RIFF-fixture','Snapshot Blob and parsed project must round-trip losslessly');
 assert((await recover() as ReturnType<typeof fixture>).name==='Separate autosave','Vault must not overwrite autosave');
 await deleteProjectSnapshot(row.id);
 assert((await listProjectSnapshots()).length===PROJECT_VAULT_LIMIT-1,'Deletion must update vault list');
 let missing=false;try{await readProjectSnapshot(row.id)}catch{missing=true}assert(missing,'Deletion must remove snapshot payload');
 await saveProjectSnapshot(fixture('Replacement'));
 assert((await listProjectSnapshots()).length===PROJECT_VAULT_LIMIT,'Explicit deletion must open a new slot');
 const output=document.createElement('pre');output.id='result';output.textContent='PASS concurrent cap, metadata listing, autosave isolation, lossless snapshots, deletion, replacement';document.body.append(output);
}
function Harness(){
 const [project,setProject]=useState(fixture('Vault fixture'));
 const [open,setOpen]=useState(false);
 const [fail,setFail]=useState(false);
 return <><label>Project name <input value={project.name} onChange={e=>setProject(fixture(e.target.value))}/></label>
  <label><input type="checkbox" checked={fail} onChange={e=>setFail(e.target.checked)}/> Simulate app restore failure</label>
  <button type="button" onClick={()=>setOpen(true)}>Open Project Vault</button>
  {open&&<ProjectVault getSnapshot={async()=>project} onClose={()=>setOpen(false)} onRestore={data=>{if(fail)return false;setProject(data as typeof project);return true}}/>}
 </>;
}
if(new URLSearchParams(location.search).has('storage')){
 void testStorage().catch(error=>{const output=document.createElement('pre');output.id='result';output.textContent='FAIL '+error.message;document.body.append(output)});
}else createRoot(document.getElementById('root')!).render(<Harness/>)
