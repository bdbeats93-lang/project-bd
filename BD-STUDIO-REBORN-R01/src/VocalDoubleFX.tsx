import {FxRotary} from './FxRotary'
import {slotAddress} from './audio/Automation'
import {useEffect,useState,type CSSProperties} from 'react'
import {vocalDoubleSettings,type VocalDoubleSettings} from './audio/VocalDouble'
import type {PluginProps} from './InfernoFX'
import './vocal-double.css'

export function VocalDoubleFX({slot,onChange,engine,channel,index}:PluginProps){
 const settings=vocalDoubleSettings(slot.vocalDouble)
 const [peak,setPeak]=useState(0)
 useEffect(()=>{const timer=window.setInterval(()=>setPeak(engine.channelPeak(channel)),90);return()=>clearInterval(timer)},[engine,channel])
 const change=(p:Partial<VocalDoubleSettings>)=>onChange({...slot,vocalDouble:{...settings,...p}})
 const controls=[
  ['amount','Blend',slot.amount,0,100,1,'%',(n:number)=>onChange({...slot,amount:n})],
  ['first','Delay L',settings.first,2,70,1,' ms',(n:number)=>change({first:n})],
  ['second','Delay R',settings.second,2,70,1,' ms',(n:number)=>change({second:n})],
  ['width','Width',settings.width,0,100,1,'%',(n:number)=>change({width:n})],
  ['tone','Tone',settings.tone,1200,15500,100,' Hz',(n:number)=>change({tone:n})],
 ] as const
 return <section className="halo-fx" aria-label="HALO plugin">
  <header><div><small>BD AUDIO LAB / VOCAL SPACE</small><h2>HALO</h2><p>DUAL-TAP STEREO DOUBLER</p></div><button aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button></header>
  <div className="halo-scope">
   <div><small>STEREO TAPS · MODEL</small><svg role="img" aria-label="Stereo doubling delays" viewBox="0 0 280 60" preserveAspectRatio="none"><path className="halo-grid" d="M0 30H280 M40 0v60 M80 0v60 M120 0v60 M160 0v60 M200 0v60 M240 0v60"/><path className="halo-dry" d={`M5 30 v${-25*(1-slot.amount/100)}`}/><path className="halo-tap-l" d={`M${5+settings.first*3.8} 30 v${-slot.amount*.24}`}/><path className="halo-tap-r" d={`M${5+settings.second*3.8} 30 v${slot.amount*.24}`}/></svg><div className="halo-legend"><span>DRY</span><span>L {settings.first} ms</span><span>R {settings.second} ms</span></div></div>
   <div className="halo-output"><small>CHANNEL · LIVE</small><meter aria-label="Channel output" min={0} max={1} value={peak}/><span>MONO SOURCE → TWO FILTERED COPIES</span></div>
  </div>
  <div className="halo-controls">{controls.map(([key,label,value,min,max,step,unit,apply])=><label key={key}><span>{label}</span><FxRotary aria-label={label} aria-valuetext={`${value}${unit}`} min={min} max={max} step={step} resetValue={key==='amount'?50:vocalDoubleSettings()[key]} value={value} onValue={apply} automation={slotAddress(channel,index,slot.kind,key,`HALO · ${channel} · ${label}`,min,max,step)}><b aria-hidden="true" style={{'--arc':`${(value-min)/(max-min)*270}deg`,'--angle':`${(value-min)/(max-min)*270-135}deg`} as CSSProperties}/></FxRotary><output>{value}{unit}</output></label>)}</div>
  <footer><span>Widens a take without generating a new voice. Check the mix in mono.</span><span>{channel.toUpperCase()} / {String(index+1).padStart(2,'0')}</span></footer>
 </section>
}
