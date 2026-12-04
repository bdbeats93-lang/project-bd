import {useEffect,useId,useMemo,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {Activity,AudioLines,Power,RotateCcw} from 'lucide-react'
import {FxRotary} from './FxRotary'
import type {PluginProps} from './InfernoFX'
import {slotAddress} from './audio/Automation'
import {bdProFilterCutoff,bdProFilterModes,bdProFilterPoles,bdProFilterPosition,bdProFilterResponse,bdProFilterSettings,defaultBDProFilter,type BDProFilterControl,type BDProFilterReadout,type BDProFilterSettings} from './audio/BDProFilter'
import './bd-pro-filter.css'

const modes={lowpass:{label:'Low-pass',short:'LP',icon:'M1 4H12Q18 4 22 17L29 19'},highpass:{label:'High-pass',short:'HP',icon:'M1 19Q7 19 10 10Q12 4 18 4H29'},
 bandpass:{label:'Band-pass',short:'BP',icon:'M1 19Q8 19 10 11Q12 3 15 3Q19 3 21 11Q23 19 29 19'},notch:{label:'Notch',short:'NT',icon:'M1 4H8Q12 4 14 17Q15 23 17 17Q19 4 23 4H29'}}
const plot={l:42,r:662,t:15,b:145,w:680,h:172}
const hzTicks=[20,50,100,200,500,1000,2000,5000,10000,20000]
const dbTicks=[18,9,0,-12,-24,-36,-48]
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const x=(hz:number)=>plot.l+Math.log10(clamp(hz,20,20000)/20)*(plot.r-plot.l)/3
const y=(db:number)=>plot.t+(18-clamp(db,-48,18))*(plot.b-plot.t)/66
const fmtHz=(hz:number)=>hz>=1000?`${+(hz/1000).toFixed(2)} kHz`:`${Math.round(hz)} Hz`
const dbText=(value:number)=>value>0?'+'+value:value+''
const path=(data:number[],convert:(v:number)=>number)=>data.map((v,i)=>`${i?'L':'M'}${(plot.l+(plot.r-plot.l)*i/Math.max(1,data.length-1)).toFixed(2)} ${convert(v).toFixed(2)}`).join('')
const area=(d:string)=>d+`L${plot.r} ${plot.b}H${plot.l}Z`
const curveY=(db:number)=>plot.b-clamp((db+93)/82,0,1)*(plot.b-plot.t)
const dbPeak=(peak:number)=>peak>0?20*Math.log10(peak):Number.NEGATIVE_INFINITY

export function BDProFilterFX({slot,onChange,engine,channel,index}:PluginProps){
 const value=useMemo(()=>bdProFilterSettings(slot.bdProFilter),[slot.bdProFilter])
 const [live,setLive]=useState<BDProFilterReadout|null>(null),[analyzer,setAnalyzer]=useState(true)
 const grad=useId(),state=useRef(value),latest=useRef(slot),change=useRef(onChange)
 const drag=useRef<{id:number;y:number;res:number}|null>(null)
 state.current=value;latest.current=slot;change.current=onChange
 const rate=live?.sampleRate??48000
 const response=useMemo(()=>slot.enabled?bdProFilterResponse(value,rate):Array(192).fill(0) as number[],[slot.enabled,value,rate])
 const curve=path(response,y),left=live?.leftSpectrum.length&&analyzer?path(live.leftSpectrum,curveY):'',right=live?.rightSpectrum.length&&analyzer?path(live.rightSpectrum,curveY):''
 useEffect(()=>{
  if(!slot.enabled){setLive(null);return}
  const tick=()=>setLive(engine.slotBDProFilter(channel,index))
  tick();const timer=window.setInterval(tick,92)
  return ()=>window.clearInterval(timer)
 },[engine,channel,index,slot.enabled])
 useEffect(()=>()=>{if(drag.current){drag.current=null;window.dispatchEvent(new Event('bd-rotary-end'))}},[])
 const patch=(part:Partial<BDProFilterSettings>)=>{
  const updated=bdProFilterSettings({...state.current,...part})
  state.current=updated;change.current({...latest.current,bdProFilter:updated})
 }
 const closeDrag=(pointer:number)=>{if(drag.current?.id===pointer){drag.current=null;window.dispatchEvent(new Event('bd-rotary-end'))}}
 const move=(e:PointerEvent<SVGSVGElement>)=>{
  const b=drag.current
  if(!b||b.id!==e.pointerId)return
  if(!e.buttons){closeDrag(e.pointerId);return}
  const transform=e.currentTarget.getScreenCTM();if(!transform)return
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
  const cutoff=bdProFilterCutoff((p.x-plot.l)/(plot.r-plot.l)*1000),resonance=clamp(Math.round(b.res+(b.y-e.clientY)*(e.shiftKey?.28:1.4)),0,100)
  patch({cutoff,resonance})
 }
 const dial=(key:BDProFilterControl,label:string,position:number,min:number,max:number,reset:number,readout:string,set:(n:number)=>void)=>{
  const fraction=(position-min)/(max-min)
  return <label className="bd-pf-dial"><span>{label}</span>
   <FxRotary aria-label={label} aria-valuetext={readout} min={min} max={max} value={position} resetValue={reset} onValue={set}
    automation={slotAddress(channel,index,slot.kind,key,`BD PRO-FILTER · ${label}`,min,max)}>
    <i aria-hidden="true" style={{'--pf-fill':fraction*270+'deg','--pf-turn':fraction*270-135+'deg'} as CSSProperties}/>
   </FxRotary><output>{readout}</output></label>
 }
 const cutoff=value.cutoff,center=clamp(Math.round(bdProFilterPosition(cutoff)/1000*191),0,191)
 const cutX=x(cutoff),cutY=y(response[center]??0),spec=modes[value.mode]
 return <section className="bd-pro-filter" data-pf-mode={value.mode} data-live={!!live&&(live.left>.00003||live.right>.00003)} aria-label="BD PRO-FILTER plugin">
  <header className="bd-pf-header">
   <div className="bd-pf-logo" aria-hidden="true"><AudioLines size={22}/></div>
   <div><small>BD AUDIO LAB / SPECTRAL PROCESSING</small><h2>BD <strong>PRO-FILTER</strong></h2><p>STEREO MULTIMODE FILTER</p></div>
   <div className="bd-pf-actions"><button type="button" aria-pressed={analyzer} onClick={()=>setAnalyzer(v=>!v)}><Activity size={13}/> Analyzer</button>
    <button type="button" aria-label="Filter enabled" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}><Power size={13}/>{slot.enabled?'Active':'Bypass'}</button>
    <button type="button" title="Reset all filter settings" aria-label="Reset BD PRO-FILTER" onClick={()=>patch(defaultBDProFilter)}><RotateCcw size={13}/></button>
   </div>
  </header>
  <div className="bd-pf-model">
   <div className="bd-pf-plot">
    <div className="bd-pf-strip"><strong><i/>{spec.label.toUpperCase()}</strong><span>RESPONSE <em/> {analyzer?'POST-FILTER L/R':'ANALYZER OFF'}</span><b>{fmtHz(cutoff)}</b></div>
    <svg viewBox={`0 0 ${plot.w} ${plot.h}`} role="group" aria-label="Interactive filter response and left and right spectra" onPointerMove={move}
     onPointerUp={e=>closeDrag(e.pointerId)} onPointerCancel={e=>closeDrag(e.pointerId)} onLostPointerCapture={e=>closeDrag(e.pointerId)}>
     <defs><linearGradient id={grad} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".23"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
     <rect x={plot.l} y={plot.t} width={plot.r-plot.l} height={plot.b-plot.t} rx="3" className="bd-pf-grid-bg"/>
     {hzTicks.map(h=><g key={h}><path className="bd-pf-grid" d={`M${x(h)} ${plot.t}V${plot.b}`}/><text x={x(h)} y={162} textAnchor={h===20?'start':h===20000?'end':'middle'}>{h>=1000?`${h/1000}k`:h}</text></g>)}
     {dbTicks.map(db=><g key={db}><path className={db?'bd-pf-grid':'bd-pf-zero'} d={`M${plot.l} ${y(db)}H${plot.r}`}/><text x={35} y={y(db)+3} textAnchor="end">{dbText(db)}</text></g>)}
     {left&&<path className="bd-pf-spectral bd-pf-spectral-left" data-filter-spectrum="left" d={left}/>}
     {right&&<path className="bd-pf-spectral bd-pf-spectral-right" data-filter-spectrum="right" d={right}/>}
     <path className="bd-pf-response-fill" d={area(curve)} fill={`url(#${grad})`}/>
     <path className="bd-pf-response" d={curve}/>
     <path className="bd-pf-guide" d={`M${cutX} ${plot.t}V${plot.b}`}/>
     <g className="bd-pf-node" role="button" tabIndex={0} aria-label={`Filter graph node: ${fmtHz(cutoff)}, resonance ${value.resonance}%`}
      onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.focus();const svg=e.currentTarget.ownerSVGElement;if(!svg)return
       try{svg.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,y:e.clientY,res:state.current.resonance};window.dispatchEvent(new Event('bd-rotary-start'))}catch{/* Node remains keyboard-operable. */}}}
      onDoubleClick={()=>patch({cutoff:defaultBDProFilter.cutoff,resonance:defaultBDProFilter.resonance})}
      onKeyDown={e=>{
       const delta=e.shiftKey?30:8
       if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return
       e.preventDefault();e.stopPropagation()
       if(e.key==='Home')patch({cutoff:defaultBDProFilter.cutoff,resonance:defaultBDProFilter.resonance})
       if(e.key==='ArrowLeft'||e.key==='ArrowRight')patch({cutoff:bdProFilterCutoff(bdProFilterPosition(state.current.cutoff)+(e.key==='ArrowRight'?delta:-delta))})
       if(e.key==='ArrowUp'||e.key==='ArrowDown')patch({resonance:clamp(state.current.resonance+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?5:1),0,100)})
      }}>
      <title>Drag horizontally for cutoff and vertically for resonance. Double-click to reset.</title>
      <circle cx={cutX} cy={cutY} r={13} className="bd-pf-node-hit"/><circle cx={cutX} cy={cutY} r={7} className="bd-pf-node-core"/>
     </g>
    </svg>
    <footer><span>LINEAR RESPONSE · DRIVE EXCLUDED</span><span><i/> L <i/> R · measured post-filter</span></footer>
   </div>
   <aside className="bd-pf-meters" aria-label="Filter output meters">
    <small>OUTPUT</small>
    <div>{(['left','right'] as const).map((side,i)=>{
     const v=dbPeak(live?.[side]??0),pct=clamp((v+54)/54,0,1)*100
     return <div key={side} className="bd-pf-meter"><meter min={0} max={100} value={pct} aria-label={`Filter output ${side}`} aria-valuetext={Number.isFinite(v)?v.toFixed(1)+' dBFS':'Silence'}/><span><i style={{height:pct+'%'}} /></span><b>{i?'R':'L'}</b></div>
    })}</div>
    <small>dBFS</small>
   </aside>
  </div>
  <div className="bd-pf-banks">
   <div className="bd-pf-modes" role="group" aria-label="Filter mode"><b>MODEL</b>{bdProFilterModes.map(mode=><button type="button" key={mode} aria-pressed={mode===value.mode} aria-label={modes[mode].label} onClick={()=>patch({mode})}>
    <svg aria-hidden="true" viewBox="0 0 30 22"><path d={modes[mode].icon}/></svg>{modes[mode].short}</button>)}</div>
   <div className="bd-pf-poles" role="group" aria-label="Filter order"><b>ORDER</b>{bdProFilterPoles.map(poles=><button type="button" key={poles} aria-pressed={poles===value.poles} aria-label={poles+' poles'} onClick={()=>patch({poles})}>{poles}P</button>)}</div>
   <small>{value.mode==='notch'?'NOTCH DEPTH':value.mode==='bandpass'?value.poles*3+' dB/oct · each side':value.poles*6+' dB/oct'}</small>
  </div>
  <div className="bd-pf-controls">
   {dial('cutoffPosition','Cutoff',bdProFilterPosition(cutoff),0,1000,bdProFilterPosition(defaultBDProFilter.cutoff),fmtHz(cutoff),n=>patch({cutoff:n===bdProFilterPosition(defaultBDProFilter.cutoff)?defaultBDProFilter.cutoff:bdProFilterCutoff(n)}))}
   {dial('resonance','Resonance',value.resonance,0,100,defaultBDProFilter.resonance,value.resonance+'%',n=>patch({resonance:n}))}
   {dial('drive','Drive',value.drive,0,24,defaultBDProFilter.drive,'+'+value.drive+' dB',n=>patch({drive:n}))}
   {dial('mix','Mix',value.mix,0,100,defaultBDProFilter.mix,value.mix+'%',n=>patch({mix:n}))}
   {dial('output','Output',value.output,-24,12,defaultBDProFilter.output,dbText(value.output)+' dB',n=>patch({output:n}))}
  </div>
  <footer className="bd-pf-footer"><span>LINKED STEREO / REAL-TIME AUDIO</span><span>BD PERFORMANCE SERIES / {channel.toUpperCase()} {String(index+1).padStart(2,'0')}</span></footer>
 </section>
}
