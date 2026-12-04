import {factoryInstrumentBank,findFactoryInstrument} from './InstrumentBanks'
import type {Instrument} from '../audio/Instruments'
import './instrument-factory.css'

export function InstrumentPresetPicker({instrument,presetId,onPick,onAudition,sourceReady}:{
 instrument:Instrument;presetId?:string;onPick:(id:string)=>void;onAudition:()=>void;sourceReady:boolean
}){
 const patches=factoryInstrumentBank[instrument]
 const active=findFactoryInstrument(presetId)
 const families=[...new Set(patches.map(patch=>patch.family))]
 return <div className="bd-instrument-factory" role="group" aria-label="Signature factory instruments">
  <span className="bd-instrument-factory-mark">SIGNATURE FACTORY <b>{patches.length}</b></span>
  <select value={active?.settings.instrument===instrument?active.id:''} aria-label={'Factory preset: '+instrument} onChange={e=>{if(e.currentTarget.value)onPick(e.currentTarget.value)}}>
   <option value="" disabled>Choose a {instrument} preset</option>
   {families.map(family=><optgroup key={family} label={family}>{patches.filter(p=>p.family===family).map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}
  </select>
  <button type="button" onClick={onAudition} disabled={instrument==='BD SAMPLER'&&!sourceReady} aria-label="Audition factory instrument" title={instrument==='BD SAMPLER'&&!sourceReady?'Load sampler audio first.':'Preview the current instrument settings.'}>▶ Audition</button>
  {active&&<small title={active.description}>{active.description}</small>}
  {instrument==='BD SAMPLER'&&<small>{sourceReady?'Factory presets shape the loaded sample; they never replace it.':'Load a WAV or another supported audio file first. These presets change controls only; no audio is included.'}</small>}
 </div>
}
