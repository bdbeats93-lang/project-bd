import {useEffect,useState} from 'react'
import {FxRotary} from './FxRotary'
import type {PluginProps} from './InfernoFX'
import {infernoPackDefinitions,packValues,type InfernoPackKind} from './audio/InfernoPack'
import './inferno-pack.css'
export function InfernoPackFX({engine,channel,slot,onChange}:PluginProps&{kind:InfernoPackKind}){
 const kind=slot.kind as InfernoPackKind,def=infernoPackDefinitions[kind],values=packValues(kind,slot.infernoPack)
 const [trace,setTrace]=useState<number[]>([])
 useEffect(()=>{
  const id=window.setInterval(()=>{if(!document.hidden)setTrace(engine.channelWaveform(channel))},75)
  return ()=>clearInterval(id)
 },[engine,channel])
 const points=(trace.length?trace:Array(160).fill(0)).map((v,i)=>`${i*640/159},${58-Math.min(1,Math.max(-1,v))*51}`).join(' ')
 return <section className="inferno-pack-fx" aria-label={def.name} data-pack-group={def.group}>
  <header><span>BD AUDIO LAB / {def.group.toUpperCase()}</span><strong>{def.name.split(' · ')[1]}</strong><p>{def.description}</p></header>
  <figure className="inferno-pack-scope">
   <svg role="img" aria-label="Live channel waveform" viewBox="0 0 640 116" preserveAspectRatio="none">
    {Array.from({length:17},(_,i)=><line key={'x'+i} x1={i*40} y1={0} x2={i*40} y2={116}/>)}
    {[19,38,58,77,96].map(y=><line key={'y'+y} x1="0" x2="640" y1={y} y2={y}/>)}
    <polyline points={points}/>
   </svg>
   <figcaption>CHANNEL WAVEFORM · REAL SIGNAL</figcaption>
  </figure>
  <div className="inferno-pack-controls">{def.controls.map(c=>{
   const value=values[c.key],shown=c.key==='shape'?(['Sine','Triangle','Square'][value]??String(value)):value+c.unit
   const rotation=(value-c.min)/(c.max-c.min)*270-135
   return <div key={c.key} className="pack-dial"><FxRotary aria-label={c.label} aria-valuetext={shown} min={c.min} max={c.max} step={c.step}
    value={value} onValue={v=>onChange({...slot,infernoPack:{...values,[c.key]:v}})}><i className="pack-dial-face"><i style={{transform:`rotate(${rotation}deg)`}}/></i></FxRotary>
    <b>{c.label}</b><output>{shown}</output></div>
  })}</div>
 </section>
}
