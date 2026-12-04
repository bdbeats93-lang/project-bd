import {useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent} from 'react'
import {Power,Activity,Undo2} from 'lucide-react'
import {FxRotary} from './FxRotary'
import {proEqBandDefaults,proEqResponse,proEqTypes,normalizeBDProEq,type BDProEqReading,type BDProEqSide} from './audio/BDProEQ'
import type {PluginProps} from './InfernoFX'
import type {EQBand} from './audio/Mixer'
import './bd-pro-eq.css'

const tones=['#3ed4e8','#5f95ff','#a37dff','#cf66e5','#fc628c','#ffa764','#ecca48','#8ae25e','#55e4ae','#49eacb']
const paths=['M1 12h3q2 0 4-5t4 5h4','M0 5h4q4 0 5 5t6 3h2','M0 13h4q3 0 5-5t6-3h2','M0 5h7q4 0 8 8','M1 13q4-8 9-8h6','M0 5h3q3 0 5 7t5-7h4','M1 13q7-15 14 0']
const types=['Bell','Low shelf','High shelf','Low-pass','High-pass','Notch','Band-pass']
const mapX=(n:number)=>24+Math.log10(n/20)/3*784
const mapY=(n:number)=>112-Math.max(-18,Math.min(18,n))*5.2
const fromX=(n:number)=>20*1000**Math.min(1,Math.max(0,(n-24)/784))
const db=(n:number)=>n>0?Math.max(-72,20*Math.log10(n)):-72
const grid=[31,62,125,250,500,1000,2000,4000,8000,16000]
const frequency=(v:number)=>v>=1000?`${+(v/1000).toFixed(2)}k`:String(Math.round(v))

export function BDProEqFX({engine,channel,index,slot,onChange}:PluginProps){
 const settings=normalizeBDProEq(slot.bdProEq),[perspective,setPerspective]=useState<'left'|'right'|'link'>('link'),[active,setActive]=useState(0),[analysis,setAnalysis]=useState(true),[reading,setReading]=useState<BDProEqReading|null>(null)
 const prev=useRef<typeof settings>(),ctx=useRef<BaseAudioContext>()
 const selected=perspective==='right'?'right':'left',current=settings[selected]
 const write=(f:(s:BDProEqSide)=>BDProEqSide)=>onChange({...slot,bdProEq:{...settings,left:perspective!=='right'?f(settings.left):settings.left,right:perspective!=='left'?f(settings.right):settings.right}})
 const band=(i:number,p:Partial<EQBand>)=>write(s=>({...s,bands:s.bands.map((b,j)=>j===i?{...b,...p}:b)}))
 const fader=(side:'left'|'right',key:'input'|'output',v:number)=>onChange({...slot,bdProEq:{...settings,
  left:perspective==='link'||side==='left'?{...settings.left,[key]:v}:settings.left,right:perspective==='link'||side==='right'?{...settings.right,[key]:v}:settings.right}})
 const response=useMemo(()=>{
  ctx.current??=new OfflineAudioContext(1,1,48000)
  return proEqResponse(ctx.current,current.bands)
 // Avoid drawing duplicate response curves on meter-only renders.
 },[JSON.stringify(current.bands)])
 const line=response.map((v,i)=>`${i?'L':'M'}${24+i/(response.length-1)*784} ${mapY(v)}`).join('')
 const spectrum=reading?.spectrum.map((v,i)=>`${i?'L':'M'}${24+i/(reading.spectrum.length-1)*784} ${206-Math.max(0,Math.min(70,Number.isFinite(v)?v+85:0))*2.4}`).join('')
 useEffect(()=>{const t=window.setInterval(()=>{if(!document.hidden)setReading(engine.slotBDProEq(channel,index))},68);return()=>window.clearInterval(t)},[engine,channel,index])
 const drag=(e:PointerEvent<SVGCircleElement>,i:number)=>{
  if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);setActive(i)
 }
 const move=(e:PointerEvent<SVGCircleElement>,i:number)=>{
  if(!e.currentTarget.hasPointerCapture(e.pointerId)||!e.buttons)return
  const svg=e.currentTarget.ownerSVGElement!,m=svg.getScreenCTM();if(!m)return
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
  band(i,{frequency:Math.round(fromX(p.x)),...(['peaking','lowshelf','highshelf'].includes(current.bands[i].type)?{gain:Math.max(-18,Math.min(18,Math.round((112-p.y)/5.2*10)/10))}:{})})
 }
 const preset=(name:string)=>{
  if(!name)return
  const base=(i:number,p:Partial<EQBand>)=>({...proEqBandDefaults(i),...p})
  const b=current.bands.map((_,i)=>base(i,{}))
  if(name==='lead'){b[0]=base(0,{type:'highpass',frequency:78});b[3]=base(3,{frequency:290,gain:-3,q:1.55});b[8]=base(8,{type:'highshelf',frequency:8500,gain:2.5})}
  if(name==='bus'){b[0]=base(0,{type:'lowshelf',frequency:70,gain:1});b[4]=base(4,{frequency:415,gain:-1.6});b[8]=base(8,{type:'highshelf',frequency:9000,gain:1.4})}
  if(name==='noise'){b[1]=base(1,{type:'highpass',frequency:65});b[2]=base(2,{type:'notch',frequency:122,q:13});b[8]=base(8,{type:'lowpass',frequency:13400})}
  write(s=>({...s,bands:b}))
 }
 const io=(label:'input'|'output')=><div className={'bd-eqpro-io '+label}><b>{label.toUpperCase()}</b><div>{(['left','right'] as const).map((side,i)=><div key={side} className="bd-eqpro-rail">
  {label==='input'?<button className="bd-eqpro-polarity" aria-label={side+' input polarity'} aria-pressed={settings[side].invert} onClick={()=>onChange({...slot,bdProEq:{...settings,[side]:{...settings[side],invert:!settings[side].invert}}})}>⌀</button>:<span>{i===0?'L':'R'}</span>}
  <input type="range" min={-24} max={12} step={.5} value={settings[side][label]} aria-label={side+' '+label+' gain'} onChange={e=>fader(side,label,+e.currentTarget.value)} onDoubleClick={()=>fader(side,label,0)}/>
  <div className="bd-eqpro-led" aria-hidden="true"><i style={{height:`${(db(reading?.[label==='input'?(i===0?'inLeft':'inRight'):(i===0?'outLeft':'outRight')]??0)+72)/.72}%`}}/></div>
  <output>{settings[side][label].toFixed(1)}</output></div>)}</div></div>
 const knob=(i:number,b:EQBand,key:'gain'|'frequency'|'q',min:number,max:number,step:number)=>{
  const v=b[key],n=key==='frequency'?Math.log10(v/20)/3:(v-min)/(max-min)
  return <div className="bd-eqpro-knob"><FxRotary aria-label={`Band ${i+1} ${key}`} min={min} max={max} step={step} value={v} resetValue={proEqBandDefaults(i)[key]} onValue={value=>band(i,{[key]:value})}><i style={{transform:`rotate(${n*270-135}deg)`}}/></FxRotary>
   <output>{key==='frequency'?frequency(v):v.toFixed(key==='gain'?1:2)}</output></div>
 }
 return <section className="bd-eqpro" aria-label="BD EQ PRO precision parametric equalizer">
  <header><strong>BD EQ PRO</strong><small>PRECISION 10 · PARAMETRIC EQ</small><select aria-label="BD EQ PRO quick preset" value="" onChange={e=>preset(e.currentTarget.value)}><option value="">Quick presets…</option><option value="lead">Lead clarity</option><option value="bus">Mix balance</option><option value="noise">Noise cleanup</option><option value="flat">Flat response</option></select>
   <button aria-pressed={analysis} onClick={()=>setAnalysis(!analysis)} title="Spectrum overlay"><Activity size={14}/></button><button aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})} aria-label="BD EQ PRO active"><Power size={14}/></button>
   <button aria-label="Compare EQ snapshot" title="Click to store or swap the comparison snapshot" onClick={()=>{const old=prev.current;prev.current=settings;if(old)onChange({...slot,bdProEq:old})}}>A ↔ B</button>
   <button aria-label="Flatten BD EQ PRO" onClick={()=>preset('flat')}><Undo2 size={12}/></button>
  </header>
  <figure><svg className="bd-eqpro-display" viewBox="0 0 828 224" role="img" aria-label="Real ten-band EQ response and post equalizer spectrum">
   {[18,12,6,0,-6,-12,-18].map(v=><g key={v}><path className="bd-eqpro-grid" d={`M24 ${mapY(v)}H808`}/><text x="5" y={mapY(v)+3}>{v}</text></g>)}
   {grid.map(f=><g key={f}><path className="bd-eqpro-grid" d={`M${mapX(f)} 17V206`}/><text x={mapX(f)} y="13" textAnchor="middle">{frequency(f)}</text></g>)}
   {analysis&&spectrum&&<path className="bd-eqpro-spectrum" d={spectrum+' L808 209H24Z'}/>}
   <path className="bd-eqpro-fill" d={line+' L808 112H24Z'}/>
   <path className="bd-eqpro-curve" d={line}/>
   {current.bands.map((b,i)=><g key={i} style={{'--eq-node':tones[i]} as CSSProperties} data-live={b.enabled}>
    <circle cx={mapX(b.frequency)} cy={mapY(b.gain)} r={active===i?10:8} tabIndex={0} role="slider" aria-label={`Band ${i+1} EQ node`} aria-valuenow={b.gain} aria-valuemin={-18} aria-valuemax={18} onFocus={()=>setActive(i)} onPointerDown={e=>drag(e,i)} onPointerMove={e=>move(e,i)} onDoubleClick={()=>band(i,proEqBandDefaults(i))}
     onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();band(i,{gain:b.gain+(e.key==='ArrowUp'?1:-1)*.5})}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();band(i,{frequency:Math.round(b.frequency*(e.key==='ArrowRight'?1.06:1/1.06))})}}}/>
    <text pointerEvents="none" x={mapX(b.frequency)} y={mapY(b.gain)+3} textAnchor="middle">{i+1}</text></g>)}
  </svg></figure>
  <div className="bd-eqpro-console">{io('input')}<div className="bd-eqpro-strips">
   <div className="bd-eqpro-table-head"><span>BAND</span><span>GAIN</span><span>FREQ</span><span>Q</span><span>TYPE</span></div>
   {current.bands.map((b,i)=><div key={i} className="bd-eqpro-row" data-selected={active===i} style={{'--eq-node':tones[i]} as CSSProperties}>
    <span><button aria-label={`Band ${i+1} enabled`} aria-pressed={b.enabled} onClick={()=>band(i,{enabled:!b.enabled})}><Power size={11}/></button><button aria-label={`Select EQ band ${i+1}`} onClick={()=>setActive(i)}>{i+1}</button></span>
    {knob(i,b,'gain',-18,18,.1)}{knob(i,b,'frequency',20,20000,1)}{knob(i,b,'q',.3,18,.05)}
    <div className="bd-eqpro-types">{proEqTypes.map((type,j)=><button type="button" aria-label={`Band ${i+1} ${types[j]}`} title={types[j]} key={type} aria-pressed={type===b.type} onClick={()=>{setActive(i);band(i,{type})}}><svg viewBox="0 0 18 18" aria-hidden="true"><path d={paths[j]}/></svg></button>)}</div>
   </div>)}</div>{io('output')}</div>
  <footer><span>STEREO SIGNAL PATH</span><div role="group" aria-label="EQ channels">{(['left','link','right'] as const).map((key,i)=><button key={key} aria-pressed={perspective===key} onClick={()=>setPerspective(key)}>{['L','LINK','R'][i]}</button>)}</div>
   <label>TRIM <input aria-label="BD EQ PRO output trim" type="number" step={.1} min={-12} max={12} value={settings.trim} onChange={e=>onChange({...slot,bdProEq:{...settings,trim:+e.currentTarget.value}})}/></label>
  </footer>
 </section>
}
