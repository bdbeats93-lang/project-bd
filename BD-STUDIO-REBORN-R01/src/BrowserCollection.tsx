import {useEffect,useRef,useState,type DragEvent} from 'react'
import {Boxes, Folder, Play, Square} from 'lucide-react'
import {fxNames,type FXKind} from './audio/Mixer'
import {soundBank,soundBankWav} from './audio/SoundBank'
import './browser-collection.css'

export function BrowserCollection({search,targets,onInsert,onDrag,onDragEnd,notify}:{search:string;targets:{id:string;name:string}[];onInsert:(kind:FXKind,target:string)=>void;onDrag:(event:DragEvent<HTMLElement>,source:{name:string;bankId:string})=>void;onDragEnd:()=>void;notify:(msg:string)=>void}){
 const [group,setGroup]=useState(''),[target,setTarget]=useState('master'),[active,setActive]=useState(''),[plugins,setPlugins]=useState(false)
 const preview=useRef<HTMLAudioElement|null>(null),previewUrl=useRef('')
 const stop=()=>{preview.current?.pause();preview.current=null;if(previewUrl.current){URL.revokeObjectURL(previewUrl.current);previewUrl.current=''}}
 useEffect(()=>stop,[])
 const query=search.trim().toLowerCase(),groupList=['Signature Drums','Rap Melodies','Trap Melodies','R&B Melodies']
 const searchMatch=(s:string)=>s.toLowerCase().includes(query)
 const play=(id:string)=>{
  stop();if(active===id){setActive('');return}
  try{
   const url=URL.createObjectURL(soundBankWav(id)),audio=new Audio(url)
   audio.volume=.55;previewUrl.current=url;preview.current=audio;setActive(id)
   audio.onended=()=>{if(preview.current===audio){stop();setActive('')}}
   void audio.play().catch(()=>{if(preview.current===audio){stop();setActive('');notify('Audio preview unavailable.')}})
  }catch{setActive('');notify('Audio preview unavailable.')}
 }
 const selected=targets.some(t=>t.id===target)?target:'master'
 return <>
  {groupList.map(label=>{const bank=soundBank.filter(s=>('genre'in s?s.genre+' Melodies':'Signature Drums')===label).filter(s=>searchMatch(label)||searchMatch(s.name)||('key'in s&&searchMatch(s.key)))
   if(!bank.length)return null
   const expanded=group===label||!!query
   return <div key={label}><button type="button" className="browser-item" aria-expanded={expanded} onClick={()=>setGroup(v=>v===label?'':label)}><Folder size={14}/>{label}</button>
    {expanded&&<div className="preset-list library-bank">{bank.map(s=><button type="button" key={s.id} className="browser-item library-draggable library-bank-item" draggable onDragStart={e=>{stop();setActive('');onDrag(e,{name:s.name,bankId:s.id})}} onDragEnd={onDragEnd} onClick={()=>play(s.id)} aria-label={(active===s.id?'Stop ':'Preview ')+s.name} aria-pressed={active===s.id} title={'genre'in s?`${s.name} · ${s.bpm} BPM · ${s.key} · ${s.bars} bars. Drag to Rack or Playlist. Preview is at source tempo; the Playlist can fit this loop to project BPM.`:`${s.name} · one-shot`}>
     {active===s.id?<Square size={11}/>:<Play size={11}/>}<span>{s.name}{'genre'in s&&<small>{s.bpm} BPM · {s.key} · {s.bars} BAR</small>}</span>
    </button>)}</div>}
   </div>
  })}
  <div className="library-plugin-bank"><button type="button" className="browser-item" aria-expanded={plugins} onClick={()=>setPlugins(v=>!v)}><Boxes size={14}/> Plugins</button>
   {(plugins||!!query)&&<div className="preset-list">
    <label className="library-plugin-target">Insert into <select aria-label="Plugin destination" value={selected} onChange={e=>setTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    {(Object.entries(fxNames) as [FXKind,string][]).filter(([,name])=>searchMatch('plugins')||searchMatch(name)).map(([kind,name])=><button type="button" className="browser-item library-plugin-item" key={kind} aria-label={'Insert '+name} title={'Insert '+name} onClick={()=>onInsert(kind,selected)}><Boxes size={11}/><span>{name}</span></button>)}
   </div>}
  </div>
 </>
}
