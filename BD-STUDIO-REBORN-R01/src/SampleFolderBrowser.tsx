import {useMemo,useState,type DragEvent} from 'react'
import {AudioWaveform, ChevronDown, ChevronRight, Folder, FolderOpen, Play, Square} from 'lucide-react'
import type {LibrarySample} from './audio/LocalSampleLibrary'
import {sampleFolderTree,type SampleFolder} from './audio/SampleFolderTree'
import './sample-folder-browser.css'

const expandedKey='bd-folder-browser-expanded-v1'
function readExpanded(){
 try{
  const saved=JSON.parse(localStorage.getItem(expandedKey)??'{}') as Record<string,boolean>
  return new Map(Object.entries(saved).filter(([,v])=>typeof v==='boolean'))
 }catch{return new Map<string,boolean>()}
}
export function SampleFolderBrowser({samples,search,onPreview,onDrag,onDragEnd,previewPath}:{samples:readonly LibrarySample[];search:string;onPreview:(sample:LibrarySample)=>void;onDrag:(event:DragEvent<HTMLElement>,sample:LibrarySample)=>void;onDragEnd:()=>void;previewPath:string|null}){
 const [expanded,setExpanded]=useState(readExpanded)
 const query=search.trim()
 const folders=useMemo(()=>sampleFolderTree(samples,query),[samples,query])
 const toggle=(path:string,open:boolean)=>{
  setExpanded(old=>{
   const next=new Map(old);next.set(path,open)
   try{localStorage.setItem(expandedKey,JSON.stringify(Object.fromEntries(next)))}catch{/* expansion still works for this view */}
   return next
  })
 }
 const render=(folder:SampleFolder,depth:number)=>{
  const open=!!query||(expanded.get(folder.path)??depth===0)
  return <li key={folder.path} className="library-folder-node" data-depth={depth}>
   <button type="button" className="browser-item library-tree-folder" aria-expanded={open} aria-disabled={!!query} aria-label={`${folder.label}, ${folder.count} samples`} title={folder.path||'Ungrouped samples'} onClick={()=>{if(!query)toggle(folder.path,!open)}}>
    {open?<ChevronDown size={11}/>:<ChevronRight size={11}/>}
    {open?<FolderOpen size={13}/>:<Folder size={13}/>}
    <span>{folder.label}</span><small aria-hidden="true">{folder.count}</small>
   </button>
   {open&&<ul className="library-folder-tree">{folder.folders.map(f=>render(f,depth+1))}{folder.files.map(({sample,label,category})=><li key={sample.path}>
    <button type="button" className="browser-item asset-item library-draggable library-folder-file" draggable title={sample.path} aria-label={`${previewPath===sample.path?'Stop':'Preview'} ${label} · ${category}`} aria-pressed={previewPath===sample.path} onDragStart={e=>onDrag(e,sample)} onDragEnd={onDragEnd} onClick={()=>onPreview(sample)}>
     <AudioWaveform size={12}/><span><b>{label}</b><small className="library-folder-path">{category}</small></span>{previewPath===sample.path?<Square size={10}/>:<Play size={10}/>}
    </button>
   </li>)}</ul>}
  </li>
 }
 if(!folders.length)return samples.length>0?<p className="empty-note">No matching samples in your folders.</p>:null
 return <ul className="library-folder-tree library-folder-root" aria-label="Imported sample folders">{folders.map(folder=>render(folder,0))}</ul>
}
