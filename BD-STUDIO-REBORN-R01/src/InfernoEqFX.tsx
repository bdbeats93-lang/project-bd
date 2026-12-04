import {useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {Activity,Flame,RotateCcw} from 'lucide-react'
import {FxRotary} from './FxRotary'
import {RotaryInput} from './RotaryInput'
import type {PluginProps} from './InfernoFX'
import type {EQBand} from './audio/Mixer'
import {infernoEqGain,infernoEqResponseBands,infernoEqTypes,isInfernoGainType,isInfernoQType,normalizeInfernoEq,type InfernoEqKind,type InfernoEqReadout} from './audio/InfernoEq'
import {slotAddress} from './audio/Automation'
import './inferno-eq.css'

const palette=['#fe916d','#fbd36b','#a5e589','#67d9c2','#73deff','#8eb7ff','#bfa9ff','#eb9fea']
const labels={peaking:'Bell',lowshelf:'Low shelf',highshelf:'High shelf',highpass:'High pass',lowpass:'Low pass',notch:'Notch',bandpass:'Band pass'}
const plot={left:34,right:704,top:15,bottom:182,width:720,height:212}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const x=(hz:number)=>plot.left+Math.log10(clamp(hz,20,20000)/20)*(plot.right-plot.left)/3
const y=(db:number)=>plot.top+(24-clamp(db,-24,24))*(plot.bottom-plot.top)/48
const fmtHz=(hz:number)=>hz>=1000?`${+(hz/1000).toFixed(2)}k`:String(Math.round(hz))
const fmtDb=(db:number)=>`${db>0?'+':''}${+db.toFixed(1)} dB`
const dbPeak=(peak:number)=>peak>0?20*Math.log10(peak):Number.NEGATIVE_INFINITY
const hzMarks=[20,50,100,200,500,1000,2000,5000,10000,20000]
const labelTicks=[18,12,6,0,-6,-12,-18]

function StereoMeters({live}:{live:InfernoEqReadout|null}){
 return <aside className="inferno-eq-meters" aria-label="EQ output meters">
  <small>OUTPUT</small>
  <div>{(['left','right'] as const).map((side,i)=>{
   const n=dbPeak(live?.[side]??0),pct=clamp((n+60)/60,0,1)*100
   return <div key={side} className="inferno-eq-meter">
    <meter min={0} max={100} value={pct} aria-label={`EQ output ${side}`} aria-valuetext={Number.isFinite(n)?`${n.toFixed(1)} dBFS`:'Silence'} />
    <div aria-hidden="true"><i style={{height:`${pct}%`}}/></div><b>{i?'R':'L'}</b>
   </div>
  })}</div>
  <small>dBFS</small>
 </aside>
}

export function InfernoEqFX({kind,slot,onChange,engine,channel,index}:PluginProps&{kind:InfernoEqKind}){
 const graphic=kind==='infernoGraphic',label=graphic?'CINDER GRAPHIC':'EMBER EQ',limit=infernoEqGain(kind)
 const bands=useMemo(()=>normalizeInfernoEq(kind,slot.infernoBands),[kind,slot.infernoBands])
 const [selected,setSelected]=useState(0),[analysis,setAnalysis]=useState(true),[live,setLive]=useState<InfernoEqReadout|null>(null)
 const active=Math.min(bands.length-1,selected),current=bands[active],activeHue=palette[active%palette.length]
 const pointer=useRef<{id:number;band:number}|null>(null)
 const setter=useRef(onChange),latestSlot=useRef(slot),latestBands=useRef(bands)
 setter.current=onChange;latestSlot.current=slot;latestBands.current=bands
 const defaultBands=useMemo(()=>normalizeInfernoEq(kind),[kind])
 const response=useMemo(()=>slot.enabled?engine.eqResponse(channel,infernoEqResponseBands(bands)):Array(180).fill(0) as number[],[engine,channel,bands,slot.enabled])
 const focusedResponse=useMemo(()=>!graphic&&slot.enabled&&current.enabled
  ?engine.eqResponse(channel,infernoEqResponseBands([current])):null,[engine,channel,current,graphic,slot.enabled])
 useEffect(()=>{
  const tick=()=>setLive(engine.slotInfernoEq(channel,index))
  tick();const timer=window.setInterval(tick,85)
  return()=>{clearInterval(timer);if(pointer.current){pointer.current=null;window.dispatchEvent(new Event('bd-rotary-end'))}}
 },[engine,channel,index])
 const edit=(i:number,patch:Partial<EQBand>)=>{
  const result=latestBands.current.map((b,j)=>i===j?{...b,...patch}:b)
  latestBands.current=result
  setter.current({...latestSlot.current,infernoBands:result})
 }
 const reset=()=>onChange({...slot,infernoBands:normalizeInfernoEq(kind)})
 const automation=(band:number,key:'gain'|'frequency'|'q',min:number,max:number,step:number)=>slotAddress(channel,index,kind,`band-${band}-${key}`,`INFERNO · ${label} · Band ${band+1} ${key}`,min,max,step)
 const points=(values:number[],vertical:(v:number)=>number)=>values.map((v,i)=>`${i?'L':'M'}${plot.left+(plot.right-plot.left)*i/Math.max(1,values.length-1)} ${vertical(v)}`).join(' ')
 const trace=analysis&&live?.spectrum.length?points(live.spectrum,db=>plot.bottom-clamp((db+94)/86,0,1)*(plot.bottom-plot.top)):''
 const end=(id:number)=>{
  if(pointer.current?.id!==id)return
  pointer.current=null;window.dispatchEvent(new Event('bd-rotary-end'))
 }
 const move=(e:PointerEvent<SVGSVGElement>)=>{
  const drag=pointer.current
  if(!drag||drag.id!==e.pointerId)return
  if(!e.buttons){end(e.pointerId);return}
  const matrix=e.currentTarget.getScreenCTM()
  if(!matrix)return
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
  const frequency=Math.round(20*1000**clamp((p.x-plot.left)/(plot.right-plot.left),0,1))
  const gain=clamp(Math.round((24-(p.y-plot.top)*48/(plot.bottom-plot.top))*2)/2,-limit,limit)
  edit(drag.band,isInfernoGainType(latestBands.current[drag.band].type)?{frequency,gain}:{frequency})
 }
 const param=(key:'frequency'|'gain'|'q',label:string,min:number,max:number,step:number,fmt:(v:number)=>string,disabled=false)=><label className="inferno-eq-rotary">
  <span>{label}</span>
  <FxRotary aria-label={`Band ${active+1} ${label}`} aria-valuetext={fmt(current[key])} min={min} max={max} step={step} value={current[key]} disabled={disabled}
   onValue={v=>edit(active,{[key]:v})} onDoubleClick={()=>edit(active,{[key]:defaultBands[active][key]})} automation={disabled?undefined:automation(active,key,min,max,step)}>
   <i aria-hidden="true" style={{'--eq-turn':`${(current[key]-min)/(max-min)*270-135}deg`,'--eq-fill':`${(current[key]-min)/(max-min)*270}deg`} as CSSProperties}/>
  </FxRotary><output>{disabled?'—':fmt(current[key])}</output>
 </label>
 return <section aria-label={`INFERNO ${label} plugin`} className={`inferno-eq-fx inferno-thermal inferno-machine inferno-machine-eq ${graphic?'inferno-cinder':'inferno-ember'}`} data-thermal-family={graphic?'graphic':'parametric'}>
  <header className="machine-mast inferno-eq-heading">
   <div className="machine-id"><Flame size={17} aria-hidden="true"/><div><small>INFERNO / {graphic?'GRAPHIC MATRIX':'PARAMETRIC MATRIX'}</small><h2>{label}</h2></div></div>
   <div className="machine-route"><span>INPUT</span><i/><span className="machine-route-selected">FILTER BANK</span><i/><span>OUTPUT</span></div>
   <div className="inferno-eq-toggles">
    <button type="button" aria-pressed={analysis} onClick={()=>setAnalysis(v=>!v)}><Activity size={13}/> Spectrum</button>
    <button type="button" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ACTIVE':'BYPASS'}</button>
    <button type="button" aria-label="Reset Inferno EQ bands" title="Reset all bands to flat" onClick={reset}><RotateCcw size={13}/></button>
   </div>
  </header>
  <div className="machine-eq-board">
  <div className="inferno-eq-monitor">
   <div className="inferno-eq-display">
    <div className="inferno-eq-legend"><span>FREQUENCY RESPONSE</span><span>{graphic?'2/3-OCTAVE CENTERS':'COLOR-CODED FILTERS'} · {analysis?'POST-EQ SPECTRUM ON':'SPECTRUM OFF'}</span></div>
    <svg viewBox={`0 0 ${plot.width} ${plot.height}`} aria-label={graphic?'Graphic EQ response graph':'Interactive parametric EQ response graph'} role={graphic?'img':'group'} className="inferno-eq-plot"
     onPointerMove={move} onPointerUp={e=>end(e.pointerId)} onPointerCancel={e=>end(e.pointerId)} onLostPointerCapture={e=>end(e.pointerId)}>
     <rect x={plot.left} y={plot.top} width={plot.right-plot.left} height={plot.bottom-plot.top} rx={2} className="inferno-eq-graph-bg"/>
     {hzMarks.map(h=><g key={h}><path className="inferno-eq-grid" d={`M${x(h)} ${plot.top} V${plot.bottom}`}/><text x={x(h)} y={199} textAnchor={h===20?'start':h===20000?'end':'middle'}>{fmtHz(h)}</text></g>)}
     {labelTicks.map(db=><g key={db}><path className={db===0?'inferno-eq-zero':'inferno-eq-grid'} d={`M${plot.left} ${y(db)} H${plot.right}`}/><text x={28} y={y(db)+3} textAnchor="end">{db>0?'+'+db:db}</text></g>)}
     {trace&&<path className="inferno-eq-spectrum" d={`${trace} L${plot.right} ${plot.bottom} H${plot.left}Z`}/>}
     {focusedResponse&&<path aria-hidden="true" className="inferno-eq-focus-response" d={points(focusedResponse,y)} style={{stroke:activeHue}}/>}
     <path className="inferno-eq-response" data-eq-response={kind} d={points(response,y)}/>
     {!graphic&&bands.map((band,i)=>{
      const hasGain=isInfernoGainType(band.type),cx=x(band.frequency),cy=y(hasGain?band.gain:0)
      return <g key={i} role="button" tabIndex={0} aria-label={`EQ node ${i+1}, ${Math.round(band.frequency)} Hz, ${hasGain?fmtDb(band.gain):labels[band.type as keyof typeof labels]}`}
       aria-pressed={i===active} className="inferno-eq-node" data-active={i===active} data-enabled={band.enabled}
       style={{color:palette[i]}}
       onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.focus();setSelected(i);const svg=e.currentTarget.ownerSVGElement;if(!svg)return
        try{svg.setPointerCapture(e.pointerId);pointer.current={id:e.pointerId,band:i};window.dispatchEvent(new Event('bd-rotary-start'))}catch{/* Band remains selected when capture is unavailable. */}
       }}
       onKeyDown={e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected(i);return}
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault();e.stopPropagation();setSelected(i)
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')edit(i,{frequency:clamp(Math.round(band.frequency*2**((e.key==='ArrowRight'?1:-1)/(e.shiftKey?6:24))),20,20000)})
        if(hasGain&&(e.key==='ArrowUp'||e.key==='ArrowDown'))edit(i,{gain:clamp(band.gain+(e.key==='ArrowUp'?.5:-.5)*(e.shiftKey?4:1),-limit,limit)})
       }}>
       <title>{`Band ${i+1} · ${band.frequency} Hz · Drag ${hasGain?'frequency and gain':'frequency'}`}</title>
       <circle cx={cx} cy={cy} r={13} className="inferno-eq-node-hit"/><circle cx={cx} cy={cy} r={i===active?9:7} className="inferno-eq-node-dot"/>
       <text x={cx} y={cy+3} textAnchor="middle">{i+1}</text>
      </g>
     })}
    </svg>
   </div>
   <StereoMeters live={slot.enabled?live:null}/>
  </div>
  {!graphic&&<div className="machine-eq-selector"><div className="machine-caption">FILTER BANK <b>{active+1} / 8</b></div><div className="inferno-eq-bands" role="group" aria-label="Ember bands">{bands.map((band,i)=><button type="button" key={i} style={{'--eq-band':palette[i]} as CSSProperties} aria-label={`Select EQ band ${i+1}`}
    aria-pressed={i===active} data-enabled={band.enabled} onClick={()=>setSelected(i)}><b>{i+1}</b><span>{fmtHz(band.frequency)} Hz</span><small>{isInfernoGainType(band.type)?fmtDb(band.gain):labels[band.type as keyof typeof labels]}</small></button>)}</div></div>}
  </div>
  {graphic?<div className="inferno-eq-faders" aria-label="Cinder graphic bands">
   <span className="inferno-geq-scale" aria-hidden="true"><b>+12</b><b>0</b><b>−12</b></span>
   {bands.map((band,i)=><label key={band.frequency} className="inferno-geq-band">
    <output>{band.gain>0?'+':''}{band.gain}</output>
    <RotaryInput aria-label={`Graphic ${band.frequency} Hz gain`} aria-valuetext={fmtDb(band.gain)} title={`${band.frequency} Hz · Double-click for flat · Right-click to automate`}
      min={-limit} max={limit} step={.5} value={band.gain} nativeDrag onValue={v=>edit(i,{gain:v})} onDoubleClick={()=>edit(i,{gain:0})} automation={automation(i,'gain',-limit,limit,.5)}/>
    <b>{fmtHz(band.frequency)}</b>
   </label>)}
  </div>:<>
   <div className="inferno-eq-edit" style={{'--eq-band':activeHue} as CSSProperties}>
    <strong>BAND {active+1}</strong>
    <button type="button" aria-label={`Band ${active+1} enabled`} aria-pressed={current.enabled} onClick={()=>edit(active,{enabled:!current.enabled})}>{current.enabled?'ON':'OFF'}</button>
    <label className="inferno-eq-type"><span>TYPE</span><select aria-label={`Band ${active+1} type`} value={current.type} onChange={e=>edit(active,{type:e.target.value as EQBand['type']})}>
      {infernoEqTypes.map(t=><option key={t} value={t}>{labels[t]}</option>)}
    </select></label>
    {param('frequency','Frequency',20,20000,1,v=>fmtHz(v)+' Hz')}
    {param('gain','Gain',-limit,limit,.5,fmtDb,!isInfernoGainType(current.type))}
    {param('q','Q',.3,14,.1,v=>v.toFixed(1),!isInfernoQType(current.type))}
   </div>
  </>}
  <footer><span>{graphic?'Fixed frequencies · Double-click for flat · Right-click to automate':'Drag a node, or select a band for precise controls'}</span><b>INSERT {String(index+1).padStart(2,'0')} · {channel.toUpperCase()}</b></footer>
 </section>
}
