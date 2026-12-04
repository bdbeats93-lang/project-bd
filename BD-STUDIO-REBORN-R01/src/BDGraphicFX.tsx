import {useEffect,useMemo,useRef,useState} from 'react'
import {Link2,Unlink2} from 'lucide-react'
import type {AudioEngine} from './audio/AudioEngine'
import type {FXSlot} from './audio/Mixer'
import {bdGraphicCenters,bdGraphicPositions,bdGraphicResponse,normalizeBDGraphic,type BDGraphicSettings,type BDGraphicSide,type BDGraphicTelemetry} from './audio/BDGraphic'
import {RotaryInput} from './RotaryInput'
import './bd-graphic-fx.css'

type Side='left'|'right'
const sideNames={left:'Left',right:'Right'}
const axis=[25,50,100,200,400,800,1600,3150,6300,12500,20000]
const labelHz=(hz:number)=>hz>=1000?(hz/1000).toString().replace('.', 'k')+(hz%1000?'':'k'):String(hz===31.5?31:hz)
const signed=(n:number)=>n>0?'+'+n.toFixed(1):n.toFixed(1)
const xPos=(hz:number)=>900*Math.log(hz/20)/Math.log(1000)
const trace=(vals:number[],lower:number,upper:number)=>vals.map((v,i)=>
 (i?'L':'M')+xPos(bdGraphicPositions[i]).toFixed(1)+' '+(184*(1-(Math.max(lower,Math.min(upper,v))-lower)/(upper-lower))).toFixed(1)
 ).join(' ')
function StereoMeter({label,levels}:{label:string;levels:[number,number]}) {
 return <div className="bd-geq-meter"><small>{label}</small><div>
  {levels.map((level,i)=>{const db=20*Math.log10(Math.max(level,.0001)),pct=Math.max(0,Math.min(100,(db+80)/80*100))
   return <meter key={i} min={0} max={100} value={pct} aria-label={label+' '+(i?'right':'left')} title={db<=-80?'Silence':db.toFixed(1)+' dBFS'}/>})}
 </div><span aria-hidden="true"><i>0</i><i>−20</i><i>−40</i><i>−80</i></span></div>
}
function Analyzer({engine,channel,index,left,right,bypass,showFFT,difference}:{engine?:AudioEngine;channel?:string;index?:number;left:number[];right:number[];bypass:boolean;showFFT:boolean;difference:boolean}) {
 const [readout,setReadout]=useState<BDGraphicTelemetry|null>(null)
 useEffect(()=>{
  if(!engine||channel===undefined||index===undefined||bypass){setReadout(null);return}
  const tick=()=>setReadout(engine.slotBDGraphic(channel,index))
  tick();const timer=window.setInterval(tick,67);return()=>window.clearInterval(timer)
 },[engine,channel,index,bypass])
 const curves=useMemo(()=>{
  const diff=left.map((n,i)=>n-right[i])
  return {left:trace(left,-18,18),right:trace(right,-18,18),difference:trace(diff,-18,18)}
 },[left,right])
 return <div className="bd-geq-display">
  <StereoMeter label="IN" levels={readout?.input??[0,0]}/>
  <div className="bd-geq-diagram">
   <svg viewBox="0 0 900 184" preserveAspectRatio="none" role="img" aria-label="Stereo frequency response and live analyzer">
    {bdGraphicCenters.map((hz,i)=><rect key={hz} className={i%2?'bd-geq-column alt':'bd-geq-column'} x={xPos(hz/2**(1/6))} width={xPos(hz*2**(1/6))-xPos(hz/2**(1/6))} height="184"/>)}
    {[0,23,46,69,92,115,138,161,184].map(y=><path key={y} className="bd-geq-grid-line" d={`M0 ${y}H900`}/>)}
    {axis.map(hz=><text key={hz} x={xPos(hz)} y="174" textAnchor={hz===20000?'end':'middle'}>{labelHz(hz)}</text>)}
    {[-12,-6,0,6,12].map(db=><text key={db} x="3" y={96-db*184/36}>{signed(db)}</text>)}
    {showFFT&&readout&&<>
     <path className="bd-geq-fft l" d={trace(readout.left,-92,-12)}/>
     <path className="bd-geq-fft r" d={trace(readout.right,-92,-12)}/>
    </>}
    {bypass?<path className="bd-geq-flat" d="M0 92H900"/>:difference?<path className="bd-geq-diff" d={curves.difference}/>:<>
     <path className="bd-geq-response l" data-geq-response="left" d={curves.left}/>
     <path className="bd-geq-response r" data-geq-response="right" d={curves.right}/>
    </>}
   </svg>
   <div className="bd-geq-legend">{bypass?'BYPASSED':difference?'L − R response':<><span>Left</span><span>Right</span>{showFFT&&<small>POST EQ · RTA</small>}</>}</div>
  </div>
  <StereoMeter label="OUT" levels={readout?.output??[0,0]}/>
 </div>
}
function BandBank({side,settings,range,patch}:{side:Side;settings:BDGraphicSide;range:number;patch:(p:Partial<BDGraphicSide>)=>void}) {
 function change(index:number,value:number){patch({bands:settings.bands.map((v,i)=>i===index?value:v)})}
 return <div className={'bd-geq-bank '+side} role="group" aria-label={sideNames[side]+' graphic bands'}>
  <div className="bd-geq-ruler"><b>{side==='left'?'L':'R'}</b><span>+{range}</span><span>+{range/2}</span><span>0</span><span>−{range/2}</span><span>−{range}</span></div>
  <div className="bd-geq-faders">
   {bdGraphicCenters.map((hz,i)=><label className="bd-geq-band" key={hz} title={sideNames[side]+' · '+hz+' Hz · '+signed(settings.bands[i])+' dB'}>
    {side==='left'&&<output aria-hidden="true">{signed(settings.bands[i])}</output>}
    <input type="range" min={-range} max={range} step=".1" value={settings.bands[i]}
     aria-label={sideNames[side]+' '+hz+' Hz gain'} aria-valuetext={signed(settings.bands[i])+' dB'} onChange={e=>change(i,+e.currentTarget.value)}
     onDoubleClick={()=>change(i,0)}/>
    {side==='right'&&<output aria-hidden="true">{signed(settings.bands[i])}</output>}
   </label>)}
   {side==='left'&&<div className="bd-geq-center-labels" aria-hidden="true">{bdGraphicCenters.map(hz=><b key={hz}>{labelHz(hz)}</b>)}</div>}
  </div>
  <div className="bd-geq-ruler right" aria-hidden="true"><b>dB</b><span>+{range}</span><span>+{range/2}</span><span>0</span><span>−{range/2}</span><span>−{range}</span></div>
 </div>
}
function GraphicNumber({name,min,max,step,value,locked,onValue}:{name:string;min:number;max:number;step:number;value:number;locked:boolean;onValue:(value:number)=>void}) {
 const [draft,setDraft]=useState<string|null>(null)
 return <input aria-label={name} type="number" min={min} max={max} step={step} disabled={locked} value={draft??String(value)}
  onChange={e=>setDraft(e.currentTarget.value)}
  onBlur={()=>{if(draft!==null&&draft.trim()&&Number.isFinite(+draft))onValue(+draft);setDraft(null)}}
  onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}else if(e.key==='Escape'){e.stopPropagation();setDraft(null)}}}/>
}
function FilterBank({side,settings,patch}:{side:Side;settings:BDGraphicSide;patch:(p:Partial<BDGraphicSide>)=>void}) {
 const name=sideNames[side]
 const number=(param:'output'|'lowHz'|'highHz'|'bellHz'|'bellGain'|'bellQ',label:string,min:number,max:number,step:number,locked=false)=>
  <label><span>{label}</span><GraphicNumber name={name+' '+label} min={min} max={max} step={step} locked={locked} value={settings[param]}
   onValue={value=>patch({[param]:Number.isInteger(step)&&param.endsWith('Hz')?Math.round(value):value})}/></label>
 const toggle=(param:'lowCut'|'highCut'|'bell',title:string,text:string)=>
  <button type="button" aria-label={name+' '+title} title={title} aria-pressed={settings[param]} onClick={()=>patch({[param]:!settings[param]})}>{text}</button>
 return <div className={'bd-geq-filters '+side} role="group" aria-label={name+' output and filters'}>
  <label className="bd-geq-gain"><span>{name==='Left'?'Gain L':'Gain R'}</span><span className="bd-geq-gain-knob">
   <i style={{transform:`rotate(${settings.output/12*135}deg)`}}/>
   <RotaryInput aria-label={name+' output gain'} min={-12} max={12} step={.1} value={settings.output}
    aria-valuetext={signed(settings.output)+' dB'} resetValue={0} onValue={value=>patch({output:value})}/>
  </span><output>{signed(settings.output)}</output></label>
  {toggle('lowCut','High pass','HP')}{number('lowHz','HP Hz',20,500,1,!settings.lowCut)}
  {toggle('highCut','Low pass','LP')}{number('highHz','LP Hz',800,20000,1,!settings.highCut)}
  {toggle('bell','Parametric bell','BELL')}{number('bellHz','Bell Hz',20,20000,1,!settings.bell)}
  {number('bellGain','dB',-18,18,.1,!settings.bell)}{number('bellQ','Q',.2,16,.1,!settings.bell)}
 </div>
}
export function BDGraphicFX({slot,onChange,engine,channel,index}:{slot:FXSlot;onChange:(slot:FXSlot)=>void;engine?:AudioEngine;channel?:string;index?:number}) {
 const settings=useMemo(()=>normalizeBDGraphic(slot.bdGraphic),[slot.bdGraphic])
 const left=useMemo(()=>bdGraphicResponse(settings.left),[settings])
 const right=useMemo(()=>settings.linked?left:bdGraphicResponse(settings.right),[settings,left])
 const [showFFT,setShowFFT]=useState(true),[difference,setDifference]=useState(false),[setup,setSetup]=useState<'A'|'B'>('A')
 const setups=useRef<Partial<Record<'A'|'B',BDGraphicSettings>>>({})
 const commit=(next:BDGraphicSettings)=>onChange({...slot,bdGraphic:normalizeBDGraphic(next)})
 const patch=(side:Side,p:Partial<BDGraphicSide>)=>commit(settings.linked?{...settings,left:{...settings.left,...p}}:{...settings,[side]:{...settings[side],...p}})
 const switchSetup=()=>{
  const next=setup==='A'?'B':'A';setups.current[setup]=settings
  const stored=setups.current[next]
  if(stored&&JSON.stringify(stored)!==JSON.stringify(settings))commit(stored)
  setSetup(next)
 }
 return <section className="bd-geq" aria-label="BD Graphic EQ stereo plugin">
  <div className="bd-geq-toolbar">
   <strong>BD STUDIO <small>GRAPHIC EQ · STEREO</small></strong>
   <button type="button" onClick={switchSetup} aria-label="Switch EQ setup A or B">Setup {setup}</button>
   <button type="button" title="Copy current settings to the other comparison setup" onClick={()=>{setups.current[setup==='A'?'B':'A']=structuredClone(settings)}}>{setup==='A'?'A → B':'B → A'}</button>
   <button type="button" aria-label="Flatten graphic EQ" onClick={()=>commit({...normalizeBDGraphic(),linked:settings.linked,range:settings.range})}>Flat</button>
   <button type="button" aria-pressed={showFFT} onClick={()=>setShowFFT(v=>!v)}>RTA</button>
   <button type="button" aria-pressed={difference} onClick={()=>setDifference(v=>!v)}>Difference</button>
   <label>Range <select aria-label="Fader gain range" value={settings.range} onChange={e=>commit({...settings,range:+e.currentTarget.value as BDGraphicSettings['range']})}>
    {[6,12,18].map(range=><option key={range} value={range}>±{range} dB</option>)}</select></label>
   <button type="button" aria-label="Link left and right bands" title="Link channels (uses Left settings)" aria-pressed={settings.linked} onClick={()=>commit({...settings,linked:!settings.linked})}>
    {settings.linked?<Link2 size={12}/>:<Unlink2 size={12}/>} Link L/R</button>
   <button type="button" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'Active':'Bypass'}</button>
  </div>
  <Analyzer {...{engine,channel,index,left,right,showFFT,difference}} bypass={!slot.enabled}/>
  <div className="bd-geq-metal-scroll"><div className="bd-geq-metal">
   <BandBank side="left" range={settings.range} settings={settings.left} patch={p=>patch('left',p)}/>
   <BandBank side="right" range={settings.range} settings={settings.right} patch={p=>patch('right',p)}/>
  </div></div>
  <div className="bd-geq-plate">
   <FilterBank side="left" settings={settings.left} patch={p=>patch('left',p)}/>
   <strong>BD GRAPHIC<small>30 · ⅓ OCTAVE</small></strong>
   <FilterBank side="right" settings={settings.right} patch={p=>patch('right',p)}/>
  </div>
 </section>
}
