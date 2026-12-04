import {useId,type CSSProperties,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import type {PluginProps} from './InfernoFX'
import {FxRotary} from './FxRotary'
import {slotAddress} from './audio/Automation'
import {bdVintageRoomSettings,vintageRoomRanges,vintageRoomModes,vintageRoomColors,type BDVintageRoomSettings,type VintageRoomNumber} from './audio/BDVintageRoom'
import {bdVintageRoomBank} from './factory/BDVintageRoomBank'
import './BDVintageRoom.css'

const modes=['Concert Hall','Plate','Chamber','Small Room','Slow Bloom']
const colors=['Warm / ’70','Classic / ’80','Clear / Modern']
const continuous=new Set(['amount','preDelay','highFreq','highShelf','rate','depth','lowCut','highCut'])
const pretty=(n:number,noun:string)=>noun==='%'?`${n.toFixed(1)}%`:noun==='s'||noun==='×'||noun==='Hz-LFO'||noun==='ms'?`${n.toFixed(2)} ${noun==='Hz-LFO'?'Hz':noun}`:`${+n.toFixed(1)} ${noun}`

export function BDVintageRoomFX({slot,onChange,channel,index}:PluginProps){
 const value=bdVintageRoomSettings(slot.bdVintageRoom)
 const gradient=useId(),rings=[54,45,36,27,18,8],mix=Math.max(0,Math.min(100,Number.isFinite(slot.amount)?slot.amount:50))
 const active=bdVintageRoomBank.findIndex(p=>p.slot.amount===mix&&JSON.stringify(bdVintageRoomSettings(p.slot.bdVintageRoom))===JSON.stringify(value))
 const change=(patch:Partial<BDVintageRoomSettings>)=>onChange({...slot,bdVintageRoom:{...value,...patch}})
 const load=(i:number)=>{const preset=bdVintageRoomBank[i];if(preset)onChange({...slot,amount:preset.slot.amount,bdVintageRoom:{...preset.slot.bdVintageRoom}})}
 const control=(name:string,key:VintageRoomNumber|'amount',unit:string,large=false)=>{
  const [min,max,step,initial]=key==='amount'?[0,100,1,50]:vintageRoomRanges[key]
  const n=key==='amount'?mix:value[key],text=pretty(n,unit)
  const percent=(n-min)/(max-min)
  return <label className={`bd-vintage-control${large?' bd-vintage-decay':''}`}>
   <small>{name}</small>
   <FxRotary aria-label={name} aria-valuetext={text} value={n} min={min} max={max} step={step} resetValue={initial}
    onValue={v=>key==='amount'?onChange({...slot,amount:v}):change({[key]:v})}
    automation={continuous.has(key)?slotAddress(channel,index,slot.kind,key,`Vintage Room · ${channel} · ${name}`,min,max,step):undefined}>
    {large?<svg viewBox="0 0 120 120" className="bd-vintage-rings" aria-hidden="true">
     <defs><linearGradient id={gradient} x1="0%" y1="100%" x2="100%" y2="0%"><stop stopColor="#b049f6"/><stop offset="1" stopColor="#48cafa"/></linearGradient></defs>
     {rings.map((radius,i)=><circle key={radius} cx="60" cy="60" r={radius} fill="none" stroke={`url(#${gradient})`} strokeWidth={i===5?4.7:5} opacity={.83+i*.025}/>)}
     <g style={{transform:`rotate(${-136+percent*272}deg)`,transformOrigin:'60px 60px'}}>
      <path d="M56 3L60 42L64 3Z" fill="#060610"/><path d="M60 7V17" stroke="#ebedff" strokeWidth="1.15"/>
     </g>
    </svg>:<i aria-hidden="true" className="bd-vintage-dial" style={{'--bd-vintage-angle':`${-137+percent*274}deg`} as CSSProperties}/>}
   </FxRotary>
   <output>{text}</output>
  </label>
 }
 const group=(name:string,skin:string,children:ReactNode,double=false)=><section aria-label={name} className={`bd-vintage-group ${skin}${double?' bd-vintage-double':''}`}><h3>{name}</h3><div>{children}</div></section>
 return <section className="bd-vintage-room" role="region" aria-label="BD Vintage Room">
  <header className="bd-vintage-header"><h2><i>BD</i> <b>Vintage</b> Room</h2><div><small>BD AUDIO LAB · STEREO REVERB</small><button type="button" aria-label="Enable Vintage Room" aria-pressed={slot.enabled} onClick={()=>onChange({...slot,enabled:!slot.enabled})}>{slot.enabled?'ON':'BYPASS'}</button></div></header>
  <div className="bd-vintage-board">
   <div className="bd-vintage-mix">{control('Mix','amount','%')}{control('Predelay','preDelay','ms')}</div>
   {control('Decay','decay','s',true)}
   {group('Damping','bd-vintage-plum',<>{control('High Freq','highFreq','Hz')}{control('High Shelf','highShelf','dB')}{control('Bass Freq','bassFreq','Hz')}{control('Bass Mult','bassMult','×')}</>,true)}
   {group('Shape','bd-vintage-violet',<>{control('Size','size','%')}{control('Attack','attack','%')}</>)}
   {group('Diff','bd-vintage-periwinkle',<>{control('Early','early','%')}{control('Late','late','%')}</>)}
   {group('Mod','bd-vintage-blue',<>{control('Rate','rate','Hz-LFO')}{control('Depth','depth','%')}</>)}
   {group('EQ','bd-vintage-cyan',<>{control('High Cut','highCut','Hz')}{control('Low Cut','lowCut','Hz')}</>)}
  </div>
  <footer className="bd-vintage-footer">
   <label>MODE: <select aria-label="Vintage Room mode" value={value.mode} onChange={e=>change({mode:e.currentTarget.value as BDVintageRoomSettings['mode']})}>{vintageRoomModes.map((mode,i)=><option key={mode} value={mode}>{modes[i]}</option>)}</select></label>
   <label>COLOR: <select aria-label="Vintage Room color" value={value.color} onChange={e=>change({color:e.currentTarget.value as BDVintageRoomSettings['color']})}>{vintageRoomColors.map((color,i)=><option key={color} value={color}>{colors[i]}</option>)}</select></label>
   <div className="bd-vintage-program">
    <label>PRESET: <select aria-label="Vintage Room program" value={active<0?'':active} onChange={e=>{if(e.currentTarget.value!=='')load(+e.currentTarget.value)}}><option value="" disabled>Custom</option>{bdVintageRoomBank.map((preset,i)=><option key={preset.name} title={preset.description} value={i}>{preset.name}</option>)}</select></label>
    <button type="button" aria-label="Previous Vintage Room program" onClick={()=>load(active<0?bdVintageRoomBank.length-1:(active+bdVintageRoomBank.length-1)%bdVintageRoomBank.length)}><ChevronLeft size={14}/></button>
    <button type="button" aria-label="Next Vintage Room program" onClick={()=>load((active+1)%bdVintageRoomBank.length)}><ChevronRight size={14}/></button>
   </div>
  </footer>
 </section>
}
