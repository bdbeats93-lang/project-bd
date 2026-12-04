import {FxRotary} from './FxRotary'
import {slotAddress} from './audio/Automation'
import {useEffect,useState,useMemo,useId,type CSSProperties} from 'react'
import {beatShape,defaultBeatDrive,type BeatDriveOptions,type BeatMode} from './audio/BeatDrive'
import type {AudioEngine} from './audio/AudioEngine'
import type {FXSlot} from './audio/Mixer'
import './beat-fx.css'

const presets=[['Original',50,defaultBeatDrive],['Drum punch',72,{mode:'punch',mix:72,tone:14000,output:0}],['808 grit',65,{mode:'grit',mix:50,tone:4100,output:-1}],['Warm parallel',80,{mode:'classic',mix:38,tone:8600,output:-2}]] as const
const modes:Record<BeatMode,string>={classic:'Classic',punch:'Punch',grit:'Grit'}
const dots=Array.from({length:164},(_,i)=>{const a=i*.54+jitter(i)*.35,r=3+i*.55+jitter(i*7)*10;return [150+Math.cos(a)*r,150+Math.sin(a)*r*.77,.4+jitter(i*5)*1.5,.18+jitter(i+3)*.65]})
function jitter(seed:number){return ((Math.sin(seed*.781+42)*43243)%1+1)%1}
const curve=(drive:number,opts:BeatDriveOptions)=>Array.from({length:81},(_,i)=>{const x=i/40-1,p=beatShape(x,drive,opts.mode)*opts.mix/100+x*(1-opts.mix/100);return `${i?'L':'M'}${i*3} ${40-Math.max(-1,Math.min(1,p*10**(opts.output/20)))*35}`}).join(' ')

export function BeatFX({slot,onChange,engine,channel,index}:{slot:FXSlot;onChange:(slot:FXSlot)=>void;engine:AudioEngine;channel:string;index:number}){
 const options=slot.beatDrive??defaultBeatDrive
 const coreId="magma-"+useId().replace(/[^a-zA-Z0-9_-]/g,"")
 const [peak,setPeak]=useState(0)
 useEffect(()=>{const t=window.setInterval(()=>setPeak(engine.channelPeak(channel)),100);return()=>clearInterval(t)},[engine,channel])
 const transfer=useMemo(()=>curve(slot.amount,options),[slot.amount,options])
 const update=(patch:Partial<BeatDriveOptions>)=>onChange({...slot,beatDrive:{...options,...patch}})
 const preset=presets.find(([_,drive,v])=>drive===slot.amount&&Object.entries(v).every(([k,n])=>n===options[k as keyof BeatDriveOptions]))?.[0]??'Custom'
 const controls=[
  ['Drive',slot.amount,0,100,1,'%',(v:number)=>onChange({...slot,amount:v})],
  ['Blend',options.mix,0,100,1,'%',(v:number)=>update({mix:v})],
  ['Tone',options.tone,200,20000,100,' Hz',(v:number)=>update({tone:v})],
  ['Output',options.output,-18,12,.1,' dB',(v:number)=>update({output:v})],
 ] as const
 return <section className="volcano-r13" aria-label="VOLCANO plugin">
  <header className="volcano-header"><div><small>BD AUDIO LAB / VOLCANIC SERIES</small><h2>VOLCANO</h2><p>PARALLEL BEAT SATURATOR</p></div><div className="volcano-header-actions"><label>Preset<select aria-label="Volcano preset" value={preset} onChange={e=>{const p=presets.find(([name])=>name===e.target.value);if(p)onChange({...slot,amount:p[1],beatDrive:{...p[2]}})}}>{preset==='Custom'&&<option>Custom</option>}{presets.map(([n])=><option key={n}>{n}</option>)}</select></label><button aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button></div></header>
  <div className="volcano-body">
   <div className="volcano-core" aria-hidden="true"><div className="volcano-lens"><svg viewBox="0 0 300 300" focusable="false"><defs><radialGradient id={coreId}><stop stopColor="#fffed1"/><stop offset=".15" stopColor="#ffba52"/><stop offset=".6" stopColor="#c14d17" stopOpacity=".35"/><stop offset="1" stopColor="#c14d17" stopOpacity="0"/></radialGradient></defs><circle cx="150" cy="150" r="52" fill={`url(#${coreId})`}/>{dots.map(([x,y,r,o],i)=><circle key={i} cx={x} cy={y} r={r} opacity={o} fill={i%8===0?'#ffe9b2':'#ff9b43'}/>)}</svg></div><span>MAGMA CORE</span></div>
   <div className="volcano-options">
    <div className="volcano-modes" role="group" aria-label="Saturation mode">{(Object.keys(modes) as BeatMode[]).map(mode=><button type="button" aria-pressed={options.mode===mode} key={mode} onClick={()=>update({mode})}>{modes[mode]}</button>)}</div>
    <div className="volcano-knobs">{controls.map(([label,value,min,max,step,unit,apply])=><label key={label}><FxRotary aria-label={label} aria-valuetext={`${value}${unit}`} min={min} max={max} step={step} resetValue={label==='Drive'?50:label==='Blend'?defaultBeatDrive.mix:label==='Tone'?defaultBeatDrive.tone:defaultBeatDrive.output} value={value} onValue={apply} automation={label==='Drive'?undefined:slotAddress(channel,index,slot.kind,label==='Blend'?'mix':label.toLowerCase(),`VOLCANO · ${channel} · ${label}`,min,max,step)}><span className="volcano-dial" aria-hidden="true" style={{'--arc':`${(value-min)/(max-min)*270}deg`,'--pointer':`${(value-min)/(max-min)*270-135}deg`} as CSSProperties}/></FxRotary><span>{label}</span><output>{value}{unit}</output></label>)}</div>
    <div className="volcano-monitor"><div><small>TRANSFER · MODEL</small><svg viewBox="0 0 240 80" role="img" aria-label="Saturator transfer curve"><path className="volcano-grid" d="M0 40h240M120 0v80M0 75 240 5"/><path className="volcano-curve" d={transfer}/></svg></div><div className="volcano-meter"><small>CHANNEL · LIVE</small><div aria-hidden="true"><i style={{width:`${peak*100}%`}}/></div></div></div>
   </div>
  </div>
  <footer>INSERT {String(index+1).padStart(2,'0')} · {channel.toUpperCase()} <span>SIGNATURE BEAT FX</span></footer>
 </section>
}
