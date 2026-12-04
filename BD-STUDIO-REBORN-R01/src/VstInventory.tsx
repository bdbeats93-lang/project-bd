import {useRef,useState} from 'react'
import {AudioLines,Upload} from 'lucide-react'
import type {InstalledPlugin} from './ExternalVst'
export const sampleInstruments=['Decent Sampler','OB-Xf'] as const
export type VstSampleInstrument=(typeof sampleInstruments)[number]
export function sampleInstrumentFor(name:string):VstSampleInstrument|undefined{
 const key=name.toLowerCase().replace(/[^a-z0-9]/g,'')
 if(key==='decentsampler'||key==='decentsamplesdecentsampler')return 'Decent Sampler'
 if(key==='obxf'||key==='surgesynthteamobxf')return 'OB-Xf'
}
const searchable=(text:string,query:string)=>text.toLowerCase().replace(/[^a-z0-9]/g,'').includes(query.toLowerCase().replace(/[^a-z0-9]/g,''))
const key='bd-studio-vst-inventory-v1'
type InventoryPlugin={name:string;format:'VST3'|'AU'}
const parse=(input:unknown):InventoryPlugin[]=>{
 if(typeof input!=='object'||!input||!('format'in input)||input.format!=='bd-studio-vst-inventory'||!('version'in input)||input.version!==1||!('plugins'in input)||!Array.isArray(input.plugins)||input.plugins.length>300)throw new Error('Unsupported inventory file.')
 const items:InventoryPlugin[]=[],unique=new Set<string>()
 for(const item of input.plugins){
  if(typeof item?.name!=='string'||!item.name.trim()||item.name.length>120||!['VST3','AU'].includes(item.format))throw new Error('Invalid plug-in inventory entry.')
  const name=item.name.trim(),format=item.format as InventoryPlugin['format'],id=format+name.toLowerCase()
  if(unique.has(id))continue
  unique.add(id);items.push({name,format})
 }
 return items.sort((a,b)=>a.format.localeCompare(b.format)||a.name.localeCompare(b.name))
}
function read(){try{return parse(JSON.parse(localStorage.getItem(key)??'null'))}catch{return []}}
function VstSampleCard({name,canAddSample,onLoadSample,onChooseNative,inventoryFormats}:{name:VstSampleInstrument;canAddSample:boolean;onLoadSample:(name:VstSampleInstrument,file:File)=>Promise<void>;onChooseNative?:()=>void;inventoryFormats:string[]}){
 const wav=useRef<HTMLInputElement>(null)
 const [importing,setImporting]=useState(false),[wavStatus,setWavStatus]=useState('')
 const loadWav=async(file:File)=>{
  if(importing||!canAddSample)return
  setImporting(true);setWavStatus('')
  try{
   if(!/\.wav(?:e)?$/i.test(file.name)||file.size<44||file.size>32*1024*1024)throw Error('Choose a WAV export between 44 bytes and 32 MB.')
   await onLoadSample(name,file);setWavStatus('Ready to play in Piano Roll.')
  }catch(error){setWavStatus(error instanceof Error?error.message:'Could not import this WAV.')}
  finally{setImporting(false)}
 }
 return <section aria-label={name+' for web'} className="library-vst-sample">
  <strong><AudioLines size={13}/> {name}</strong>
  <small>Sample playback, not VST. Import a rendered C4 WAV to play it across the Piano Roll.</small>
  {!!inventoryFormats.length&&<small>Mac inventory: {inventoryFormats.join(' / ')}</small>}
  <button type="button" className="browser-item library-plugin-item" disabled={importing||!canAddSample} onClick={()=>wav.current?.click()}><Upload size={11}/> <span>{importing?'Loading WAV…':`Load ${name} WAV`}</span></button>
  <input type="file" accept=".wav,.wave,audio/wav,audio/x-wav" hidden ref={wav} aria-label={`Choose ${name} WAV`} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void loadWav(file)}}/>
  {onChooseNative&&<button type="button" className="browser-item library-plugin-item" onClick={onChooseNative}>Open {name} VST3</button>}
  {!canAddSample&&<small>Free a Channel Rack slot and stop recording before loading.</small>}
  {wavStatus&&<small role="status">{wavStatus}</small>}
 </section>
}

export function VstInventory({query,canAddSample,onLoadSample,onOpenNative,scanned}:{query:string;canAddSample:boolean;onLoadSample:(name:VstSampleInstrument,file:File)=>Promise<void>;onOpenNative:(item:InstalledPlugin)=>void;scanned:readonly InstalledPlugin[]}){
 const [items,setItems]=useState(read),[status,setStatus]=useState('')
 const input=useRef<HTMLInputElement>(null)
 const load=async(file:File)=>{
  try{
   if(file.size>256*1024)throw new Error('Inventory file exceeds 256 KB.')
   const next=parse(JSON.parse(await file.text()))
   localStorage.setItem(key,JSON.stringify({format:'bd-studio-vst-inventory',version:1,plugins:next}))
   setItems(next);setStatus(`${next.length} plug-in entries added to the local catalogue.`)
  }catch(error){setStatus(error instanceof Error&&error.name!=='SyntaxError'?error.message:'Invalid inventory JSON.')}
 }
 const render=(format:InventoryPlugin['format'])=>{
  const list=items.filter(p=>p.format===format&&!sampleInstrumentFor(p.name)&&(!query||[p.name,format,'plugins','vst lite'].some(label=>label.toLowerCase().includes(query))))
  if(!list.length)return null
  return <details className="library-vst-list" open={query?true:undefined}><summary>{format} · {list.length}</summary><ul aria-label={format+' local inventory'}>{list.map(p=><li key={p.name} title={p.name}><AudioLines size={10}/><span>{p.name}</span></li>)}</ul></details>
 }
 return <div className="library-vst-inventory">
  {sampleInstruments.filter(name=>!query||[name,'wav','plugins','vst lite'].some(label=>searchable(label,query))).map(name=>{
   const plugin=scanned.find(item=>sampleInstrumentFor(item.name)===name)
   const inventoryFormats=[...new Set(items.filter(item=>sampleInstrumentFor(item.name)===name).map(item=>item.format))]
   return <VstSampleCard key={name} name={name} canAddSample={canAddSample} onLoadSample={onLoadSample} inventoryFormats={inventoryFormats} onChooseNative={plugin?()=>onOpenNative(plugin):undefined}/>
  })}
  <button type="button" className="browser-item library-plugin-item" onClick={()=>input.current?.click()}><Upload size={11}/> Import plug-in inventory</button>
  <input type="file" accept=".json,application/json" hidden ref={input} aria-label="Choose BD Studio plug-in inventory" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file)}}/>
  {status&&<small role="status">{status}</small>}
  {items.length>0&&<><small>Imported catalogue only. Does not install or activate plug-ins.</small>{render('VST3')}{render('AU')}</>}
 </div>
}
