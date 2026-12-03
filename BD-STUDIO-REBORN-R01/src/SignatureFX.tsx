import {useEffect,useState,type CSSProperties,type ReactNode} from 'react'
import {EQPanel} from './EQPanel'
import {delaySeconds,slotEQ,type FXSlot,type FXKind} from './audio/Mixer'
import type {AudioEngine} from './audio/AudioEngine'
import type {TuneReadout} from './audio/LiveTune'
import './signature-r13.css'

const themes:Record<FXKind,[string,string,string]>={
 tune:['INFERNO','#ff894d','PITCH CORRECTION'],compressor:['TITAN','#ff7b77','DYNAMICS COMPRESSOR'],
 limiter:['GUARDIAN','#e9bc62','PEAK LIMITER'],reverb:['ETERNITY','#bd9cff','STEREO REVERB'],
 delay:['CHRONOS','#67e3f7','FEEDBACK DELAY'],eq:['SPECTRUM','#75e6a8','PARAMETRIC EQUALIZER'],
 filter:['VECTOR','#8cbbff','LOW PASS FILTER'],drive:['VOLCANO','#ff8540','SATURATION'],gain:['AMPLITUDE','#d2e3ed','UTILITY GAIN']
}
const notes=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const noteName=(midi:number)=>{ const n=Math.round(midi);return notes[(n%12+12)%12]+(Math.floor(n/12)-1)}
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
type Param='amount'|'speed'|'threshold'|'ratio'|'attack'|'release'|'knee'|'feedback'|'time'|'makeup'|'damping'|'decay'|'preDelay'
type Readouts={spectrum:number[];peak:number;reduction:number;pitch:TuneReadout|null;bpm:number}

function Emblem({kind}:{kind:FXKind}){
 const body:Partial<Record<FXKind,ReactNode>>={
  tune:<><path className="sig13-energy" d="M75 143Q39 125 59 89Q43 101 45 63Q60 78 73 59Q84 39 80 20Q107 44 108 70Q126 53 131 42Q139 71 127 92Q152 83 145 113Q138 141 109 155Z"/><path className="sig13-metal" d="M64 100Q64 72 96 72T128 100L123 113L117 116L116 133L108 145H84L76 133L75 116L69 113Z"/><path d="M74 99L88 104L87 113H77L74 109ZM118 99L104 104L105 113H115L118 109ZM96 111L89 124H103ZM83 131H109L108 137H84Z" fill="#160c0a" stroke="none"/><path d="M93 131V137M99 131V137" stroke="#a95737"/></>,
  compressor:<><path className="sig13-metal" d="M47 64L69 44H123L145 64V124L123 148H69L47 124Z"/><path d="M62 75L75 61H117L130 75V118L117 133H75L62 118Z"/><path className="sig13-energy" d="M72 91H87V116H105V91H120L96 72Z"/><path d="M72 122H120M57 69H61M131 69H135M57 126H61M131 126H135"/><circle cx="96" cy="96" r="65"/></>,
  reverb:<><g className="sig13-energy" transform="rotate(-27 96 96)">{[19,32,47,63].map(n=><ellipse key={n} cx="96" cy="96" rx={n} ry={n*.65}/>)}</g><ellipse cx="96" cy="96" rx="60" ry="65" strokeDasharray="2 7"/><path d="M96 51V141M51 96H141"/><circle className="sig13-metal" cx="96" cy="96" r="12"/></>,
  delay:<><circle cx="96" cy="96" r="66" strokeDasharray="1 9"/><circle className="sig13-metal" cx="96" cy="96" r="49"/><path d="M96 58V96L125 109M51 128L64 122M141 128L128 122M79 43L84 59M113 43L108 59"/><path className="sig13-energy" d="M31 102H54L67 92L80 108L94 78L108 112L121 98H161"/></>,
  eq:<><circle cx="96" cy="96" r="64" strokeDasharray="3 7"/><path className="sig13-energy" d="M44 120H62Q74 120 79 101L85 77Q91 52 102 73L116 103Q121 111 130 103L150 83"/><path d="M58 68V137M96 56V137M134 68V137M41 96H151M41 136H151"/></>
 }
 return <svg viewBox="0 0 192 192" aria-hidden="true" focusable="false" className="sig13-emblem-svg">
  <path d="M16 43V26H42M150 26H176V43M16 149V166H42M150 166H176V149" opacity=".55"/>
  <circle cx="96" cy="96" r="75" opacity=".25"/>{body[kind]??<path className="sig13-energy" d="M46 96H72L86 67L109 125L126 95H147"/>}
 </svg>
}

export function SignatureFX({slot,onChange,engine,channel,index}:{slot:FXSlot;onChange:(s:FXSlot)=>void;engine:AudioEngine;channel:string;index:number}){
 const [name,color,description]=themes[slot.kind]
 const dynamics=slot.kind==='compressor'||slot.kind==='limiter'
 const [live,setLive]=useState<Readouts>(()=>({spectrum:[],peak:0,reduction:0,pitch:null,bpm:engine.tempo()}))
 useEffect(()=>{
  const sample=()=>setLive({spectrum:engine.spectrum(channel),peak:engine.channelPeak(channel),reduction:engine.slotReduction(channel,index),pitch:engine.slotPitch(channel,index),bpm:engine.tempo()})
  sample();const interval=window.setInterval(sample,100);return()=>clearInterval(interval)
 },[engine,channel,index])
 const patch=(p:Partial<FXSlot>)=>onChange({...slot,...p})
 const knob=(label:string,key:Param,min:number,max:number,initial:number,unit:string,step=1)=>{
  const v=slot[key]??initial
  return <label className="sig13-knob" key={key}><span>{label}</span>
   <span className="sig13-dial" aria-hidden="true" style={{'--turn':`${clamp((v-min)/(max-min),0,1)*270}deg`,'--angle':`${-135+clamp((v-min)/(max-min),0,1)*270}deg`} as CSSProperties}/>
   <input aria-label={label} type="range" min={min} max={max} step={step} value={v} onChange={e=>patch({[key]:+e.target.value})}/>
   <output>{v}{unit&&(' '+unit)}</output>
  </label>
 }
 const threshold=slot.threshold??-slot.amount*.6,ratio=slot.ratio??(slot.kind==='limiter'?20:4)
 const knee=slot.knee??(slot.kind==='limiter'?0:20),makeup=slot.makeup??0
 const transfer=(db:number)=>{const offset=db-threshold;return db+makeup+(offset>=knee/2?offset*(1/ratio-1):offset>-knee/2?(1/ratio-1)*(offset+knee/2)**2/(2*knee):0)}
 const bpm=live.bpm
 const synced=slot.division??(slot.time==null ? .5 : 0)
 const delay=delaySeconds(slot,bpm)
 const pitch=slot.enabled?live.pitch:null
 const meter=dynamics?clamp(-live.reduction/30,0,1):live.peak
 return <section className={`signature-r13 sig13-${slot.kind}`} aria-label={`${name} plugin`} style={{'--sig13':color} as CSSProperties}>
  <header className="sig13-head"><div className="sig13-brand"><small>BD AUDIO LAB <span> / </span> SIGNATURE SERIES</small><h2>{name}</h2><p>{description}</p></div><div className="sig13-state"><span>INSERT {String(index+1).padStart(2,'0')} · {channel.toUpperCase()}</span><button aria-pressed={slot.enabled} onClick={()=>patch({enabled:!slot.enabled})}><i/>{slot.enabled?'ACTIVE':'BYPASS'}</button></div></header>
  {slot.kind==='eq'?<div className="sig13-eq"><EQPanel engine={engine} id={channel} bands={slotEQ(slot)} onChange={bands=>patch({bands})} /></div>:<>
   <div className="sig13-main">
    <div className="sig13-art"><Emblem kind={slot.kind}/><small>BD / {name}</small></div>
    <div className="sig13-display">
     <header><span>{dynamics?'TRANSFER CURVE':slot.kind==='tune'?'PITCH TRACKER':slot.kind==='delay'?'ECHO ENVELOPE':slot.kind==='reverb'?'ROOM ENVELOPE':'CHANNEL SPECTRUM'}</span><small>{dynamics||slot.kind==='delay'||slot.kind==='reverb'?'MODEL':'LIVE'}</small></header>
     {slot.kind==='tune'?<div className="sig13-pitch"><div><small>DETECTED</small><strong>{pitch?noteName(pitch.input):'—'}</strong></div><span aria-hidden="true">→</span><div><small>TARGET</small><strong>{pitch?noteName(pitch.target):'—'}</strong></div><output>{pitch?`${Math.round(pitch.correction*100)} cents correction`:'Waiting for mono input'}</output></div>:<svg className="sig13-plot" viewBox="0 0 320 128" role="img" aria-label={dynamics?'Compression transfer curve':slot.kind==='delay'?'Estimated echo envelope':slot.kind==='reverb'?'Room impulse envelope':'Live channel spectrum'}>
      {Array.from({length:9},(_,i)=><path className="sig13-grid" key={i} d={`M${i*40} 0v128 M0 ${i*16}h320`}/>)}
      {dynamics?<><path className="sig13-guide" d="M0 128L320 16"/><polyline className="sig13-line" points={Array.from({length:81},(_,i)=>`${i*4},${clamp(128-(transfer(i*.75-60)+60)*112/60,0,128)}`).join(' ')}/></>:slot.kind==='delay'?Array.from({length:12},(_,i)=>{
       const x=8+i*delay/Math.max(1.25,delay*5)*300,y=108-(i===0?1-slot.amount/100:slot.amount/100*((slot.feedback??25)/100)**(i-1))*96
       return x<=312?<path key={i} className="sig13-line" d={`M${x},108V${y}`}/>:null
      }):slot.kind==='reverb'?<polyline className="sig13-line" points={Array.from({length:81},(_,i)=>{const t=i/80*5.25-(slot.preDelay??0)/1000,f=t<0?1:clamp(t/(slot.decay??1.2),0,1);return `${i*4},${111-(1-f)**3*97*(slot.amount/100)}`}).join(' ')}/>:<polyline className="sig13-line" points={live.spectrum.map((v,i)=>`${i/Math.max(1,live.spectrum.length-1)*320},${128-clamp((v+100)/100,0,1)*128}`).join(' ')}/>}
     </svg>}
     <div className="sig13-meter-label"><span>{dynamics?'GAIN REDUCTION':'CHANNEL LEVEL'}</span>{dynamics&&<output aria-label="Gain reduction">{(slot.enabled?live.reduction:0).toFixed(1)} dB</output>}</div><div className="sig13-meter" aria-hidden="true"><i style={{width:`${(slot.enabled||!dynamics?meter:0)*100}%`}}/></div>
    </div>
   </div>
   <div className="sig13-controls">
    {slot.kind==='tune'&&<><label className="sig13-select">KEY<select aria-label="Key" value={slot.key??0} onChange={e=>patch({key:+e.target.value})}>{notes.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label><label className="sig13-select">SCALE<select aria-label="Scale" value={slot.minor?'minor':'major'} onChange={e=>patch({minor:e.target.value==='minor'})}><option value="major">Major</option><option value="minor">Minor</option></select></label>{knob('CORRECTION','amount',0,100,50,'%')}{knob('RETUNE','speed',0,100,70,'%')}</>}
    {dynamics&&<>{knob('THRESHOLD','threshold',-60,0,threshold,'dB')}{knob('RATIO','ratio',1,20,ratio,':1',.1)}{knob('ATTACK','attack',0,100,3,'ms')}{knob('RELEASE','release',10,1000,120,'ms')}{knob('KNEE','knee',0,40,knee,'dB')}{knob('MAKEUP','makeup',-12,18,0,'dB',.1)}</>}
    {slot.kind==='delay'&&<>{knob('MIX','amount',0,100,50,'%')}<label className="sig13-select">TIME MODE<select aria-label="Time mode" value={synced} onChange={e=>{const value=+e.target.value;patch(value?{division:value}:{division:0,time:slot.time??Math.round(delay*1000)})}}><option value={0}>Free</option><option value={.25}>1/16</option><option value={.5}>1/8</option><option value={.75}>Dotted 1/8</option><option value={1}>1/4</option><option value={1.5}>Dotted 1/4</option><option value={2}>1/2</option></select><output>{Math.round(delay*1000)} ms</output></label>{!synced&&knob('TIME','time',1,2000,250,'ms')}{knob('FEEDBACK','feedback',0,90,25,'%')}{knob('DAMPING','damping',500,20000,20000,'Hz',100)}</>}
    {slot.kind==='reverb'&&<>{knob('MIX','amount',0,100,50,'%')}{knob('DECAY','decay',.1,5,1.2,'s',.1)}{knob('PRE-DELAY','preDelay',0,250,0,'ms')}{knob('DAMPING','damping',500,20000,20000,'Hz',100)}</>}
    {['filter','drive','gain'].includes(slot.kind)&&knob('AMOUNT','amount',0,100,50,'%')}
   </div>
  </>}
  <footer><span>{slot.kind==='tune'?'MONOPHONIC LIVE ONLY · BYPASSED IN OFFLINE WAV EXPORT':'NATIVE WEB AUDIO PROCESSING'}</span><span>R13</span></footer>
 </section>
}
