import {Crosshair,Radio,ScanLine} from 'lucide-react'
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

type AutoReadout={state:'learning'|'locked';key:number|null;scale:'major'|'minor'|null;notes:number;confidence:number}
type AutoConfig=TuneSettings&{autoKey?:boolean}
type AutoEngine=AudioEngine&{infernoAutoKey?:(channel:string,index:number)=>AutoReadout|null;resetInfernoAutoKey?:(channel:string,index:number)=>void}
const onRing=(radius:number,degrees:number)=>{
 const a=degrees*Math.PI/180
 return [100+radius*Math.sin(a),100-radius*Math.cos(a)] as const
}
function PitchReactor({pitch,level,deviation}:{pitch:TuneReadout|null;level:number;deviation:number}){
 const confidence=pitch?bounded(pitch.confidence,0,1):0
 const [x,y]=onRing(72,bounded(deviation,-100,100)*1.24)
 return <figure className="inferno-reactor" aria-label="Live pitch reactor">
  <img className="reactor-emblem" alt="" src={skull}/>
  <svg viewBox="0 0 200 200" role="img" aria-label="Pitch deviation marker and tracking confidence ring">
   <path className="reactor-corners" d="M37 9H11v24m152-24h26v24M11 167v24h26m152-24v24h-26"/>
   <path className="reactor-frame" d="M48 13H152L188 48V152L152 187H48L13 152V48Z"/>
   <circle className="reactor-guide" cx={100} cy={100} r={58} pathLength={100}/>
   <circle className="reactor-confidence" cx={100} cy={100} r={58} pathLength={100} strokeDasharray={`${confidence*100} 100`} transform="rotate(-90 100 100)"/>
   {[...Array(21)].map((_,i)=>{const a=(i-10)*12.4,[x1,y1]=onRing(i%5===0?78:84,a),[x2,y2]=onRing(89,a);return <line key={i} className={i===10?'reactor-zero':'reactor-tick'} x1={x1} y1={y1} x2={x2} y2={y2}/>})}
   <path className="reactor-cross" d="M56 100H65M135 100H144M100 56V65M100 135V144"/>
   {pitch&&<circle className="reactor-marker" cx={x} cy={y} r={4}/>}
  </svg>
  <div className="reactor-core">
   <small>{pitch?'TARGET PITCH':'STANDBY'}</small><output data-pitch-target>{pitch?noteName(pitch.target):'—'}</output>
   <span>{pitch?`${signed(deviation)}¢`:'NO PITCH LOCK'}</span>
  </div>
  <figcaption><span>CONF <b>{pitch?Math.round(confidence*100)+'%':'—'}</b></span><meter min={0} max={1} value={level} aria-label="Post-fader peak"/><span>PEAK <b>{level>0?Math.round(level*60-60)+' dBFS':'−∞'}</b></span></figcaption>
 </figure>
}

export function InfernoFX({slot,onChange,engine,channel,index}:PluginProps){
 const autoEngine=engine as AutoEngine
 const cfg=tuneSettings(slot) as AutoConfig
 const defaults=tuneSettings({kind:'tune',enabled:true,amount:50})
 const [autoKey,setAutoKey]=useState<AutoReadout|null>(null)
 const [history,setHistory]=useState<(TuneReadout|null)[]>([]),[level,setLevel]=useState(0),[status,setStatus]=useState(engine.infernoStatus()),[demo,setDemo]=useState(false)
 useEffect(()=>{
  setHistory([])
  const tick=()=>{setStatus(engine.infernoStatus());setLevel(engine.channelPeak(channel));setAutoKey(cfg.autoKey?autoEngine.infernoAutoKey?.(channel,index)??null:null);const p=slot.enabled?engine.slotPitch(channel,index):null;setHistory(old=>!p&&!old.some(Boolean)?old:[...old.slice(-103),p])}
  tick();const id=window.setInterval(tick,42);return()=>window.clearInterval(id)
 },[engine,channel,index,slot.enabled,cfg.autoKey,autoEngine])
 const pitch=history.at(-1)??null
 const patch=(p:Partial<AutoConfig>)=>{const {key,amount,...opts}=p;onChange({...slot,...(key==null?{}:{key}),...(amount==null?{}:{amount}),tune:{...slot.tune,...opts}})}
 const dial=(label:string,k:'amount'|'retune'|'humanize'|'vibrato'|'flex'|'fine'|'reference',min:number,max:number,unit:string,title:string)=>{
  const fraction=(cfg[k]-min)/(max-min)
  return <label className="inferno-knob" title={title}><span>{label}</span><FxRotary aria-label={label} aria-valuetext={`${cfg[k]} ${unit}`} min={min} max={max} value={cfg[k]} onValue={v=>patch({[k]:v})} resetValue={defaults[k]} automation={slotAddress(channel,index,slot.kind,k,`INFERNO · ${channel} · ${label}`,min,max)}><span className="inferno-dial" aria-hidden="true" style={{'--arc':`${fraction*270}deg`,'--position':`${-135+fraction*270}deg`} as CSSProperties}><i/></span></FxRotary><output>{cfg[k]} {unit}</output></label>
 }
 const projectedNotes=cfg.autoKey?(autoKey?.state==='locked'?autoKey.notes:4095):cfg.notes
 const track=projectedNotes.toString(2).replaceAll('0','').length
 const deviation=pitch?Math.round((pitch.input-pitch.target)*100):0
 return <section className="inferno-pro inferno-thermal inferno-machine inferno-machine-tuner" data-thermal-family="pitch" aria-label="INFERNO plugin">
  <header className="machine-mast">
   <div className="machine-id"><Crosshair size={19} aria-hidden="true"/><div><small>BD AUDIO LAB / PITCH PROCESSOR</small><h2>INFERNO <span>PRO</span></h2></div></div>
   <div className="machine-route"><span>INPUT</span><i/><span className="machine-route-selected">PITCH CORE</span><i/><span>OUTPUT</span></div>
   <button className="inferno-power" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}><i/>{slot.enabled?'ACTIVE':'BYPASS'}</button>
  </header>
  <div className="machine-tuner-assembly">
   <aside className="machine-tuner-rail">
    <div className="machine-caption"><Radio size={12}/> DESTINATION <b>{channel.toUpperCase()} / {String(index+1).padStart(2,'0')}</b></div>
    {typeof autoEngine.infernoAutoKey==='function'&&<div className="machine-mode">
     <div role="group" aria-label="Pitch mode"><button aria-pressed={!cfg.autoKey} onClick={()=>patch({autoKey:false})}>MANUAL</button><button aria-pressed={!!cfg.autoKey} onClick={()=>patch({autoKey:true})}>AUTO KEY</button></div>
     {cfg.autoKey&&<div><small role="status">{autoKey?.state==='locked'&&autoKey.key!==null?`${notes[autoKey.key]} ${autoKey.scale==='minor'?'Minor':'Major'} · ${Math.round(autoKey.confidence*100)}% match`:'Listening · Chromatic'}</small><button onClick={()=>{autoEngine.resetInfernoAutoKey?.(channel,index);setAutoKey(null)}}>Relearn</button></div>}
    </div>}
    <div className="machine-tuner-selects">
     <label>KEY<select aria-label="Key" value={cfg.key} disabled={cfg.autoKey||cfg.scale==='custom'} onChange={e=>patch({key:+e.target.value})}>{notes.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label>
     <label>SCALE<select aria-label="Scale" value={cfg.scale} disabled={cfg.autoKey} onChange={e=>patch({scale:e.target.value as TuneScale,...(e.target.value==='custom'?{notes:cfg.notes}:{})})}>{Object.entries(scaleNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
     <label>VOICE<select aria-label="Voice range" value={cfg.range} onChange={e=>patch({range:e.target.value as TuneSettings['range']})}><option value="wide">Auto · Wide</option><option value="low">Low voice</option><option value="high">High voice</option></select></label>
    </div>
    <div className="machine-caption">PERFORMANCE MODES</div>
    <div className="machine-tuner-presets">{presets.map(({name,help,...p})=><button key={name} title={help} aria-pressed={Object.entries(p).every(([k,v])=>cfg[k as keyof TuneSettings]===v)} onClick={()=>patch(p)}>{name}</button>)}</div>
   </aside>
   <div className="machine-tuner-visual">
    <PitchReactor pitch={pitch} deviation={deviation} level={level}/>
    <div className="machine-trace">
     <div className="machine-caption"><ScanLine size={12}/> TRAJECTORY <b>INPUT · TARGET · EST. CORRECTION</b></div>
     <TuneGraph history={history} pitch={pitch}/>
     <div className="machine-trace-meta"><span>INPUT <b>{pitch?noteName(pitch.input):'—'}</b></span><span>SHIFT <b>{pitch?`${signed(Math.round(pitch.correction*100))}¢`:'—'}</b></span>
      <button disabled={demo} onClick={()=>{setDemo(true);void engine.previewInferno(channel).catch(()=>{}).finally(()=>window.setTimeout(()=>setDemo(false),2500))}}>{demo?'AUDITIONING…':'▶ TEST SIGNAL'}</button>
     </div>
    </div>
   </div>
  </div>
  <div className="machine-note-rail"><div className="machine-caption">TARGET NOTES <b>{track} / 12</b></div><div className="inferno-keys">{notes.map((n,i)=><button type="button" aria-label={`Allow ${n}`} disabled={cfg.autoKey} aria-pressed={!!(projectedNotes&(1<<i))} key={n} onClick={()=>patch({scale:'custom',notes:cfg.notes^(1<<i)})}>{n}</button>)}</div></div>
  <div className="machine-correction">
   <div className="machine-drive"><span>CORE DRIVE</span>{dial('AMOUNT','amount',0,100,'%','How strongly pitch is corrected')}</div>
   <div className="machine-drive-strip">
    {dial('RETUNE','retune',0,300,'ms','How quickly the pitch moves to its target')}{dial('HUMANIZE','humanize',0,100,'%','Ease correction on sustained notes')}{dial('VIBRATO','vibrato',0,100,'%','Preserve fast natural pitch movement')}{dial('FLEX','flex',0,65,'¢','Leave small deviations around the target alone')}{dial('REFERENCE A4','reference',415,466,'Hz','Match your instrumental’s tuning reference')}{dial('FINE OFFSET','fine',-50,50,'¢','Shift all target notes slightly up or down')}
   </div>
  </div>
  <footer className="machine-status"><img alt="" src={skull}/><span>{!slot.enabled?'BYPASSED':status==='unavailable'?'AudioWorklet unavailable':!projectedNotes?'NO TARGET NOTES · CORRECTION OFF':pitch?'TRACKING ONE VOICE':'WAITING FOR PITCHED INPUT'}</span><b>MONOPHONIC · WAV EXPORT</b></footer>
 </section>
}
