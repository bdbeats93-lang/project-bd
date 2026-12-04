import {useRef,useState} from 'react'
import {AudioLines,Upload} from 'lucide-react'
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
export function VstInventory({query}:{query:string}){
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
  const list=items.filter(p=>p.format===format&&(!query||[p.name,format,'plugins','vst lite'].some(label=>label.toLowerCase().includes(query))))
  if(!list.length)return null
  return <details className="library-vst-list" open={query?true:undefined}><summary>{format} · {list.length}</summary><ul aria-label={format+' local inventory'}>{list.map(p=><li key={p.name} title={p.name}><AudioLines size={10}/><span>{p.name}</span></li>)}</ul></details>
 }
 return <div className="library-vst-inventory">
  <button type="button" className="browser-item library-plugin-item" onClick={()=>input.current?.click()}><Upload size={11}/> Import plug-in inventory</button>
  <input type="file" accept=".json,application/json" hidden ref={input} aria-label="Choose BD Studio plug-in inventory" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void load(file)}}/>
  {status&&<small role="status">{status}</small>}
  {items.length>0&&<><small>Imported catalogue only. Does not install or activate plug-ins.</small>{render('VST3')}{render('AU')}</>}
 </div>
}
