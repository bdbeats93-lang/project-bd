import {useState} from 'react'
import type {FXSlot} from './audio/Mixer'
import './vocal-double.css'

type VocalChain={name:string;description:string;slots:FXSlot[]}
export const vocalChains:VocalChain[]=[
 {name:'Close Lead',description:'Dry, forward rap/R&B. Noise expander → De-esser → Compressor → Short room.',slots:[
  {kind:'noiseGate',enabled:true,amount:50,vocalCleanup:{threshold:-47,range:15,ratio:2,frequency:75}},
  {kind:'deesser',enabled:true,amount:50,vocalCleanup:{threshold:-28,range:8,frequency:6400}},
  {kind:'compressor',enabled:true,amount:50,threshold:-22,ratio:3.2,attack:15,release:115,knee:10,makeup:2.5},
  {kind:'reverb',enabled:true,amount:8,decay:.7,preDelay:20,damping:5700},
 ]},
 {name:'Melodic Night',description:'Melodic rap lead. Chromatic tuning → De-esser → Compressor → Tempo echo → Dark room.',slots:[
  {kind:'tune',enabled:true,amount:55,tune:{scale:'chromatic',retune:40,flex:12,humanize:52,vibrato:60}},
  {kind:'deesser',enabled:true,amount:50,vocalCleanup:{threshold:-30,range:9,frequency:6600}},
  {kind:'compressor',enabled:true,amount:50,threshold:-25,ratio:3.6,attack:13,release:135,knee:12,makeup:2},
  {kind:'delay',enabled:true,amount:14,division:.5,feedback:28,damping:4600},
  {kind:'reverb',enabled:true,amount:11,decay:1.7,preDelay:30,damping:4400},
 ]},
 {name:'Wide Ad-libs',description:'Stereo replies behind a lead. De-esser → Compressor → HALO double → Dotted echo → Room.',slots:[
  {kind:'deesser',enabled:true,amount:50,vocalCleanup:{threshold:-29,range:8,frequency:6900}},
  {kind:'compressor',enabled:true,amount:50,threshold:-24,ratio:4.5,attack:9,release:105,knee:10,makeup:1.5},
  {kind:'vocalDouble',enabled:true,amount:34,vocalDouble:{first:12,second:28,width:94,tone:7300}},
  {kind:'delay',enabled:true,amount:17,division:.75,feedback:28,damping:5200},
  {kind:'reverb',enabled:true,amount:15,decay:1.5,preDelay:18,damping:6200},
 ]},
]
export function appendVocalChain(existing:(FXSlot|null)[],chain:VocalChain,length=10){
 const slots=Array.from({length:Math.max(length,existing.length)},(_,i)=>existing[i]??null)
 const free=slots.flatMap((s,i)=>s?[]:[i])
 if(free.length<chain.slots.length)return null
 chain.slots.forEach((s,i)=>{slots[free[i]]=structuredClone(s)})
 return slots
}

export function VocalChainPresets({slots,onChange,channel}:{slots:(FXSlot|null)[];onChange:(slots:(FXSlot|null)[])=>void;channel:string}){
 const [active,setActive]=useState(''),[message,setMessage]=useState('')
 const chain=vocalChains.find(p=>p.name===active),free=slots.filter(s=>!s).length
 return <details className="vocal-chain-panel">
  <summary>VOCAL CHAIN PRESETS</summary>
  <div className="vocal-chain-picker"><select aria-label="Vocal chain preset" value={active} onChange={e=>{
   const selected=vocalChains.find(p=>p.name===e.currentTarget.value)
   setActive(selected?.name??'');setMessage('')
   if(!selected)return
   const next=appendVocalChain(slots,selected)
   if(!next){setMessage(`Need ${selected.slots.length} free insert slots; ${free} available.`);return}
   onChange(next);setMessage(selected.name+' added to '+channel+'.')
  }}><option value="">Choose a vocal chain…</option>{vocalChains.map(p=><option key={p.name}>{p.name}</option>)}</select></div>
  {chain&&<p>{chain.description}</p>}<p>{free} vacant inserts · choosing a chain leaves existing inserts untouched.</p>
  {message&&<p className="vocal-chain-report" role="status">{message}</p>}
 </details>
}
