import {FactoryPresetPicker} from './FactoryPresetPicker'
import {eqProBank} from './factory/EqProBank'
import {PresetControls} from './UserPresets'
import {useEffect,useMemo,useRef,useState} from 'react'
import type {AudioEngine} from './audio/AudioEngine'
import {defaultEQ,type EQBand} from './audio/Mixer'
const X=(f:number)=>Math.log(f/20)/Math.log(1000)*600
const F=(x:number)=>20*Math.pow(1000,x/600)
export function EQPanel({engine,id,bands,onChange,showPresets=true}:{engine:AudioEngine;id:string;bands:EQBand[];onChange:(b:EQBand[])=>void;showPresets?:boolean}){
 const [selected,select]=useState(1),[spectrum,setSpectrum]=useState<number[]>([])
 const activeDrag=useRef<number|null>(null)
 useEffect(()=>{const timer=window.setInterval(()=>setSpectrum(engine.spectrum(id)),100);return()=>clearInterval(timer)},[engine,id]);
 const response=useMemo(()=>engine.eqResponse(id,bands),[engine,id,bands]);
 const b=bands[selected]||defaultEQ()[selected];const patch=(p:Partial<EQBand>,index=selected)=>onChange(bands.map((v,i)=>i===index?{...v,...p}:v));
 return <section className="eq-pro"><header>BD EQ PRO <small>PARAMETRIC / 5 BAND</small></header><svg viewBox="0 0 600 220" role="img" aria-label="Frequency response and live spectrum" onPointerMove={e=>{
  if(activeDrag.current===null||!e.currentTarget.hasPointerCapture(e.pointerId))return
  const transform=e.currentTarget.getScreenCTM();if(!transform)return
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse());
  patch({frequency:Math.round(F(Math.max(0,Math.min(600,p.x)))),gain:Math.max(-18,Math.min(18,Math.round((110-p.y)/5*10)/10))},activeDrag.current)
 }} onLostPointerCapture={()=>{activeDrag.current=null}}>
 <rect width="600" height="220" fill="#141a1b"/>{[20,50,100,200,500,1000,2000,5000,10000,20000].map(f=><g key={f}><path d={`M${X(f)} 0V200`} stroke="#303b3b"/><text x={Math.min(575,X(f)+3)} y="214" fill="#8b9b95" fontSize="10">{f>=1000?f/1000+'k':f}</text></g>)}{[-18,-12,-6,0,6,12,18].map(g=><g key={g}><path d={`M0 ${110-g*5}H600`} stroke={g===0?'#65756d':'#303b3b'}/><text x="3" y={106-g*5} fontSize="9" fill="#8b9b95">{g}</text></g>)}
 {spectrum.length>0&&<path d={'M0 200 '+spectrum.map((v,i)=>`L${i/(spectrum.length-1)*600} ${200-Math.max(0,Math.min(1,(v+100)/100))*190}`).join(' ')+' L600 200Z'} fill="#437864" opacity=".45"/>}<path d={response.map((v,i)=>`${i?'L':'M'}${i/(response.length-1)*600} ${110-Math.max(-22,Math.min(22,v))*5}`).join(' ')} fill="none" stroke="#64e3a5" strokeWidth="2"/>{bands.map((v,i)=><circle key={i} cx={X(v.frequency)} cy={110-v.gain*5} r={i===selected?8:6} fill={v.enabled?'#64e3a5':'#68726e'} stroke="#101918" strokeWidth="2" onPointerDown={e=>{select(i);activeDrag.current=i;e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)}}/>)} </svg>
 <div className="eq-bands">{bands.map((v,i)=><button key={i} className={selected===i?'mix-on':''} onClick={()=>select(i)}>{i+1} · {v.type}</button>)}</div><div className="eq-controls"><button aria-label="Band enabled" aria-pressed={b.enabled} onClick={()=>patch({enabled:!b.enabled})}>{b.enabled?'ON':'OFF'}</button><select aria-label="Band filter type" value={b.type} onChange={e=>patch({type:e.target.value as EQBand['type']})}>{['peaking','lowshelf','highshelf','highpass','lowpass','notch'].map(t=><option key={t}>{t}</option>)}</select>{(['frequency','gain','q'] as const).map(k=><label key={k}>{k}<input type="number" min={k==='frequency'?20:k==='gain'?-18:.1} max={k==='frequency'?20000:k==='gain'?18:18} step={k==='frequency'?1:.1} value={b[k]} onChange={e=>{const v=+e.target.value;patch({[k]:Math.max(k==='frequency'?20:k==='gain'?-18:.1,Math.min(k==='frequency'?20000:18,v))})}}/></label>)}<button onClick={()=>onChange(defaultEQ())}>RESET</button></div>{showPresets&&<details><summary className="bd-factory-eq-summary">FACTORY EQ PRESETS · {eqProBank.length}</summary><FactoryPresetPicker label="BD EQ PRO" presets={eqProBank} onApply={p=>onChange(structuredClone(p.bands))}/></details>}{showPresets&&<details><summary>USER EQ PRESETS</summary><PresetControls label="EQ" capture={()=>({type:'eq',bands})} match={p=>p.type==='eq'} apply={p=>{if(p.type==='eq')onChange(structuredClone(p.bands))}}/></details>}</section>
}
