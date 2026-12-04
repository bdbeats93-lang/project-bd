import {FxRotary} from './FxRotary'
import {slotAddress} from './audio/Automation'
import {useEffect,useState,type CSSProperties} from 'react'
import {tuneSettings,type FXSlot} from './audio/Mixer'
import type {AudioEngine} from './audio/AudioEngine'
import type {TuneSettings,TuneReadout,TuneScale} from './audio/LiveTune'
import skull from './assets/inferno-skull.jpg'
import './inferno-fx.css'

export type PluginProps={slot:FXSlot;onChange:(s:FXSlot)=>void;engine:AudioEngine;channel:string;index:number}
const notes=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const scaleNames:Record<TuneScale,string>={major:'Major',minor:'Natural minor',harmonic:'Harmonic minor',dorian:'Dorian',pentMajor:'Major pentatonic',pentMinor:'Minor pentatonic',chromatic:'Chromatic',custom:'Custom'}
const presets=[
 {name:'PURE VOICE',help:'Natural singing; preserves vibrato and sustained inflection',amount:72,retune:48,humanize:64,vibrato:88,flex:8},
 {name:'DARK SOUL',help:'Melodic R&B and stacked doubles; use one voice per insert',amount:90,retune:24,humanize:49,vibrato:71,flex:4},
 {name:'MELODIC RAP',help:'Firm center on quick sung notes; leaves unpitched speech consonants alone',amount:92,retune:13,humanize:27,vibrato:46,flex:3},
 {name:'INFERNO HARD',help:'Fast, stylized pitch snapping',amount:100,retune:0,humanize:0,vibrato:0,flex:0}
]
const noteName=(m:number)=>{const n=Math.round(m);return notes[(n%12+12)%12]+(Math.floor(n/12)-1)}
const signed=(n:number)=>`${n>=0?'+':''}${n}`
const bounded=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))

function TuneGraph({history,pitch}:{history:(TuneReadout|null)[];pitch:TuneReadout|null}){
 const center=Math.round(pitch?.target??(history.slice().reverse().find(Boolean))?.target??60)
 const y=(n:number)=>94-bounded(n-center,-4,4)*21
 const path=(value:(p:TuneReadout)=>number)=>{
  let active=false
  return history.map((p,i)=>{if(!p){active=false;return ''}const cmd=active?'L':'M';active=true;return `${cmd}${(i+104-history.length)*9.15} ${y(value(p))}`}).join(' ')
 }
 return <svg className="inferno-trace" viewBox="0 0 1000 188" preserveAspectRatio="none" role="img" aria-label="Live pitch graph: input, target and estimated correction">
  {Array.from({length:9},(_,i)=><g key={i}><line x2="950" y1={10+i*21} y2={10+i*21} opacity={i===4?.65:.24}/><text x="960" y={14+i*21}>{noteName(center+4-i)}</text></g>)}
  {Array.from({length:13},(_,i)=><line key={i} x1={i*79} x2={i*79} y2="188" opacity=".23"/>)}
  <path className="inf-target" d={path(p=>p.target)}/><path className="inf-input" d={path(p=>p.input)}/><path className="inf-corrected" d={path(p=>p.input+p.correction)}/>
 </svg>
}

export function InfernoFX({slot,onChange,engine,channel,index}:PluginProps){
 const cfg=tuneSettings(slot)
 const defaults=tuneSettings({kind:'tune',enabled:true,amount:50})
 const [history,setHistory]=useState<(TuneReadout|null)[]>([]),[level,setLevel]=useState(0),[status,setStatus]=useState(engine.infernoStatus()),[demo,setDemo]=useState(false)
 useEffect(()=>{
  setHistory([])
  const tick=()=>{setStatus(engine.infernoStatus());setLevel(engine.channelPeak(channel));const p=slot.enabled?engine.slotPitch(channel,index):null;setHistory(old=>!p&&!old.some(Boolean)?old:[...old.slice(-103),p])}
  tick();const id=window.setInterval(tick,42);return()=>window.clearInterval(id)
 },[engine,channel,index,slot.enabled])
 const pitch=history.at(-1)??null
 const patch=(p:Partial<TuneSettings>)=>{const {key,amount,...opts}=p;onChange({...slot,...(key==null?{}:{key}),...(amount==null?{}:{amount}),tune:{...slot.tune,...opts}})}
 const dial=(label:string,k:'amount'|'retune'|'humanize'|'vibrato'|'flex'|'fine'|'reference',min:number,max:number,unit:string,title:string)=>{
  const fraction=(cfg[k]-min)/(max-min)
  return <label className="inferno-knob" title={title}><span>{label}</span><FxRotary aria-label={label} aria-valuetext={`${cfg[k]} ${unit}`} min={min} max={max} value={cfg[k]} onValue={v=>patch({[k]:v})} onDoubleClick={()=>patch({[k]:defaults[k]})} automation={slotAddress(channel,index,slot.kind,k,`INFERNO · ${channel} · ${label}`,min,max)}><span className="inferno-dial" aria-hidden="true" style={{'--arc':`${fraction*270}deg`,'--position':`${-135+fraction*270}deg`} as CSSProperties}><i/></span></FxRotary><output>{cfg[k]} {unit}</output></label>
 }
 const track=cfg.notes.toString(2).replaceAll('0','').length
 const deviation=pitch?Math.round((pitch.input-pitch.target)*100):0
 return <section className="inferno-pro inferno-thermal" data-thermal-family="pitch" aria-label="INFERNO plugin">
  <header className="inferno-banner">
   <div><small className="inferno-thermal-id">BD AUDIO LAB / INFERNO PACK</small><h2>INFERNO <span>PRO</span></h2></div>
   <div className="inferno-presets">{presets.map(({name,help,...p})=><button key={name} title={help} aria-pressed={Object.entries(p).every(([k,v])=>cfg[k as keyof TuneSettings]===v)} onClick={()=>patch(p)}>{name}</button>)}</div>
   <button className="inferno-power" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}><i/>{slot.enabled?'ACTIVE':'BYPASS'}</button>
  </header>
  <div className="inferno-main">
   <section className="inferno-card inferno-engine">
    <h3>TUNE ENGINE <small>{channel.toUpperCase()} / {String(index+1).padStart(2,'0')}</small></h3>
    <div className="inferno-monitor"><div className="inferno-note"><small>INPUT</small><b>{pitch?noteName(pitch.input):'—'}</b></div><div><div className="inferno-cents-label"><span>−100¢</span><output>{pitch?`${signed(deviation)}¢`:'—'}</output><span>+100¢</span></div><div className="inferno-cents"><i style={{left:`${(bounded(deviation,-100,100)+100)/2}%`,opacity:pitch?1:0}}/></div></div><div className="inferno-note"><small>TARGET</small><b>{pitch?noteName(pitch.target):'—'}</b></div></div>
    <div className="inferno-selects"><label>KEY<select aria-label="Key" value={cfg.key} disabled={cfg.scale==='custom'} onChange={e=>patch({key:+e.target.value})}>{notes.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label><label>SCALE<select aria-label="Scale" value={cfg.scale} onChange={e=>patch({scale:e.target.value as TuneScale,...(e.target.value==='custom'?{notes:cfg.notes}:{})})}>{Object.entries(scaleNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>VOICE<select aria-label="Voice range" value={cfg.range} onChange={e=>patch({range:e.target.value as TuneSettings['range']})}><option value="wide">Auto · Wide</option><option value="low">Low voice</option><option value="high">High voice</option></select></label></div>
    <h4>ALLOWED NOTES <span>{track} / 12</span></h4>
    <div className="inferno-keys">{notes.map((n,i)=><button type="button" aria-label={`Allow ${n}`} aria-pressed={!!(cfg.notes&(1<<i))} key={n} onClick={()=>patch({scale:'custom',notes:cfg.notes^(1<<i)})}>{n}</button>)}</div>
    <div className="inferno-knobs">{dial('RETUNE','retune',0,300,'ms','How quickly the pitch moves to its target')}{dial('HUMANIZE','humanize',0,100,'%','Ease correction on sustained notes')}{dial('VIBRATO','vibrato',0,100,'%','Preserve fast natural pitch movement')}{dial('FLEX','flex',0,65,'¢','Leave small deviations around the target alone')}</div>
   </section>
   <section className="inferno-card inferno-artwork">
    <img alt="" src={skull}/>
    <h3>INFERNO CORE <small>MONO PITCH</small></h3>
    <div className="inferno-core-knob">{dial('AMOUNT','amount',0,100,'%','How strongly pitch is corrected')}</div>
   </section>
   <section className="inferno-card inferno-tuning">
    <h3>VOCAL DETAIL <small>CALIBRATION</small></h3>
    <div className="inferno-knobs">{dial('REFERENCE A4','reference',415,466,'Hz','Match your instrumental’s tuning reference')}{dial('FINE OFFSET','fine',-50,50,'¢','Shift all target notes slightly up or down')}</div>
    <div className="inferno-telemetry"><span>TRACKING CONFIDENCE</span><output>{pitch?`${Math.round(pitch.confidence*100)}%`:'—'}</output><span>APPLIED CORRECTION</span><output>{pitch?`${signed(Math.round(pitch.correction*100))} ¢`:'—'}</output><span>POST-FADER PEAK</span><output>{level>0?`${Math.round(level*60-60)} dBFS`:'−∞ dBFS'}</output><meter min={0} max={1} value={level} aria-label="Post-fader peak"/></div>
   </section>
  </div>
  <section className="inferno-card inferno-graph">
   <h3>PITCH HISTORY <small><span>INPUT</span><span>TARGET</span><span>CORRECTED (EST.)</span></small></h3>
   <TuneGraph history={history} pitch={pitch}/>
   <div className="inferno-graphfoot"><small>{!slot.enabled?'Bypassed':status==='unavailable'?'AudioWorklet unavailable in this browser':!cfg.notes?'No target notes: correction off':pitch?'Tracking a single voice':'Unvoiced audio stays unpitched · use one voice per insert'}</small><button disabled={demo} onClick={()=>{setDemo(true);void engine.previewInferno(channel).catch(()=>{}).finally(()=>window.setTimeout(()=>setDemo(false),2500))}}>{demo?'AUDITIONING…':'▶ TEST SIGNAL'}</button></div>
  </section>
  <footer>SINGLE VOICE / MIXER INSERT <span>REAL-TIME AUDIO · WAV EXPORT</span></footer>
 </section>
}
