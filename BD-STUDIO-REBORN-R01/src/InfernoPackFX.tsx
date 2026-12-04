import {useEffect,useState,type CSSProperties} from 'react'
import {FxRotary} from './FxRotary'
import type {PluginProps} from './InfernoFX'
import {infernoPackDefinitions,packValues,type InfernoPackKind} from './audio/InfernoPack'
import './inferno-pack.css'
import './inferno-thermal.css'
export function InfernoPackFX({engine,channel,slot,onChange}:PluginProps&{kind:InfernoPackKind}){
 const kind=slot.kind as InfernoPackKind,def=infernoPackDefinitions[kind],values=packValues(kind,slot.infernoPack)
 const [trace,setTrace]=useState<number[]>([])
 useEffect(()=>{
  const id=window.setInterval(()=>{if(!document.hidden)setTrace(engine.channelWaveform(channel))},75)
  return ()=>clearInterval(id)
 },[engine,channel])
 const peak=trace.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
 const hasSignal=peak>.0001
 const points=(trace.length?trace:Array(160).fill(0)).map((v,i)=>`${i*640/159},${58-Math.min(1,Math.max(-1,v))*51}`).join(' ')
 return <section className="inferno-pack-fx inferno-thermal" data-thermal-family="module" aria-label={def.name} data-pack-group={def.group}>
  <header className="inferno-module-head">
   <div><span className="inferno-thermal-id">BD AUDIO LAB / INFERNO PACK</span><strong>{def.name.split(' · ')[1]}</strong><p>{def.description}</p></div>
   <div className="inferno-module-state"><b>{def.group.toUpperCase()}</b><small data-active={slot.enabled}>{slot.enabled?'ACTIVE':'BYPASSED'}</small></div>
  </header>
  <figure className="inferno-pack-scope">
   <figcaption><span>CHANNEL OUT · WAVEFORM</span><span className="inferno-scope-state" data-signal={hasSignal}>{hasSignal?'SIGNAL':'IDLE'}</span></figcaption>
   <svg role="img" aria-label="Live channel waveform" viewBox="0 0 640 116" preserveAspectRatio="none">
    {Array.from({length:17},(_,i)=><line key={'x'+i} x1={i*40} y1={0} x2={i*40} y2={116}/>)}
    {[19,38,58,77,96].map(y=><line key={'y'+y} x1="0" x2="640" y1={y} y2={y}/>)}
    <polyline points={points}/>
   </svg>
   <div className="inferno-scope-foot"><span>POST-FADER CHANNEL · LIVE</span><output>{hasSignal?"TRACE PEAK "+(20*Math.log10(peak)).toFixed(1)+" dBFS":"NO SIGNAL"}</output></div>
  </figure>
  <div className="inferno-pack-controls">{def.controls.map(c=>{
   const value=values[c.key],shown=c.key==='shape'?(['Sine','Triangle','Square'][value]??String(value)):value+c.unit
   const rotation=(value-c.min)/(c.max-c.min)*270-135
   return <div key={c.key} className="pack-dial"><FxRotary aria-label={c.label} aria-valuetext={shown} min={c.min} max={c.max} step={c.step}
    value={value} onValue={v=>onChange({...slot,infernoPack:{...values,[c.key]:v}})} onDoubleClick={()=>onChange({...slot,infernoPack:{...values,[c.key]:c.initial}})}><i aria-hidden="true" className="pack-dial-face" style={{'--pack-arc':(rotation+135)+'deg'} as CSSProperties}><i style={{transform:`rotate(${rotation}deg)`}}/></i></FxRotary>
    <b>{c.label}</b><output>{shown}</output></div>
  })}</div>
 </section>
}
