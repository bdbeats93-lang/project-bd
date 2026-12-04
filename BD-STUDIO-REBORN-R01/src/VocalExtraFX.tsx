import {AudioLines,AudioWaveform,Filter,ScanLine,Waves,Wind,type LucideIcon} from 'lucide-react'
import type {CSSProperties,ReactNode} from 'react'
import {RotaryInput} from './RotaryInput'
import {liveTreatmentDefaults,type LiveTreatmentSettings} from './audio/VocalLiveGraph'
import './vocal-extra-fx.css'

type Props={
 settings:LiveTreatmentSettings
 set:<K extends keyof LiveTreatmentSettings>(key:K,value:LiveTreatmentSettings[K])=>void
 profileState:'idle'|'working'|'ready'|'none'|'unavailable'
}
type ModuleProps={index:string;name:string;icon:LucideIcon;active:boolean;color:string;description:string;trace:string;children:ReactNode}
function Module({index,name,icon:Icon,active,color,description,trace,children}:ModuleProps){
 return <section className="vocal-extra-module" data-active={active} style={{'--fx-tint':color} as CSSProperties} aria-label={name}>
  <header><span>{index}</span><Icon size={13}/><h3>{name}</h3><span className="vocal-extra-state">{active?'ACTIVE':'BYPASS'}</span></header>
  <div className="vocal-extra-graph" aria-hidden="true">
   <svg viewBox="0 0 160 24" preserveAspectRatio="none"><path className="vocal-extra-grid" d="M0 6H160M0 12H160M0 18H160M20 0V24M40 0V24M60 0V24M80 0V24M100 0V24M120 0V24M140 0V24"/><path className="vocal-extra-trace" d={trace}/></svg>
  </div>
  <div className="vocal-extra-parameters">{children}</div>
  <small>{description}</small>
 </section>
}

function Knob({name,value,resetValue,min=0,max,unit,onValue}:{name:string;value:number;resetValue:number;min?:number;max:number;unit:string;onValue:(n:number)=>void}){
 const angle=(value-min)/(max-min)*270
 return <label className="vocal-extra-knob"><span className="treatment-face" style={{'--arc':angle+'deg','--turn':angle-135+'deg'} as CSSProperties}>
  <RotaryInput aria-label={name} title="Drag to turn · Shift for fine adjustment" aria-valuetext={value+unit} value={value} min={min} max={max} resetValue={resetValue} onValue={onValue}/>
 </span><span>{name}<output>{value}{unit}</output></span></label>
}

export function VocalExtraFX({settings:s,set,profileState}:Props){
 const phrase=profileState==='working'?'Analyzing quiet regions. Other FX are ready.':profileState==='none'?'No reliable quiet region found; noise removal bypassed.':profileState==='unavailable'?'Analysis unavailable for this source.':profileState==='ready'?'Reduces steady noise even while the voice is audible.':'Learns background noise from quiet parts of the take.'
 return <div className="vocal-extra" aria-label="Vocal restoration effects">
  <header className="vocal-extra-title"><span>BD AUDIO LAB</span><strong>VOICE RESTORATION</strong><small>Live in Audition Treated · printed with Replace in Playlist</small></header>
  <div className="vocal-extra-rack">
   <Module index="01" name="Noise Print" icon={ScanLine} active={s.noise>0&&profileState==='ready'} color="#8ef8dc" description={phrase} trace="M0 16L7 9 14 13 22 5 31 16 40 14 51 18 64 16 75 19 88 17 102 20 123 17 140 20 160 19">
    <Knob name="Noise reduction" value={s.noise} resetValue={liveTreatmentDefaults.noise} max={100} unit="%" onValue={v=>set('noise',v)}/>
   </Module>
   <Module index="02" name="De-hum" icon={Waves} active={s.dehum!==0} color="#ffbc82" description="Notches mains hum and its first three harmonics." trace="M0 6H20Q25 6 29 20Q32 6 36 6H53Q58 6 62 20Q65 6 69 6H86Q91 6 95 20Q98 6 102 6H119Q124 6 128 20Q131 6 135 6H160">
    <div className="vocal-extra-toggle" aria-label="Mains frequency">
     {([0,50,60] as const).map(f=><button type="button" key={f} aria-pressed={s.dehum===f} onClick={()=>set('dehum',f)}>{f?f+' Hz':'Off'}</button>)}
    </div>
   </Module>
   <Module index="03" name="Plosive Cut" icon={Wind} active={s.plosive>0} color="#7bddff" description="Softens prominent P/B thumps without a fixed bass cut." trace="M0 18H15L27 17 34 3 39 15 50 17 59 13 67 18H160">
    <Knob name="Plosive reduction" value={s.plosive} resetValue={liveTreatmentDefaults.plosive} max={24} unit=" dB" onValue={v=>set('plosive',v)}/>
   </Module>
   <Module index="04" name="Resonance EQ" icon={Filter} active={s.resonance>0} color="#ccb9ff" description="Sweeps a narrow cut across boxy, nasal or ringing tones." trace={'M0 6 H58 Q70 6 80 '+(6+s.resonance*.75)+' Q90 6 102 6H160'}>
    <Knob name="Resonance cut" value={s.resonance} resetValue={liveTreatmentDefaults.resonance} max={18} unit=" dB" onValue={v=>set('resonance',v)}/>
    <Knob name="Resonance frequency" value={s.resonanceFrequency} resetValue={liveTreatmentDefaults.resonanceFrequency} min={180} max={5500} unit=" Hz" onValue={v=>set('resonanceFrequency',v)}/>
   </Module>
   <Module index="05" name="Breath Tamer" icon={AudioLines} active={s.breath>0} color="#f0beff" description="Turns down quiet, airy breaths; it does not delete them." trace="M0 17H18L22 7 28 16 33 4 38 14 43 9 50 17H64L71 12 77 17 83 11 89 17H160">
    <Knob name="Breath reduction" value={s.breath} resetValue={liveTreatmentDefaults.breath} max={24} unit=" dB" onValue={v=>set('breath',v)}/>
   </Module>
   <Module index="06" name="Voice Warmth" icon={AudioWaveform} active={s.warmth>0} color="#ffab98" description="Blends in soft saturation for body without raising low-level gain." trace={'M0 22 C40 20 67 16 80 12 S116 '+(4+s.warmth*.045)+' 160 '+(2+s.warmth*.055)}>
    <Knob name="Warmth amount" value={s.warmth} resetValue={liveTreatmentDefaults.warmth} max={100} unit="%" onValue={v=>set('warmth',v)}/>
   </Module>
  </div>
 </div>
}
