import {useEffect,useState,type CSSProperties} from 'react'
import {Activity,Crosshair,ScanLine} from 'lucide-react'
import {FxRotary} from './FxRotary'
import type {PluginProps} from './InfernoFX'
import {infernoPackDefinitions,packValues,type InfernoPackKind} from './audio/InfernoPack'
import './inferno-pack.css'
import './inferno-thermal.css'
import './inferno-machine.css'

const groupLabel={Tone:['TONE MATRIX','COLOR'],Dynamics:['DYNAMICS ARRAY','CONTROL'],Motion:['MOTION CORE','MODULATE'],Stereo:['STEREO ARRAY','IMAGE']}
const db=(n:number)=>20*Math.log10(Math.max(1e-8,n))
const amp=(n:number)=>10**(n/20)
function ExpanderModel({threshold,range,release}:{threshold:number;range:number;release:number}){
 const left=34,right=296,top=12,bottom=129
 const x=(input:number)=>left+(input+72)/72*(right-left)
 const y=(output:number)=>bottom-(output+106)/106*(bottom-top)
 const thresholdX=x(threshold)
 const guide=Array.from({length:97},(_,i)=>{
  const input=i*.75-72
  // Steady rectified detector amplitude, same opening law and gain floor as the expander.
  const part=Math.max(0,Math.min(1,(1.57*amp(input-threshold)-.32)/.68))
  const floor=amp(-range),gain=floor+(1-floor)*part*part*(3-2*part)
  return `${i?'L':'M'}${x(input).toFixed(2)} ${Math.min(bottom,y(input+db(gain))).toFixed(2)}`
 }).join(' ')
 return <div className="machine-expander">
  <div className="machine-caption"><Crosshair size={12}/> STEADY-LEVEL TRANSFER <b>INPUT → OUTPUT</b></div>
  <svg viewBox="0 0 310 148" role="img" aria-label="Modeled downward expander transfer">
   {[0,-24,-48,-72,-96].map(v=><g key={v}><line x1={left} x2={right} y1={y(v)} y2={y(v)}/><text x={left-4} y={y(v)+3} textAnchor="end">{v}</text></g>)}
   {[-72,-48,-24,0].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1={top} y2={bottom}/><text x={x(v)} y={143} textAnchor={v===0?'end':'middle'}>{v}</text></g>)}
   <path className="expander-unity" d={`M${x(-72)} ${y(-72)} L${right} ${top}`}/>
   <path className="expander-threshold" d={`M${thresholdX} ${top}V${bottom}`}/>
   <path className="expander-curve" d={guide}/>
  </svg>
  <div className="machine-expander-data"><span>THRESHOLD <b>{threshold} dB</b></span><span>RANGE <b>{range} dB</b></span><span>ENVELOPE <b>{release} ms</b></span></div>
 </div>
}
export function InfernoPackFX({engine,channel,index,slot,onChange}:PluginProps&{kind:InfernoPackKind}){
 const kind=slot.kind as InfernoPackKind,def=infernoPackDefinitions[kind],values=packValues(kind,slot.infernoPack)
 const expander=kind==='infernoToneExpander',[machine,stage]=groupLabel[def.group]
 const [trace,setTrace]=useState<number[]>([])
 useEffect(()=>{
  const id=window.setInterval(()=>{if(!document.hidden)setTrace(engine.channelWaveform(channel))},75)
  return ()=>clearInterval(id)
 },[engine,channel])
 const peak=trace.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
 const hasSignal=peak>.0001
 const points=(trace.length?trace:Array(160).fill(0)).map((v,i)=>`${i*640/159},${58-Math.min(1,Math.max(-1,v))*51}`).join(' ')
 const scope=<figure className="inferno-pack-scope machine-scope">
  <figcaption><span><Activity size={11}/> CHANNEL OSCILLOSCOPE</span><span className="inferno-scope-state" data-signal={hasSignal}>{hasSignal?'SIGNAL':'IDLE'}</span></figcaption>
  <svg role="img" aria-label="Live channel waveform" viewBox="0 0 640 116" preserveAspectRatio="none">
   {Array.from({length:17},(_,i)=><line key={'x'+i} x1={i*40} y1={0} x2={i*40} y2={116}/>)}
   {[19,38,58,77,96].map(y=><line key={'y'+y} x1="0" x2="640" y1={y} y2={y}/>)}
   <polyline points={points}/>
  </svg>
  <div className="inferno-scope-foot"><span>POST-FADER CHANNEL</span><output>{hasSignal?"TRACE PEAK "+db(peak).toFixed(1)+" dBFS":"NO SIGNAL"}</output></div>
 </figure>
 return <section className="inferno-pack-fx inferno-thermal inferno-machine inferno-machine-module" data-thermal-family="module" aria-label={def.name} data-pack-group={def.group} data-expander={expander}>
  <header className="machine-mast">
   <div className="machine-id"><ScanLine size={17} aria-hidden="true"/><div><small>INFERNO / {machine}</small><h2>{def.name.split(' · ')[1]}</h2></div></div>
   <div className="machine-route"><span>INPUT</span><i/><span className="machine-route-selected">{stage}</span><i/><span>OUTPUT</span></div>
   <div className="inferno-module-state"><b>{channel.toUpperCase()} / {String(index+1).padStart(2,'0')}</b><small data-active={slot.enabled}>{slot.enabled?'ACTIVE':'BYPASSED'}</small></div>
  </header>
  <div className="machine-module-body">
   <div className="machine-module-bay">{expander?<><ExpanderModel threshold={values.threshold} range={values.depth} release={values.release}/>{scope}</>:scope}</div>
   <div className="machine-module-controls">
    <div className="machine-caption">HARDWARE CONTROLS <b>{String(def.controls.length).padStart(2,'0')}</b></div>
    <div className="inferno-pack-controls">{def.controls.map((c,i)=>{
     const value=values[c.key],shown=c.key==='shape'?(['Sine','Triangle','Square'][value]??String(value)):value+(c.unit?' '+c.unit:'')
     const rotation=(value-c.min)/(c.max-c.min)*270-135
     return <div key={c.key} className="pack-dial"><span className="machine-dial-index">{String(i+1).padStart(2,'0')}</span>
      <FxRotary aria-label={c.label} aria-valuetext={shown} min={c.min} max={c.max} step={c.step}
       value={value} resetValue={c.initial} onValue={v=>onChange({...slot,infernoPack:{...values,[c.key]:v}})}><i aria-hidden="true" className="pack-dial-face" style={{'--pack-arc':(rotation+135)+'deg'} as CSSProperties}><i style={{transform:`rotate(${rotation}deg)`}}/></i></FxRotary>
      <div><b>{c.label}</b><output>{shown}</output></div>
     </div>
    })}</div>
   </div>
  </div>
  <footer className="machine-status"><span>{def.description}</span><b>BD AUDIO LAB</b></footer>
 </section>
}
