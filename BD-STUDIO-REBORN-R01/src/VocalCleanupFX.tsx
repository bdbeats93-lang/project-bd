import {FxRotary} from './FxRotary'
import {slotAddress} from './audio/Automation'
import {useEffect,useState,type CSSProperties} from 'react'
import type {PluginProps} from './InfernoFX'
import {cleanupSettings,type VocalCleanupKind,type VocalCleanupSettings} from './audio/VocalCleanup'
import './vocal-cleanup.css'

type Control=[keyof VocalCleanupSettings,string,number,number,number,string]
const common:Control[]=[['threshold','Threshold',-72,0,1,' dBFS'],['ratio','Ratio',1,16,.25,':1'],['attack','Attack',.3,100,.1,' ms'],['release','Release',15,650,5,' ms']]
const controls=(gate:boolean):Control[]=>[
 ...common.slice(0,1),['range','Reduction cap',0,gate?60:24,1,' dB'],...common.slice(1),
 gate?['frequency','Rumble filter',20,300,1,' Hz']:['frequency','Sibilance frequency',2400,14500,100,' Hz'],
 ...(!gate?[['width','Focus (Q)',.5,4,.1,''] as Control]:[])
]
const presets={
 noiseGate:[['Vocal gaps',{}],['Light room tone',{threshold:-48,range:15,ratio:2,attack:3,release:220,frequency:70}],['Tight isolation',{threshold:-35,range:36,ratio:5,attack:2,release:115,frequency:100}]],
 deesser:[['Balanced',{}],['Soft esses',{threshold:-32,range:7,ratio:3,frequency:6000,width:1.6}],['Bright mic',{threshold:-33,range:14,ratio:6,frequency:7600,width:1.3}]]
} satisfies Record<VocalCleanupKind,[string,Partial<VocalCleanupSettings>][]>

export function VocalCleanupFX({slot,onChange,engine,channel,index,kind}:PluginProps&{kind:VocalCleanupKind}){
 const gate=kind==='noiseGate',name=gate?'SILENCE':'SIBILANCE'
 const values=cleanupSettings(kind,slot.vocalCleanup)
 const [meter,setMeter]=useState(0),[status,setStatus]=useState(()=>engine.vocalCleanupStatus())
 useEffect(()=>{
  const t=window.setInterval(()=>{setMeter(engine.slotReduction(channel,index));setStatus(engine.vocalCleanupStatus())},83)
  return()=>clearInterval(t)
 },[engine,channel,index])
 const update=(patch:Partial<VocalCleanupSettings>)=>onChange({...slot,vocalCleanup:{...values,...patch}})
 const preset=presets[kind].find(([,part])=>{
  const p=cleanupSettings(kind,part)
  return Object.keys(p).every(k=>p[k as keyof VocalCleanupSettings]===values[k as keyof VocalCleanupSettings])
 })?.[0]??'Custom'
 const dots=Array.from({length:51},(_,i)=>{
  const db=-72+i/50*72
  const reduction=gate?Math.min(values.range,Math.max(0,values.threshold-db)*(values.ratio-1)):Math.min(values.range,Math.max(0,db-values.threshold)*(1-1/values.ratio))
  return `${i*5},${92-Math.min(1,Math.max(0,(db-reduction+72)/72))*84}`
 }).join(' ')
 const db=slot.enabled?meter:0
 return <section className={`vocal-cleanup ${gate?'cleanup-gate':'cleanup-deesser'}`} aria-label={`${name} plugin`}>
  <header className="cleanup-head"><div><small>BD AUDIO LAB / VOCAL CLEANUP</small><h2>{name}</h2><p>{gate?'NOISE EXPANDER + RUMBLE FILTER':'DYNAMIC SPLIT-BAND DE-ESSER'}</p></div><div className="cleanup-actions"><label>Preset<select aria-label={`${name} preset`} value={preset} onChange={e=>{const next=presets[kind].find(([n])=>n===e.target.value);if(next)onChange({...slot,vocalCleanup:cleanupSettings(kind,next[1])})}}>{preset==='Custom'&&<option>Custom</option>}{presets[kind].map(([n])=><option key={n}>{n}</option>)}</select></label><button aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button></div></header>
  <div className="cleanup-display">
   <div><small>{gate?'FULL SIGNAL':'FOCUSED BAND'} TRANSFER · MODEL</small><svg role="img" aria-label="Modeled transfer curve" viewBox="0 0 250 100" preserveAspectRatio="none"><path className="cleanup-grid" d="M0 25h250m-250 25h250m-250 25h250M50 0v100m50-100v100m50-100v100m50-100v100"/><path className="cleanup-ref" d="M0 92 250 8"/><polyline points={dots}/></svg></div>
   <div className="cleanup-meter"><small>GAIN REDUCTION · LIVE</small><strong>{db.toFixed(1)} dB</strong><meter aria-label="Gain reduction" min={0} max={60} value={-db}/><span>{status==='ready'?'Audio engine ready':status==='unavailable'?'Unavailable · signal passes through':'Start playback to activate audio'}</span></div>
  </div>
  <div className="cleanup-knobs">{controls(gate).map(([key,label,min,max,step,unit])=><label key={key}><span>{label}</span><FxRotary aria-label={label} aria-valuetext={`${Number(values[key].toFixed(2))}${unit}`} min={min} max={max} step={step} resetValue={cleanupSettings(kind)[key]} value={values[key]} onValue={v=>update({[key]:v})} automation={slotAddress(channel,index,kind,key,`${name} · ${channel} · ${label}`,min,max,step)}><b aria-hidden="true" style={{'--arc':`${(values[key]-min)/(max-min)*270}deg`,'--pointer':`${(values[key]-min)/(max-min)*270-135}deg`} as CSSProperties}/></FxRotary><output>{Number(values[key].toFixed(2))}{unit}</output></label>)}</div>
  <footer><span>{gate?'Reduces noise in gaps. Not spectral denoising during speech.':'Tames strong S / SH frequencies without compressing the whole voice.'}</span><span>{channel.toUpperCase()} · {String(index+1).padStart(2,'0')}</span></footer>
 </section>
}
