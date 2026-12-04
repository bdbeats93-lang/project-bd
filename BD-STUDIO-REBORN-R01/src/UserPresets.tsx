import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'
import {Bookmark,Check,Save} from 'lucide-react'
import {defaultStrip,fxNames,type EQBand,type FXSlot,type StripSettings} from './audio/Mixer'
import type {VoiceSettings} from './audio/Instruments'
import './user-presets.css'

export type NamedStrip={id:string;name:string}
type MixStrip=NamedStrip & {settings:StripSettings}
type Payload={type:'plugin';slot:FXSlot}|{type:'strip';settings:StripSettings}|{type:'mix';strips:MixStrip[]}|{type:'eq';bands:EQBand[]}|{type:'voice';settings:VoiceSettings}
export type UserPreset=Payload & {id:string;name:string;created:number}
const storageKey='bd-studio-user-presets-v1'
const capacity=200
const context=createContext<{items:UserPreset[];add:(name:string,content:Payload)=>string|null}>({items:[],add:()=>null})
const isRecord=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)
const isPlugin=(slot:unknown):boolean=>isRecord(slot)&&typeof slot.kind==='string'&&Object.hasOwn(fxNames,slot.kind)&&typeof slot.enabled==='boolean'&&finite(slot.amount)
const isBands=(bands:unknown):boolean=>Array.isArray(bands)&&bands.length===5&&bands.every(b=>isRecord(b)&&['peaking','lowshelf','highshelf','highpass','lowpass','notch','bandpass','allpass'].includes(String(b.type))&&finite(b.frequency)&&b.frequency>=20&&b.frequency<=20000&&finite(b.gain)&&Math.abs(b.gain)<=24&&finite(b.q)&&b.q>=.01&&b.q<=30&&typeof b.enabled==='boolean')
const isStrip=(v:unknown):boolean=>isRecord(v)&&['level','pan','low','mid','high','reverb','delay'].every(key=>finite(v[key]))&&['mute','solo','compressor','limiter'].every(key=>typeof v[key]==='boolean')&&(v.eq===undefined||isBands(v.eq))&&(v.slots===undefined||Array.isArray(v.slots)&&v.slots.length<=10&&v.slots.every(s=>s===null||isPlugin(s)))
function isPreset(raw:unknown):raw is UserPreset {
 if(!isRecord(raw)||typeof raw.id!=='string'||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>64||!finite(raw.created))return false
 switch(raw.type){
  case 'plugin': return isPlugin(raw.slot)
  case 'strip': return isStrip(raw.settings)
  case 'mix': return Array.isArray(raw.strips)&&raw.strips.length<=150&&raw.strips.every(s=>isRecord(s)&&typeof s.id==='string'&&typeof s.name==='string'&&isStrip(s.settings))
  case 'eq': return isBands(raw.bands)
  case 'voice': return isRecord(raw.settings)&&typeof raw.settings.instrument==='string'&&['attack','decay','sustain','release','cutoff','drive'].every(key=>finite((raw.settings as Record<string,unknown>)[key]))
  default:return false
 }
}
function readStore():UserPreset[]{
 try{const v:unknown=JSON.parse(localStorage.getItem(storageKey)??'[]');return Array.isArray(v)?v.filter(isPreset).slice(0,capacity):[]}catch{return []}
}
export const useUserPresets=()=>useContext(context)
export function UserPresetsProvider({children}:{children:ReactNode}){
 const [items,setItems]=useState(readStore)
 useEffect(()=>{const update=(e:StorageEvent)=>{if(e.key===storageKey)setItems(readStore())};window.addEventListener('storage',update);return()=>window.removeEventListener('storage',update)},[])
 const add=(name:string,content:Payload)=>{
  const prior=readStore()
  if(prior.length>=capacity)return null
  const preset={...structuredClone(content),id:crypto.randomUUID(),name:name.trim().slice(0,64),created:Date.now()}
  if(!isPreset(preset))return null
  try{const next=[preset,...prior];localStorage.setItem(storageKey,JSON.stringify(next));setItems(next);return preset.id}catch{return null}
 }
 return <context.Provider value={{items,add}}>{children}</context.Provider>
}
export function presetType(p:UserPreset){
 switch(p.type){
  case 'plugin':return fxNames[p.slot.kind]
  case 'strip':return 'Mixer channel'
  case 'mix':return 'Full mix'
  case 'eq':return 'BD EQ PRO'
  case 'voice':return p.settings.instrument
 }
}
// Insert settings are portable; a project's output topology and custom bus
// identity are not. Preserve them on the receiving strip.
export function insertProcessingPreset(preset:StripSettings,current?:StripSettings):StripSettings {
 const {routes: _routes,busName: _name,...processing}=preset
 return {...structuredClone(processing),...(current?.busName!==undefined?{busName:current.busName}:{}),
  ...(current?.routes!==undefined?{routes:structuredClone(current.routes)}:{})}
}
export function captureMix(channels:readonly NamedStrip[],mix:Record<string,StripSettings>):MixStrip[]{
 const names=new Map(channels.map(c=>[c.id,c.name]))
 return [...new Set([...names.keys(),...Object.keys(mix)])].map(id=>({id,name:names.get(id)??'',settings:insertProcessingPreset(mix[id]??defaultStrip())}))
}
export function matchMix(preset:MixStrip[],channels:readonly NamedStrip[],mix:Record<string,StripSettings>){
 const matching=new Map<string,StripSettings>()
 const target=new Map(channels.map(c=>[c.id,c.name]))
 Object.keys(mix).forEach(id=>{if(!target.has(id))target.set(id,'')})
 for(const s of preset)if(target.has(s.id))matching.set(s.id,s.settings)
 for(const s of preset){
  if(target.has(s.id)||!s.name)continue
  const name=s.name.trim().toLowerCase()
  if(preset.filter(v=>v.name.trim().toLowerCase()===name).length!==1)continue
  const ids=[...target].filter(([,label])=>label.trim().toLowerCase()===name).map(([id])=>id)
  if(ids.length===1&&!matching.has(ids[0]))matching.set(ids[0],s.settings)
 }
 return matching
}
export function applySavedMix(strips:MixStrip[],channels:readonly NamedStrip[],mix:Record<string,StripSettings>,onApply:(next:Record<string,StripSettings>)=>void){
 const matching=matchMix(strips,channels,mix)
 if(!matching.size)return 'No Mixer channels match this preset.'
 if(!window.confirm(`Apply saved settings to ${matching.size} Mixer channel(s)? Processing and inserts on matched channels will be replaced. Routing, bus names, other channels and automation stay unchanged.`))return ''
 const next=Object.fromEntries([...matching].map(([id,preset])=>[id,insertProcessingPreset(preset,mix[id])]))
 onApply({...mix,...next})
 return `Applied mix preset to ${matching.size} channel(s).`
}
export function PresetControls({label,capture,match,apply}:{label:string;capture:()=>Payload;match:(preset:UserPreset)=>boolean;apply:(preset:UserPreset)=>string|void}){
 const {items,add}=useUserPresets()
 const [selected,setSelected]=useState(''),[name,setName]=useState(''),[editing,setEditing]=useState(false),[status,setStatus]=useState('')
 const choices=items.filter(match),active=choices.find(p=>p.id===selected)
 const save=()=>{
  if(!name.trim())return
  const id=add(name,capture())
  if(!id){setStatus('Preset could not be saved. Check browser storage or the preset limit.');return}
  setSelected(id);setName('');setEditing(false);setStatus('Preset saved in the Browser.')
 }
 return <div className="bd-preset-controls" role="group" aria-label={label+' presets'}>
  <span className="bd-preset-heading"><Bookmark size={12}/>{label}</span>
  <div className="bd-preset-row">
   <select aria-label={label+' saved preset'} value={active?.id??''} onChange={e=>{const preset=choices.find(p=>p.id===e.currentTarget.value);const result=preset?(apply(preset)??'Applied preset.'):'';setSelected(result&&preset?preset.id:'');setStatus(result)}}><option value="">Saved presets…</option>{choices.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
   <button type="button" aria-label={'Save '+label+' preset'} aria-expanded={editing} onClick={()=>{setEditing(v=>!v);setStatus('')}}><Save size={12}/> Save</button>
  </div>
  {editing&&<form className="bd-preset-row" onSubmit={e=>{e.preventDefault();save()}}>
   <input type="text" aria-label={label+' preset name'} placeholder="Preset name" maxLength={64} value={name} onChange={e=>setName(e.target.value)}/>
   <button type="submit" disabled={!name.trim()}><Check size={12}/> Create</button>
   <button type="button" onClick={()=>{setEditing(false);setName('')}}>Cancel</button>
  </form>}
  {status&&<small role="status">{status}</small>}
 </div>
}
