import {MIDI_MIN_PITCH,MIDI_MAX_PITCH,midiNoteName} from './audio/PianoPitch'
import type {NoteGlideMode} from './audio/NoteGlide'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {X} from 'lucide-react'
import {RotaryInput} from './RotaryInput'
import type {Note} from './PianoRoll'
import './piano-note-properties.css'

export const noteColors=[
 {name:'Mint',hex:'#8ce2b4',hue:146},{name:'Sky',hex:'#86cdf3',hue:201},{name:'Orchid',hex:'#cca4eb',hue:279},
 {name:'Amber',hex:'#efcd7a',hue:43},{name:'Rose',hex:'#f39ca6',hue:348},{name:'Coral',hex:'#f0ad93',hue:16},
] as const
const formatPitch=midiNoteName
type Values={pitch:number;step:number;length:number;velocity:number;volume:number;pan:number;color:number;muted:boolean;glide:NoteGlideMode|undefined}
const read=(note:Note):Values=>({pitch:note.pitch,step:note.step,length:note.length,velocity:note.velocity,
 volume:Number.isFinite(note.volume)?note.volume!:100,pan:Number.isFinite(note.pan)?note.pan!:0,
 color:Number.isInteger(note.color)&&noteColors[note.color!]?note.color!:0,muted:note.muted===true,glide:note.glide==='slide'||note.glide==='portamento'?note.glide:undefined})
export function PianoNoteProperties({note,steps,close,apply}:{note:Note;steps:number;close:()=>void;apply:(value:Partial<Note>)=>boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 const [value,setValue]=useState(()=>read(note)),[error,setError]=useState('')
 useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close()}},[])
 function update<K extends keyof Values>(key:K,next:Values[K]){setValue(old=>({...old,[key]:next}));setError('')}
 const knobs=[['Pan','pan',-100,100,'%','#65c7ef'],['Velocity','velocity',1,100,'%','#56ff9c'],['Volume','volume',0,100,'%','#f0c470'],['Pitch','pitch',MIDI_MIN_PITCH,MIDI_MAX_PITCH,'','#fe858b']] as const
 const invalid=!Number.isFinite(value.step)||!Number.isFinite(value.length)||value.step<0||value.length<1/64||value.step+value.length>steps+1e-8
 return <dialog ref={ref} className="piano-note-properties" aria-label="Note properties" onCancel={e=>{e.preventDefault();close()}}>
  <header><h2>Note properties <strong>· {formatPitch(value.pitch)}</strong></h2><button type="button" aria-label="Close note properties" onClick={close}><X size={16}/></button></header>
  <form onSubmit={e=>{e.preventDefault();if(invalid){setError('Start and duration must fit within this pattern.');return}const ref=read(note),patch=Object.fromEntries(Object.entries(value).filter(([k,v])=>v!==ref[k as keyof Values]));if(!apply(patch)){setError('This note would overlap another note at the same pitch.');return}close()}}>
   <fieldset><legend>Levels</legend>
    <div className="note-property-dials">{knobs.map(([label,key,min,max,unit,tone])=>{
     const shown=key==='pitch'?formatPitch(value.pitch):key==='pan'&&value.pan===0?'Center':value[key]+unit
     return <div className="note-property-dial" key={key} style={{'--note-knob-color':tone,'--note-knob-angle':(value[key]-min)/(max-min)*270-135+'deg'} as CSSProperties}>
      <div className="note-property-dial-face"><i aria-hidden="true"/><RotaryInput aria-label={'Note '+label.toLowerCase()} min={min} max={max} resetValue={key==='pan'?0:key==='volume'?100:note[key]} value={value[key]} aria-valuetext={shown} onValue={v=>update(key,v)}/></div>
      <b>{label==='Velocity'?'VEL':label==='Volume'?'VOL':label.toUpperCase()}</b><output>{shown}</output>
     </div>
    })}</div>
    <div className="note-property-glide" role="group" aria-label="Note glide">
     <button type="button" className="note-glide-lamp" data-mode="slide" aria-label="Slide" aria-pressed={value.glide==='slide'}
      title="Slide: bend an already sounding note on this channel over the marked duration. This target does not trigger a new note."
      onClick={()=>update('glide',value.glide==='slide'?undefined:'slide')}>
      <i aria-hidden="true"/><svg aria-hidden="true" viewBox="0 0 24 16"><path d="M2 14 22 2v12Z" fill="currentColor"/></svg><span>Slide</span>
     </button>
     <button type="button" className="note-glide-lamp" data-mode="portamento" aria-label="Portamento" aria-pressed={value.glide==='portamento'}
      title="Portamento: glide into this note from the preceding touching or overlapping note on the same channel."
      onClick={()=>update('glide',value.glide==='portamento'?undefined:'portamento')}>
      <i aria-hidden="true"/><svg aria-hidden="true" viewBox="0 0 24 16"><path d="M2 13h5c5 0 5-10 10-10h5" fill="none" stroke="currentColor" strokeWidth="2.5"/></svg><span>Portamento</span>
     </button>
    </div>
    {value.glide&&<small className="note-glide-hint">{value.glide==='slide'?'Silent target · bend the last note already sounding on this channel.':'Glide from a touching or overlapping note on this channel.'}</small>}
    <div className="note-property-meta"><label><input type="checkbox" checked={value.muted} onChange={e=>update('muted',e.target.checked)}/> Muted</label>
     <label>Color<select aria-label="Note color" style={{borderColor:noteColors[value.color].hex}} value={value.color} onChange={e=>update('color',+e.target.value)}>{noteColors.map((c,i)=><option value={i} key={c.name}>{c.name}</option>)}</select></label></div>
   </fieldset>
   <fieldset className="note-property-time"><legend>Time</legend>
    <label>Start time <input aria-label="Note start time" type="number" step="any" min={1} max={steps+1-1/64} value={Number.isFinite(value.step)?+(value.step+1).toFixed(7):''} onChange={e=>update('step',e.target.value===''?NaN:+e.target.value-1)}/><small>step</small></label>
    <label>Duration <input aria-label="Note duration" type="number" step="any" min={1/64} max={steps} value={Number.isFinite(value.length)?+value.length.toFixed(7):''} onChange={e=>update('length',e.target.value===''?NaN:+e.target.value)}/><small>steps</small></label>
   </fieldset>
   {!!error&&<p role="alert">{error}</p>}
   <footer><button type="button" onClick={()=>{setValue(read(note));setError('')}}>Reset</button><button type="submit">Accept</button></footer>
  </form>
 </dialog>
}
