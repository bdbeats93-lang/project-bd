import {useId,useMemo,useState} from 'react'
import {Layers3} from 'lucide-react'
import './factory-presets.css'

export type FactoryPresetDescriptor={name:string;category:string;description:string}
export function FactoryPresetPicker<T extends FactoryPresetDescriptor>({label,presets,onApply,action='Apply',heading=true}:{
 label:string;presets:readonly T[];onApply:(preset:T)=>string|void;action?:string;heading?:boolean
}){
 const hint=useId(),[selected,setSelected]=useState(''),[status,setStatus]=useState('')
 const match=presets.find(p=>p.name===selected)
 const groups=useMemo(()=>{
  const byCategory=new Map<string,T[]>()
  for(const p of presets){
   if(!byCategory.has(p.category))byCategory.set(p.category,[])
   byCategory.get(p.category)!.push(p)
  }
  return [...byCategory]
 },[presets])
 return <div className="bd-factory-presets" role="group" aria-label={label+' factory presets'}>
  {heading&&<div className="bd-factory-heading"><Layers3 size={13} aria-hidden="true"/><strong>Factory presets</strong><small>{presets.length} patches</small></div>}
  <div className="bd-factory-row">
   <select aria-label={label+' factory preset'} aria-describedby={hint} value={match?.name??''} onChange={e=>{setSelected(e.target.value);setStatus('')}}>
    <option value="">Choose a factory preset…</option>
    {groups.map(([group,items])=><optgroup key={group} label={group}>{items.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}</optgroup>)}
   </select>
   <button type="button" disabled={!match} aria-label={action+' '+label+' factory preset'} onClick={()=>{if(match)setStatus(onApply(match)??('Loaded · '+match.name))}}>{action}</button>
  </div>
  <small id={hint}>{match?.description??'Choose a preset to see what it changes.'}</small>
  {status&&<small role="status" className="bd-factory-status">{status}</small>}
 </div>
}
