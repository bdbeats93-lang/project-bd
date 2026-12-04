import {useState} from 'react'
import {fxNames,type FXKind,type FXSlot} from './audio/Mixer'
import {effectBanks,factoryEffects} from './factory/EffectBanks'
import {FactoryPresetPicker} from './FactoryPresetPicker'

export function FactoryEffectPresets({slot,onChange}:{slot:FXSlot;onChange:(slot:FXSlot)=>void}){
 return <FactoryPresetPicker key={slot.kind} label={fxNames[slot.kind]} presets={effectBanks[slot.kind]}
  onApply={preset=>onChange({...structuredClone(preset.slot),enabled:slot.enabled})}/>
}
export function BrowserFactoryEffects({onInsert}:{onInsert:(slot:FXSlot)=>boolean}){
 const [kind,setKind]=useState<FXKind>('tune')
 return <div className="bd-browser-factory-chooser">
  <select aria-label="Factory effect plugin" value={kind} onChange={e=>setKind(e.target.value as FXKind)}>{factoryEffects.map(key=><option key={key} value={key}>{fxNames[key]}</option>)}</select>
  <FactoryPresetPicker key={kind} heading={false} label={fxNames[kind]} presets={effectBanks[kind]} action="Add"
   onApply={p=>onInsert(structuredClone(p.slot))?'Added · '+p.name:'No free insert slots.'}/>
 </div>
}
