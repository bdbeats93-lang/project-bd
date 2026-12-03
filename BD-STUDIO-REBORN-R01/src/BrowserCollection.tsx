import {useEffect,useRef,useState,type DragEvent} from 'react'
import {Boxes, Folder, Play, Square} from 'lucide-react'
import {fxNames,type FXKind} from './audio/Mixer'
import {soundBank,soundBankWav} from './audio/SoundBank'
import './browser-collection.css'

export type ExternalLibrarySound={id:string;name:string;group:string;description?:string;bpm?:number;key?:string;bars?:number;loadFile:()=>Promise<File>}
type CollectionSound=Omit<ExternalLibrarySound,'loadFile'>&{loadFile?:()=>Promise<File>}
const factory:CollectionSound[]=soundBank.map(sound=>{
 if('hit'in sound)return {...sound,group:'Signature Drums'}
 return {...sound,group:'lead'in sound?sound.genre:sound.genre+' Melodies'}
})
export function BrowserCollection({search,targets,onInsert,onDrag,onDragEnd,notify,externalSounds=[]}:{search:string;targets:{id:string;name:string}[];onInsert:(kind:FXKind,target:string)=>void;onDrag:(event:DragEvent<HTMLElement>,source:{name:string;bankId:string})=>void;onDragEnd:()=>void;notify:(msg:string)=>void;externalSounds?:readonly ExternalLibrarySound[]}){
 const [group,setGroup]=useState('Studio Vault · Melodies'),[target,setTarget]=useState('master'),[active,setActive]=useState(''),[plugins,setPlugins]=useState(false),[archive,setArchive]=useState(false)
 const preview=useRef<HTMLAudioElement|null>(null),previewUrl=useRef(''),sequence=useRef(0)
 const stop=()=>{sequence.current++;preview.current?.pause();preview.current=null;if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=''}}
 useEffect(()=>stop,[])
 const query=search.trim().toLowerCase(),sounds=[...externalSounds.filter(s=>s.group.startsWith('Studio Vault · ')),...factory,...externalSounds.filter(s=>!s.group.startsWith('Studio Vault · '))],groupList=[...new Set(sounds.map(s=>s.group))]
 const searchMatch=(s:string)=>s.toLowerCase().includes(query)
 const play=async(sound:CollectionSound)=>{
  stop();if(active===sound.id){setActive('');return}
  const turn=sequence.current
  setActive(sound.id)
  try{
   const blob=sound.loadFile?await sound.loadFile():soundBankWav(sound.id)
   if(turn!==sequence.current)return
   const url=URL.createObjectURL(blob),audio=new Audio(url)
   audio.volume=.55;previewUrl.current=url;preview.current=audio
   audio.onended=()=>{if(preview.current===audio){stop();setActive('')}}
   await audio.play()
  }catch{if(turn===sequence.current){stop();setActive('');notify('Audio preview unavailable.')}}
 }
 const selected=targets.some(t=>t.id===target)?target:'master'
 const groups=(labels:string[])=>labels.map(label=>{const bank=sounds.filter(s=>s.group===label).filter(s=>searchMatch(label)||searchMatch(s.name)||!!s.key&&searchMatch(s.key))
   if(!bank.length)return null
   const expanded=group===label||!!query
   return <div key={label}><button type="button" className="browser-item" aria-expanded={expanded} onClick={()=>setGroup(v=>v===label?'':label)}><Folder size={14}/>{label}</button>
    {expanded&&<div className="preset-list library-bank">{bank.map(s=>{
     const timing=s.bpm&&s.bars?`${s.bpm} BPM · ${s.key??'Key not tagged'} · ${s.bars} bars`:'one-shot'
     return <button type="button" key={s.id} className="browser-item library-draggable library-bank-item" draggable onDragStart={e=>{stop();setActive('');onDrag(e,{name:s.name,bankId:s.id})}} onDragEnd={onDragEnd} onClick={()=>void play(s)} aria-label={(active===s.id?'Stop ':'Preview ')+s.name} aria-pressed={active===s.id} title={`${s.name} · ${timing}${s.description?' · '+s.description:''}. Drag to Rack or Playlist.${s.bpm&&s.bars?' Preview is at source tempo; the Playlist can fit this loop to project BPM.':''}`}>
      {active===s.id?<Square size={11}/>:<Play size={11}/>}<span>{s.name}{s.bpm&&s.bars&&<small>{timing}</small>}</span>
     </button>
    })}</div>}
   </div>
  })
 const featured=groupList.filter(g=>g.startsWith('Studio Vault · '))
 const legacy=groupList.filter(g=>!g.startsWith('Studio Vault · '))
 return <>
  {groups(featured)}
  {legacy.length>0&&<div className="library-legacy"><button type="button" className="browser-item" aria-expanded={archive||!!query} onClick={()=>setArchive(v=>!v)}><Folder size={14}/> Previous sounds</button>{(archive||!!query)&&<div className="preset-list">{groups(legacy)}</div>}</div>}
  <div className="library-plugin-bank"><button type="button" className="browser-item" aria-expanded={plugins} onClick={()=>setPlugins(v=>!v)}><Boxes size={14}/> Plugins</button>
   {(plugins||!!query)&&<div className="preset-list">
    <label className="library-plugin-target">Insert into <select aria-label="Plugin destination" value={selected} onChange={e=>setTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    {(Object.entries(fxNames) as [FXKind,string][]).filter(([,name])=>searchMatch('plugins')||searchMatch(name)).map(([kind,name])=><button type="button" className="browser-item library-plugin-item" key={kind} aria-label={'Insert '+name} title={'Insert '+name} onClick={()=>onInsert(kind,selected)}><Boxes size={11}/><span>{name}</span></button>)}
   </div>}
  </div>
 </>
}
