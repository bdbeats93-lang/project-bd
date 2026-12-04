import {AudioLines} from 'lucide-react'
import {useEffect,useState,type CSSProperties} from 'react'
import {infernoDelay,infernoSpatialSettings,type InfernoSpatialSettings} from './audio/InfernoSpatial'
import type {PluginProps} from './InfernoFX'
import './inferno-spatial-fx.css'

type NumberKey={ [K in keyof InfernoSpatialSettings]-?: InfernoSpatialSettings[K] extends number?K:never }[keyof InfernoSpatialSettings]
const divisions=[
 [0,'Free'],[.25,'1/16'],[.5,'1/8'],[.75,'1/8 dotted'],[1,'1/4'],[1.5,'1/4 dotted'],[2,'1/2'],
] as const
const format=(value:number,unit:string)=>unit==='Hz'&&value>=1000?`${+(value/1000).toFixed(2)} kHz`:`${+value.toFixed(2)}${unit==='%'?'':' '}${unit}`

export function InfernoSpatialFX({slot,onChange,engine,channel,index}:PluginProps){
 const value=infernoSpatialSettings(slot.infernoSpatial)
 const [live,setLive]=useState(()=>({tempo:engine.tempo(),peak:0}))
 useEffect(()=>{
  const tick=()=>setLive({tempo:engine.tempo(),peak:engine.channelPeak(channel)})
  tick();const id=window.setInterval(tick,100);return()=>window.clearInterval(id)
 },[engine,channel])
 const patch=(part:Partial<InfernoSpatialSettings>)=>onChange({...slot,infernoSpatial:{...value,...part}})
 const time=infernoDelay(value,live.tempo)
 const fader=(name:string,key:NumberKey,min:number,max:number,step:number,unit:string,disabled=false)=>{
  const v=value[key],text=format(v,unit)
  return <label className="bd-spatial-fader" key={key}>
   <small>{name}</small>
   <span className="bd-spatial-rail" style={{'--bd-spatial-level':(v-min)/(max-min)*100+'%'} as CSSProperties}>
    <input type="range" min={min} max={max} step={step} value={v} disabled={disabled}
     aria-label={name} aria-valuetext={text} onChange={event=>patch({[key]:event.currentTarget.valueAsNumber})}/>
   </span>
   <output>{text}</output>
  </label>
 }
 const echoBars=Array.from({length:8},(_,i)=>({x:17+i*38,y:Math.max(3,78*(value.feedback/100)**i)}))
 const roomLine=(rt:number)=>Array.from({length:49},(_,i)=>{
  const t=i/48*(value.decay*Math.max(1,value.lowRatio,value.highRatio)+.3)-value.preDelay/1000
  const head=t<=0?0:Math.min(1,t/(.011+value.diffusion*.00066))*Math.exp(Math.log(.001)*t/rt)
  return `${i/48*300},${92-84*head}`
 }).join(' ')
 return <section className="bd-spatial inferno-thermal inferno-machine inferno-machine-spatial" data-thermal-family="spatial" aria-label="INFERNO Throw and Space">
  <header className="machine-mast bd-spatial-head">
   <div className="machine-id"><AudioLines size={17} aria-hidden="true"/><div><small>INFERNO / SPATIAL PROCESSOR</small><h2>THROW <span>+</span> SPACE</h2></div></div>
   <div className="machine-route"><span>INPUT</span><i/><span>THROW</span><i/><span>SPACE</span><i/><span>OUT</span></div>
   <div className="bd-spatial-head-controls">
    <small>INSERT {String(index+1).padStart(2,'0')} · {channel.toUpperCase()}</small>
    <div><button type="button" aria-label="Mute effect input" aria-pressed={value.killInput} onClick={()=>patch({killInput:!value.killInput})}>MUTE IN</button>
     <button type="button" aria-label="Mute wet output" aria-pressed={value.killWet} onClick={()=>patch({killWet:!value.killWet})}>MUTE WET</button>
     <button type="button" aria-label="Enable Throw and Space" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button>
    </div>
   </div>
  </header>
  <div className="bd-spatial-engines">
   <section className="bd-spatial-engine bd-spatial-throw" aria-label="Throw Delay">
    <div className="bd-spatial-display">
     <header><span>01 / THROW</span><strong>{Math.round(time*1000)} <small>ms</small></strong></header>
     <svg viewBox="0 0 300 94" preserveAspectRatio="none" role="img" aria-label="Modeled echo repeats">
      <path d="M0 25H300m-300 23H300m-300 22H300"/>
      {echoBars.map(({x,y})=><line key={x} x1={x} x2={x} y1={92} y2={92-y}/>)}
     </svg>
    </div>
    <div className="bd-spatial-toggles">
     <button type="button" aria-label="Enable Throw Delay" aria-pressed={value.throwOn} onClick={()=>patch({throwOn:!value.throwOn})}>DELAY</button>
     <button type="button" aria-label="Ping pong echoes" aria-pressed={value.pingPong} onClick={()=>patch({pingPong:!value.pingPong})}>PING PONG</button>
     <label>SYNC <select aria-label="Throw tempo division" value={divisions.some(([n])=>n===value.throwDivision)?value.throwDivision:0} onChange={e=>{
      const n=+e.currentTarget.value
      patch(n?{throwDivision:n}:{throwDivision:0,throwMs:Math.round(time*1000)})
     }}>{divisions.map(([n,s])=><option key={n} value={n}>{s}</option>)}</select></label>
    </div>
    <div className="bd-spatial-faders bd-spatial-delay-faders">
     {fader('Delay Mix','throwMix',0,100,1,'%')}
     {fader('Time','throwMs',10,2200,1,'ms',!!value.throwDivision)}
     {fader('Feedback','feedback',0,86,1,'%')}
     {fader('Echo Damping','throwDamp',500,18000,50,'Hz')}
    </div>
   </section>
   <section className="bd-spatial-engine bd-spatial-space" aria-label="Space Reverb">
    <div className="bd-spatial-display">
     <header><span>02 / SPACE</span><strong>{value.decay.toFixed(2)} <small>s RT60</small></strong></header>
     <svg viewBox="0 0 300 94" preserveAspectRatio="none" role="img" aria-label="Modeled low, mid and high reverberation decay">
      <path d="M0 25H300m-300 23H300m-300 22H300"/>
      <polyline opacity=".55" points={roomLine(value.decay*value.lowRatio)}/>
      <polyline points={roomLine(value.decay)}/>
      <polyline opacity=".35" points={roomLine(value.decay*value.highRatio)}/>
     </svg>
    </div>
    <div className="bd-spatial-toggles">
     <button type="button" aria-label="Enable Space Reverb" aria-pressed={value.spaceOn} onClick={()=>patch({spaceOn:!value.spaceOn})}>REVERB</button>
     <label>LOW CUT <input aria-label="Reverb low cut" type="number" min={25} max={500} step={5} value={value.lowCut} onChange={e=>patch({lowCut:e.currentTarget.valueAsNumber})}/></label>
     <label>HIGH CUT <input aria-label="Reverb high cut" type="number" min={1800} max={20000} step={100} value={value.highCut} onChange={e=>patch({highCut:e.currentTarget.valueAsNumber})}/></label>
    </div>
    <div className="bd-spatial-faders bd-spatial-reverb-faders">
     {fader('Reverb Mix','spaceMix',0,100,1,'%')}
     {fader('Pre-delay','preDelay',0,250,1,'ms')}
     {fader('Decay','decay',.2,6,.05,'s')}
     {fader('Low RT','lowRatio',.35,1.8,.01,'×')}
     {fader('High RT','highRatio',.25,1.8,.01,'×')}
     {fader('Diffusion','diffusion',10,100,1,'%')}
     {fader('Reverb Damping','damping',850,14000,50,'Hz')}
     {fader('Mod Depth','modDepth',0,2,.05,'ms')}
    </div>
   </section>
  </div>
  <footer>
   <span>INPUT MUTE STOPS NEW ECHOES · WET MUTE LEAVES DRY SIGNAL</span>
   <meter aria-label="Channel level" min={0} max={1} value={live.peak}/><span>CHANNEL OUT</span>
  </footer>
 </section>
}
