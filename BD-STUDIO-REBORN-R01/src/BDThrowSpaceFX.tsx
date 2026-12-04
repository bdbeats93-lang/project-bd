import {useEffect,useState,type CSSProperties} from 'react'
import {defaultInfernoSpatial,infernoDelay,infernoSpatialSettings,type InfernoSpatialSettings as Settings} from './audio/InfernoSpatial'
import type {PluginProps} from './InfernoFX'
import './bd-throw-space-fx.css'

type NumberKey={ [K in keyof Settings]: Settings[K] extends number?K:never }[keyof Settings]
type Fader={label:string;key:NumberKey;min:number;max:number;step:number;unit:string}
const echo: Fader[]=[
 {label:'Echo mix',key:'throwMix',min:0,max:100,step:1,unit:'%'},
 {label:'Echo time',key:'throwMs',min:10,max:2200,step:1,unit:'ms'},
 {label:'Feedback',key:'feedback',min:0,max:86,step:1,unit:'%'},
 {label:'Echo damping',key:'throwDamp',min:500,max:18000,step:50,unit:'Hz'},
]
const room: Fader[]=[
 {label:'Room mix',key:'spaceMix',min:0,max:100,step:1,unit:'%'},
 {label:'Pre-delay',key:'preDelay',min:0,max:250,step:1,unit:'ms'},
 {label:'Decay',key:'decay',min:.2,max:6,step:.05,unit:'s'},
 {label:'Diffusion',key:'diffusion',min:10,max:100,step:1,unit:'%'},
]
const divisions=[[0,'Free time'],[.25,'1/16'],[.5,'1/8'],[.75,'1/8 dotted'],[1,'1/4'],[1.5,'1/4 dotted'],[2,'1/2']] as const
const presets:Record<string,Settings>={
 'Rack Default':defaultInfernoSpatial,
 'Vocal Night':{...defaultInfernoSpatial,throwMix:14,throwDivision:1,feedback:42,spaceMix:28,preDelay:46,decay:2.8,highRatio:.57},
 'Short Drum Room':{...defaultInfernoSpatial,throwOn:false,throwMix:0,spaceMix:19,preDelay:9,decay:.65,diffusion:60,lowCut:148},
 'Quarter Throw':{...defaultInfernoSpatial,throwMix:32,throwDivision:1,feedback:46,spaceOn:false,spaceMix:0},
}
function reading(value:number,unit:string){
 return unit==='Hz'&&value>=1000?`${+(value/1000).toFixed(2)} kHz`:`${+value.toFixed(2)}${unit==='%'?'':' '}${unit}`
}
const segments=['M3 1h8l1 1-1 1H3L2 2Z','M12 3l1 1v7l-1 1-1-1V4Z','M12 14l1 1v7l-1 1-1-1v-7Z','M3 23h8l1 1-1 1H3l-1-1Z','M2 14l1 1v7l-1 1-1-1v-7Z','M2 3l1 1v7l-1 1-1-1V4Z','M3 12h8l1 1-1 1H3l-1-1Z']
const digitSegments=['012345','12','01643','01623','5612','05623','056234','012','0123456','012356']
function Digital({text,unit}:{text:string;unit:string}){
 const w=Array.from(text).reduce((sum,c)=>sum+(c==='.'?5:15),0)
 let cursor=0
 return <b className="bd-ts-digital" aria-label={text+' '+unit} role="img">
  <svg aria-hidden="true" viewBox={`0 0 ${w} 26`} style={{width:w/2+'px'}}>
   {Array.from(text,(c,i)=>{
    const x=cursor;cursor+=c==='.'?5:15
    return c==='.'?<circle key={i} cx={x+2} cy={24} r={1.4}/>:<g key={i} transform={`translate(${x} 0)`}>
     {segments.map((path,j)=><path key={j} opacity={digitSegments[+c]?.includes(String(j))?1:.13} d={path}/>)}
    </g>
   })}
  </svg><em>{unit}</em>
 </b>
}
export function BDThrowSpaceFX({slot,onChange,engine,channel,index}:PluginProps){
 const value=infernoSpatialSettings(slot.infernoSpatial)
 const [live,setLive]=useState(()=>({tempo:engine.tempo(),peak:0}))
 const bank=Object.entries(presets).find(([,preset])=>Object.keys(preset).every(k=>preset[k as keyof Settings]===value[k as keyof Settings]))?.[0]??'Custom'
 useEffect(()=>{
  const tick=()=>setLive({tempo:engine.tempo(),peak:engine.channelPeak(channel)})
  tick();const id=window.setInterval(tick,120);return()=>window.clearInterval(id)
 },[engine,channel])
 const patch=(part:Partial<Settings>)=>onChange({...slot,infernoSpatial:{...value,...part}})
 const selectPreset=(name:string)=>{if(Object.hasOwn(presets,name)){onChange({...slot,infernoSpatial:{...presets[name]}})}}
 const effectiveDelay=Math.round(infernoDelay(value,live.tempo)*1000)
 const slider=({label,key,min,max,step,unit}:Fader,i:number,letters:boolean)=>{
  const synced=key==='throwMs'&&value.throwDivision!==0
  const n=synced?effectiveDelay:value[key],text=reading(n,unit)
  return <label className="bd-ts-strip" key={key}>
    <output>{text}</output><span>{label}</span>
    <div className="bd-ts-scale">
     <i aria-hidden="true"/><input type="range" min={min} max={max} step={step} value={n} disabled={synced} aria-label={label} aria-valuetext={text+(synced?' (tempo sync)':'')} onChange={e=>patch({[key]:e.currentTarget.valueAsNumber})}/>
     <aside aria-hidden="true">MAX<br/>·<br/>·<br/>MID<br/>·<br/>·<br/>MIN</aside>
    </div>
    <b>{letters?'ABCD'[i]:i+1}</b>
  </label>
 }
 const monitor=Array.from({length:10},(_,i)=><i key={i} data-lit={i<Math.ceil(Math.sqrt(Math.max(0,live.peak))*10)} style={{'--led':i>7?'#ef7851':i>5?'#e1ba64':'#8ba69a'} as CSSProperties}/>)
 return <section className="bd-ts" aria-label="BD Throw Space hardware rack">
   <header className="bd-ts-bar">
    <strong>BD <span>AUDIO HARDWARE</span></strong>
    <label>PROGRAM <select aria-label="Throw Space preset" value={bank} onChange={e=>selectPreset(e.currentTarget.value)}><option value="Custom">Custom</option>{Object.keys(presets).map(n=><option key={n}>{n}</option>)}</select></label>
    <button type="button" aria-label="Reset rack" onClick={()=>selectPreset('Rack Default')}>RESET</button>
    <button type="button" aria-label="Enable rack" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button>
   </header>
   <div className="bd-ts-deck">
    <aside className="bd-ts-side bd-ts-route">
     <strong>ROUTING</strong><small>INSERT {String(index+1).padStart(2,'0')}</small>
     <button type="button" aria-pressed={value.killInput} onClick={()=>patch({killInput:!value.killInput})}>MUTE<br/>SEND</button>
     <small>{value.killInput?'SEND CUT':'SEND OPEN'}</small>
     <button type="button" aria-pressed={value.killWet} onClick={()=>patch({killWet:!value.killWet})}>MUTE<br/>WET</button>
     <small>{value.killWet?'DRY ONLY':'WET OPEN'}</small>
    </aside>
    <section className="bd-ts-module bd-ts-blue" aria-label="Throw delay">
     <div className="bd-ts-display">
      <header><span>01</span><strong>THROW</strong><button type="button" aria-pressed={value.throwOn} aria-label="Enable Throw delay" onClick={()=>patch({throwOn:!value.throwOn})}>{value.throwOn?'ON':'OFF'}</button></header>
      <div className="bd-ts-display-grid"><div>DELAY TIME<Digital text={String(effectiveDelay)} unit="ms"/></div><div>FEEDBACK<Digital text={String(value.feedback)} unit="%"/></div></div>
      <div className="bd-ts-display-options">
       <label>SYNC <select aria-label="Echo tempo division" value={divisions.some(([n])=>n===value.throwDivision)?value.throwDivision:0} onChange={e=>{const n=+e.currentTarget.value;patch(n?{throwDivision:n}:{throwDivision:0,throwMs:effectiveDelay})}}>{divisions.map(([n,s])=><option key={n} value={n}>{s}</option>)}</select></label>
       <button type="button" aria-label="Stereo ping pong" aria-pressed={value.pingPong} onClick={()=>patch({pingPong:!value.pingPong})}>PING PONG</button>
      </div>
     </div>
     <div className="bd-ts-faders">{echo.map((f,i)=>slider(f,i,false))}</div>
    </section>
    <section className="bd-ts-module bd-ts-red" aria-label="Space reverb">
     <div className="bd-ts-display">
      <header><span>02</span><strong>SPACE</strong><button type="button" aria-pressed={value.spaceOn} aria-label="Enable Space reverb" onClick={()=>patch({spaceOn:!value.spaceOn})}>{value.spaceOn?'ON':'OFF'}</button></header>
      <div className="bd-ts-display-grid"><div>PRE-DELAY<Digital text={String(value.preDelay)} unit="ms"/></div><div>DECAY RT60<Digital text={value.decay.toFixed(2)} unit="s"/></div></div>
      <div className="bd-ts-display-options">
       <label>RT LOW <input type="number" aria-label="Low decay multiplier" min={.35} max={1.8} step={.01} value={value.lowRatio} onChange={e=>{if(Number.isFinite(e.currentTarget.valueAsNumber))patch({lowRatio:e.currentTarget.valueAsNumber})}}/></label>
       <label>RT HIGH <input type="number" aria-label="High decay multiplier" min={.25} max={1.8} step={.01} value={value.highRatio} onChange={e=>{if(Number.isFinite(e.currentTarget.valueAsNumber))patch({highRatio:e.currentTarget.valueAsNumber})}}/></label>
      </div>
     </div>
     <div className="bd-ts-faders">{room.map((f,i)=>slider(f,i,true))}</div>
    </section>
    <aside className="bd-ts-side bd-ts-monitor">
     <strong>OUT</strong><small>CHANNEL</small>
     <div className="bd-ts-leds" role="meter" aria-label="Mixer channel peak" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1,Math.max(0,live.peak))*100)}>{monitor}</div>
     <small>{channel.toUpperCase()}</small>
    </aside>
   </div>
   <footer>BD SIGNAL SYSTEMS <span>THROW / SPACE · DUAL ENGINE RACK</span> NATIVE FX</footer>
 </section>
}
