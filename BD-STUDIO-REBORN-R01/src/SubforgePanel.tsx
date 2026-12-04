import {factoryInstrumentBank} from './factory/InstrumentBanks'
import {useEffect,useState,type CSSProperties} from 'react'
import {AudioLines,ChevronRight,Disc3,Plus,Play} from 'lucide-react'
import type {AudioEngine} from './audio/AudioEngine'
import {RotaryInput} from './RotaryInput'
import {ctl} from './audio/Automation'
import {bassValue,type BassKnob} from './audio/Subforge'
import type {VoiceSettings} from './audio/Instruments'
import {findTrapPatch,trapBank,type TrapPatch} from './audio/TrapBank'
import './subforge.css'

const collection=['All basses','Clean subs','Impact 808s','Textured bass'] as const
const bassBank=[...factoryInstrumentBank['BD 808 LAB'],...trapBank.filter(p=>p.group==='808 & Sub')]
const group=(patch:TrapPatch)=>patch.subforge??(patch.id==='glass-sub'?'Clean subs':'Impact 808s')
type Knob=keyof VoiceSettings
const macroControls=[
 ['cutoff','Filter',100,18000,100],['bassVibrato','Vibrato',0,50,1],['bassGate','Gate',0,1,.01],['drive','Drive',0,1,.01],['bassRoom','Room',0,.65,.01],['bassEcho','Echo',0,.65,.01],
] as const
const sections=[
 ['PITCH / FILTER', [['bassTune','Pitch',-24,24,1],['bassResonance','Resonance',0,14,.1]]],
 ['AMPLITUDE ENVELOPE', [['attack','Attack',.001,1,.001],['decay','Decay',.01,2,.01],['sustain','Sustain',0,1,.01],['release','Release',.01,2,.01]]],
] as const
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const units=(key:Knob,v:number)=>{
 if(key==='cutoff')return v>=1000?`${+(v/1000).toFixed(1)} kHz`:`${v} Hz`
 if(key==='bassVibrato')return v+' ct'
 if(key==='bassTune')return (v>0?'+':'')+v+' st'
 if(key==='bassResonance')return v.toFixed(1)+' dB'
 if(key==='attack'||key==='decay'||key==='release')return v>=1?v.toFixed(2)+' s':Math.round(v*1000)+' ms'
 return Math.round(v*100)+'%'
}
const wavePath=(values:number[])=>values.length?values.map((n,i)=>`${i?'L':'M'}${i/(values.length-1)*280} ${40-clamp(n*2.7,-1,1)*37}`).join(' '):'M0 40h280'
const spectrumPath=(values:number[])=>values.length?values.map((n,i)=>`${i/(values.length-1)*280},${78-clamp((n+95)/76,0,1)*74}`).join(' '):'0,78 280,78'
export function SubforgePanel({engine,target,settings,change,onPreset,onAudition,onAdd,onNote,channelName}:{engine:AudioEngine;target:string;settings:VoiceSettings;change:(p:Partial<VoiceSettings>)=>void;onPreset:(id:string)=>void;onAudition:()=>void;onAdd:()=>void;onNote:(pitch:number)=>void;channelName:string}){
 const [category,setCategory]=useState<typeof collection[number]>('All basses')
 const [filter,setFilter]=useState(''),[mode,setMode]=useState<'wave'|'spectrum'>('wave')
 const [frame,setFrame]=useState({wave:[] as number[],spectrum:[] as number[],peak:0})
 const chosen=findTrapPatch(settings.presetId),visible=bassBank.filter(p=>(category==='All basses'||group(p)===category)&&p.name.toLowerCase().includes(filter.trim().toLowerCase()))
 useEffect(()=>{
  let handle=0
  let last=0
  const render=(time:number)=>{
   if(time-last>46){
    last=time;setFrame({wave:mode==='wave'?engine.channelWaveform(target):[],spectrum:mode==='spectrum'?engine.spectrum(target):[],peak:engine.channelPeak(target)})
   }
   handle=requestAnimationFrame(render)
  }
  handle=requestAnimationFrame(render)
  return ()=>cancelAnimationFrame(handle)
 },[engine,target,mode])
 const value=(k:Knob)=>k.startsWith('bass')?bassValue(settings,k as BassKnob):Number(settings[k])||0
 const input=(key:Knob,name:string,min:number,max:number,step:number,macro:boolean)=>{
  const v=value(key),fill=(v-min)/(max-min)
  const control=<RotaryInput nativeDrag={macro} aria-label={macro?'Subforge '+name:name==='Pitch'?'Bass pitch semitones':'Subforge '+name}
   aria-valuetext={units(key,v)} min={min} max={max} step={step} value={v} onValue={n=>change({[key]:n})}
   automation={ctl(target,'voice:'+key,channelName+' · '+name,min,max,step)}/>
  return <label className={macro?'subforge-macro':'subforge-knob'} key={key}>
   <span>{name}</span>
   {macro?control:<span className="subforge-dial" title="Drag to turn · Shift for fine adjustment · Right-click to automate">
    <i aria-hidden="true" style={{'--arc':`${fill*270}deg`,'--angle':`${fill*270-135}deg`} as CSSProperties}/>
    {control}
   </span>}
   <output>{units(key,v)}</output>
  </label>
 }
 return <section className="subforge" aria-label="BD SUBFORGE Bass">
  <header className="subforge-top"><div><AudioLines size={17}/><span>BD <strong>SUBFORGE</strong></span><small>BASS INSTRUMENT</small></div><div><button onClick={onAudition} aria-label="Audition instrument preset"><Play size={11}/> Audition</button><button onClick={()=>{if(chosen)onPreset(chosen.id)}} disabled={!chosen}>Reset preset</button><button onClick={onAdd} disabled={!chosen} aria-label="Add preset as Rack instrument"><Plus size={12}/> Rack</button></div></header>
  <div className="subforge-grid">
   <aside className="subforge-library">
    <strong>BASS LIBRARY</strong>
    <div className="subforge-categories" aria-label="Bass preset categories">{collection.map(name=><button type="button" aria-pressed={category===name} key={name} onClick={()=>setCategory(name)}>{name}</button>)}</div>
    <label className="subforge-search">Find a preset<input placeholder="Search basses" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
    <div className="subforge-presets" aria-label="Bass presets">{visible.length?visible.map(p=><button type="button" key={p.id} aria-pressed={p.id===chosen?.id} onClick={()=>onPreset(p.id)}><ChevronRight size={11}/><span>{p.name}</span></button>):<small>No matching presets.</small>}</div>
    <div className="subforge-plate"><Disc3 size={27}/><span>BD AUDIO LAB</span><strong>LOW END VOL. 1</strong><small>ORIGINAL SYNTHESIS</small></div>
   </aside>
   <div className="subforge-work">
    <div className="subforge-top-deck">
     <section className="subforge-analysis" aria-label="Bass audio monitor">
      <header><span>ANALYSIS · LIVE</span><div><button aria-pressed={mode==='wave'} onClick={()=>setMode('wave')}>Wave</button><button aria-pressed={mode==='spectrum'} onClick={()=>setMode('spectrum')}>FFT</button></div></header>
      <svg viewBox="0 0 280 80" preserveAspectRatio="none" role="img" aria-label={mode==='wave'?'Live bass waveform':'Live bass spectrum'}><path className="subforge-gridlines" d="M0 20h280m-280 20h280m-280 20h280M40 0v80m40-80v80m40-80v80m40-80v80m40-80v80m40-80v80"/>{mode==='wave'?<path className="subforge-trace" d={wavePath(frame.wave)}/>:<polyline className="subforge-trace" points={spectrumPath(frame.spectrum)}/>}</svg>
      <meter min={0} max={1} value={frame.peak} aria-label="Bass channel peak"/>
      <strong>{chosen?.name??'Bass voice'}</strong><small>{chosen?.description}</small>
     </section>
     <section className="subforge-macros" aria-label="Bass macros"><header>MACROS</header><div>{macroControls.map(([key,name,min,max,step])=>input(key,name,min,max,step,true))}</div></section>
    </div>
    <div className="subforge-parameters">{sections.map(([title,knobs])=><section key={title}><header>{title}</header><div>{knobs.map(([key,name,min,max,step])=>input(key,name,min,max,step,false))}</div></section>)}</div>
    <div className="subforge-returns"><span><i data-active={value('bassEcho')>0}/> ECHO · 190 ms / 29% FB</span><span><i data-active={value('bassRoom')>0}/> ROOM · 730 ms</span><span>FX SENDS HP 155 Hz</span></div>
    <div className="subforge-keys" aria-label="Bass audition keyboard">{Array.from({length:13},(_,i)=><button type="button" className={[1,3,6,8,10].includes(i)?'dark':''} key={i} onClick={()=>onNote(48+i)} aria-label={'Audition bass '+['C3','C♯3','D3','D♯3','E3','F3','F♯3','G3','G♯3','A3','A♯3','B3','C4'][i]}>{['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'][i]}</button>)}</div>
   </div>
  </div>
 </section>
}
