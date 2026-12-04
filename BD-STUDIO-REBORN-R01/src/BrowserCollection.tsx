import {infernoPackDefinitions} from './audio/InfernoPack'
import {VstInventory,sampleInstrumentFor,type VstSampleInstrument} from './VstInventory'
import {lazy,Suspense,useState,type DragEvent,type ReactNode} from 'react'
import {Boxes, Folder, Play, Square, Bookmark, AudioLines, Layers3} from 'lucide-react'
import {presetType,useUserPresets,type UserPreset} from './UserPresets'
import type {InstalledPlugin} from './ExternalVst'
import {fxNames,type FXKind,type FXSlot} from './audio/Mixer'
import {soundBank} from './audio/SoundBank'
import './browser-collection.css'
import {endMixerPluginDrag,startMixerPluginDrag} from './MixerPluginDrag'

export type ExternalLibrarySound={id:string;name:string;group:string;description?:string;bpm?:number;key?:string;bars?:number;loadFile:()=>Promise<File>}
const BrowserFactoryEffects=lazy(()=>import('./FactoryEffectPresets').then(m=>({default:m.BrowserFactoryEffects})))
const voiceFx:FXKind[]=['tune','noiseGate','deesser','vocalDouble']
const infernoPackFx=(Object.keys(fxNames) as FXKind[]).filter(kind=>kind==='tune'||kind.startsWith('inferno'))
const infernoGroup=(kind:FXKind)=>kind==='tune'?'Pitch':infernoPackDefinitions[kind]?.group??(kind.toLowerCase().includes('spatial')?'Space':'Tone')
const mixerFx=(Object.keys(fxNames) as FXKind[]).filter(kind=>!voiceFx.includes(kind)&&!infernoPackFx.includes(kind))
type PluginFolder='INFERNO Pack'|'BD Pro'|'Mixer BD'|'VST Lite'|'Presets'
type CollectionSound=Omit<ExternalLibrarySound,'loadFile'>&{loadFile?:()=>Promise<File>}
const factory:CollectionSound[]=soundBank.map(sound=>{
 if('hit'in sound)return {...sound,group:'Signature Drums'}
 return {...sound,group:'lead'in sound?sound.genre:sound.genre+' Melodies'}
})
export function BrowserCollection({search,targets,onInsert,onPreset,onExternal,onExternalFX,canAddSample,onLoadVstSample,onDrag,onDragEnd,onPreview,previewId,externalSounds=[]}:{search:string;targets:{id:string;name:string}[];onInsert:(kind:FXKind,target:string,preset?:FXSlot)=>boolean;onPreset:(preset:UserPreset,target:string)=>void;onExternal:(item?:InstalledPlugin)=>void;onExternalFX:()=>void;canAddSample:boolean;onLoadVstSample:(name:VstSampleInstrument,file:File)=>Promise<void>;onDrag:(event:DragEvent<HTMLElement>,source:{name:string;bankId:string})=>void;onDragEnd:()=>void;onPreview:(sample:{name:string;bankId:string})=>void;previewId:string|null;externalSounds?:readonly ExternalLibrarySound[]}){
 const [group,setGroup]=useState('Studio Vault · Melodies'),[target,setTarget]=useState('master'),[plugins,setPlugins]=useState(false),[archive,setArchive]=useState(false)
 const {items}=useUserPresets()
 const [showFactory,setShowFactory]=useState(false)
 const [pluginFolder,setPluginFolder]=useState<PluginFolder|' '>(' ')
 const [installed,setInstalled]=useState<InstalledPlugin[]|null>(null),[scanning,setScanning]=useState(false),[scanError,setScanError]=useState('')
 const scan=async()=>{
  if(scanning||!window.bdVst?.scanInstalled)return
  setScanning(true);setScanError('')
  try{setInstalled(await window.bdVst.scanInstalled())}catch{setScanError('Scan unavailable. Open External instruments to choose a VST3 manually.')}
  finally{setScanning(false)}
 }
 const query=search.trim().toLowerCase(),sounds=[...externalSounds.filter(s=>s.group.startsWith('Studio Vault · ')),...factory,...externalSounds.filter(s=>!s.group.startsWith('Studio Vault · '))],groupList=[...new Set(sounds.map(s=>s.group))]
 const searchMatch=(s:string)=>s.toLowerCase().includes(query)
 const selected=targets.some(t=>t.id===target)?target:'master'
 const groups=(labels:string[])=>labels.map(label=>{const bank=sounds.filter(s=>s.group===label).filter(s=>searchMatch(label)||searchMatch(s.name)||!!s.key&&searchMatch(s.key))
   if(!bank.length)return null
   const expanded=group===label||!!query
   return <div key={label}><button type="button" className="browser-item" aria-expanded={expanded} onClick={()=>setGroup(v=>v===label?'':label)}><Folder size={14}/>{label}</button>
    {expanded&&<div className="preset-list library-bank">{bank.map(s=>{
     const playing=previewId==='bank:'+s.id
     const timing=s.bpm&&s.bars?`${s.bpm} BPM · ${s.key??'Key not tagged'} · ${s.bars} bars`:'one-shot'
     return <button type="button" key={s.id} className="browser-item library-draggable library-bank-item" draggable onDragStart={e=>onDrag(e,{name:s.name,bankId:s.id})} onDragEnd={onDragEnd} onClick={()=>onPreview({name:s.name,bankId:s.id})} aria-label={(playing?'Stop ':'Preview ')+s.name} aria-pressed={playing} title={`${s.name} · ${timing}${s.description?' · '+s.description:''}. Drag to Rack or Playlist.${s.bpm&&s.bars?' Preview is at source tempo; the Playlist can fit this loop to project BPM.':''}`}>
      {playing?<Square size={11}/>:<Play size={11}/>}<span>{s.name}{s.bpm&&s.bars&&<small>{timing}</small>}</span>
     </button>
    })}</div>}
   </div>
  })
 const catalog=(keys:FXKind[],folder:PluginFolder)=>keys.filter(kind=>searchMatch('plugins')||searchMatch(folder)||searchMatch(fxNames[kind])).map(kind=>{
  const name=fxNames[kind]
  return <button type="button" className="browser-item library-plugin-item" key={kind} aria-label={'Insert '+name} title={'Click to insert '+name+' on the chosen target, or drag to a Mixer channel.'} draggable onDragStart={e=>startMixerPluginDrag(e.dataTransfer,kind)} onDragEnd={endMixerPluginDrag} onClick={()=>onInsert(kind,selected)}><Boxes size={11}/><span>{name}</span></button>
 })
 const folder=(name:PluginFolder,content:ReactNode,matches=true)=>{
  if(query&&!matches&&!searchMatch(name)&&!searchMatch('plugins'))return null
  const open=pluginFolder===name||!!query
  return <div key={name}><button type="button" className="browser-item library-plugin-folder" aria-expanded={open} onClick={()=>setPluginFolder(v=>v===name?' ':name)}><Folder size={13}/>{name}</button>{open&&<div className="library-plugin-subfolder">{content}</div>}</div>
 }
 const saved=items.filter(p=>searchMatch(p.name)||searchMatch(presetType(p))||searchMatch('presets')||searchMatch('plugins'))
 const featured=groupList.filter(g=>g.startsWith('Studio Vault · '))
 const legacy=groupList.filter(g=>!g.startsWith('Studio Vault · '))
 return <>
  {groups(featured)}
  {legacy.length>0&&<div className="library-legacy"><button type="button" className="browser-item" aria-expanded={archive||!!query} onClick={()=>setArchive(v=>!v)}><Folder size={14}/> Previous sounds</button>{(archive||!!query)&&<div className="preset-list">{groups(legacy)}</div>}</div>}
  <div className="library-plugin-bank"><button type="button" className="browser-item" aria-expanded={plugins||!!query} onClick={()=>setPlugins(v=>!v)}><Boxes size={14}/> Plugins</button>
   {(plugins||!!query)&&<div className="preset-list">
    <label className="library-plugin-target">Insert into <select aria-label="Plugin destination" value={selected} onChange={e=>setTarget(e.target.value)}>{targets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    {folder('INFERNO Pack',<><small>{infernoPackFx.length} native effects · live inserts</small>{['Pitch','Tone','Dynamics','Stereo','Motion','Space'].map(section=>{
     const entries=catalog(infernoPackFx.filter(kind=>infernoGroup(kind)===section),'INFERNO Pack')
     return entries.length?<div key={section} className="inferno-browser-group"><strong>{section}</strong>{entries}</div>:null
    })}</>,infernoPackFx.some(k=>searchMatch(fxNames[k])))}
    {folder('BD Pro',catalog(voiceFx,'BD Pro'),voiceFx.some(k=>searchMatch(fxNames[k])))}
    {folder('Mixer BD',<>{catalog(mixerFx,'Mixer BD')}{window.bdVst&&<button type="button" className="browser-item library-plugin-item" onClick={onExternalFX}><AudioLines size={11}/> External clip FX</button>}</>,mixerFx.some(k=>searchMatch(fxNames[k])))}
    {folder('VST Lite',<>
     <VstInventory query={query} canAddSample={canAddSample} onLoadSample={onLoadVstSample} onOpenNative={onExternal} scanned={installed??[]}/>
     {window.bdVst?.scanInstalled?<><button type="button" className="browser-item library-plugin-item" onClick={()=>void scan()} disabled={scanning}>{scanning?'Scanning…':'Scan installed VST3'}</button>
      {installed?.filter(item=>!sampleInstrumentFor(item.name)).map(item=><button type="button" className="browser-item library-plugin-item" key={item.id} title={item.name} aria-label={`Open VST3 ${item.name}`} onClick={()=>onExternal(item)}><AudioLines size={11}/><span>{item.name}</span></button>)}
      {!installed?.length&&!scanning&&<small>{installed?'No installed VST3 bundles found.':'Scan the desktop to list its VST3 bundles.'}</small>}
      {scanError&&<small role="alert">{scanError}</small>}</>:<small>Native VST3 is available only in the desktop app. The web edition cannot scan or load plug-ins installed on your computer.</small>}
     <button type="button" className="browser-item library-plugin-item" onClick={()=>onExternal()}>External instruments</button>
    </>)}
    {folder('Presets',<><button type="button" className="browser-item library-plugin-item" aria-expanded={showFactory} onClick={()=>setShowFactory(v=>!v)}><Layers3 size={11}/> Factory effect presets</button>
     {showFactory&&<Suspense fallback={<small>Loading factory presets…</small>}><BrowserFactoryEffects onInsert={slot=>onInsert(slot.kind,selected,slot)}/></Suspense>}
     {saved.length?saved.map(p=><button type="button" className="browser-item library-plugin-item" aria-label={`Load preset ${p.name}`} title={`${p.name} · ${presetType(p)}`} key={p.id} onClick={()=>onPreset(p,selected)}><Bookmark size={11}/><span className="library-preset-name">{p.name}<small>{presetType(p)}</small></span></button>):<small>No matching presets. Save one from Mixer, an effect or Instrument Rack. Presets stay in this browser.</small>}</>,saved.length>0)}
   </div>}
  </div>
 </>
}
