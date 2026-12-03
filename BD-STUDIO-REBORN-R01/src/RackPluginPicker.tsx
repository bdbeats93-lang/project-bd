import {useEffect,useRef,useState} from 'react'
import {AudioLines,Boxes,Drum,ExternalLink,Keyboard,Guitar,Bell,Search,Upload,Waves,X} from 'lucide-react'
import {trapBank,trapGroups} from './audio/TrapBank'
import './project-vault.css'
import './rack-plugin-picker.css'

type Option={id:string;name:string;group:string;detail:string;collection?:string}
const drums:Option[]=[
 {id:'bd:kick',name:'BD Kick',group:'Drums',detail:'Short pitched kick with a clean low end'},
 {id:'bd:clap',name:'BD Clap',group:'Drums',detail:'Bright clap for backbeats'},
 {id:'bd:snare',name:'BD Snare',group:'Drums',detail:'Fast noise envelope and focused snap'},
 {id:'bd:hi-hat',name:'BD Hi-Hat',group:'Drums',detail:'Tight closed hat for rolls and accents'},
 {id:'bd:808',name:'BD 808',group:'808 & Sub',detail:'Classic falling sine drum'},
]
export type RackPickerMode='insert'|'replace'
export type RackPickerChoice={kind:'preset'|'drum';id:string;name:string}|{kind:'sample';file:File;name:string}|{kind:'slices';file:File;name:string;count:4|8|16}
const options:Option[]=[...trapBank.map(p=>({id:p.id,name:p.name,group:p.group,detail:p.description,collection:p.collection})),...drums]
const categories=['All',...new Set(['Drums',...trapGroups,'Sampler','External & MIDI'])]
const icon=(group:string)=>group==='Drums'?Drum:group==='808 & Sub'?Waves:group==='Pianos & Keys'||group==='Electric Keys'?Keyboard:group==='Guitars & Plucks'?Guitar:group==='Bells & Mallets'?Bell:group==='Sampler'?Upload:group==='External & MIDI'?ExternalLink:AudioLines

type Props={
 mode:RackPickerMode;target?:string;
 onCancel:()=>void;
 onChoose:(choice:RackPickerChoice)=>Promise<void>;
 onPreview:(choice:RackPickerChoice)=>Promise<void>;
 onExternal:()=>void;
 onMidi:()=>void;
}
export function RackPluginPicker({mode,target,onCancel,onChoose,onPreview,onExternal,onMidi}:Props){
 const [group,setGroup]=useState('All'),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState('')
 const dialog=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null),sliceFile=useRef<HTMLInputElement>(null),search=useRef<HTMLInputElement>(null),active=useRef(true)
 const [sliceCount,setSliceCount]=useState<4|8|16>(8)
 const find=query.trim().toLowerCase()
 const matches=(needle:string)=>needle.toLowerCase().includes(find)
 const current=options.filter(p=>(group==='All'||group===p.group)&&matches(p.name+' '+p.group+' '+p.detail+' '+(p.collection??'')))
 const samples=(group==='All'||group==='Sampler')&&matches('sampler slicer chops load audio file mp3 wav')
 const external=(group==='All'||group==='External & MIDI')&&matches('external vst3 synth MIDI controller hardware Waves Nexus Surge Vital')
 const action=mode==='replace'?'Replace sound':'Add to Rack'
 useEffect(()=>{
  const el=dialog.current;active.current=true;el?.showModal();search.current?.focus()
  return()=>{active.current=false;if(el?.open)el.close()}
 },[])
 const pick=async(choice:RackPickerChoice)=>{
  setBusy(true);setStatus('')
  try{await onChoose(choice)}catch(error){if(active.current)setStatus(error instanceof Error?error.message:'Could not load this instrument.')}
  finally{if(active.current)setBusy(false)}
 }
 const audition=async(choice:RackPickerChoice)=>{
  setStatus('Audition: '+choice.name)
  try{await onPreview(choice)}catch{if(active.current)setStatus('Audio preview unavailable.')}
 }
 return <dialog ref={dialog} className="project-vault-dialog rack-picker" aria-labelledby="rack-picker-title" onCancel={e=>{e.preventDefault();if(!busy)onCancel()}}>
  <header className="project-vault-header">
   <div><p>BD STUDIO · CHANNEL RACK</p><h2 id="rack-picker-title"><Boxes size={22}/> Instrument picker</h2></div>
   <button type="button" className="project-vault-close" aria-label="Close instrument picker" onClick={onCancel} disabled={busy}><X size={18}/></button>
  </header>
  <div className="rack-picker-toolbar">
   <label><Search size={14}/><input ref={search} aria-label="Search instruments" placeholder="Search presets, drums or plug-ins…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <small>{mode==='replace'&&target?'Replace '+target+' · keeps steps, notes and Mixer route':target?'Insert after '+target:'Add a new instrument channel'}</small>
  </div>
  <div className="rack-picker-body">
   <nav aria-label="Instrument categories">{categories.map(g=>{
    const Icon=icon(g)
    return <button type="button" key={g} aria-pressed={group===g} onClick={()=>setGroup(g)}><Icon size={13} aria-hidden="true"/>{g}</button>
   })}</nav>
   <div className="rack-picker-results">
    {current.map(opt=>{
     const Icon=icon(opt.group),choice:RackPickerChoice={kind:opt.id.startsWith('bd:')?'drum':'preset',id:opt.id,name:opt.name}
     return <article key={opt.id} aria-label={opt.name}>
      <div className="rack-picker-icon"><Icon size={20} aria-hidden="true"/></div><div className="rack-picker-copy">
       <strong>{opt.name}</strong><small>{opt.group}{opt.collection?' · '+opt.collection:''}</small><span>{opt.detail}</span>
      </div>
      <button type="button" aria-label={'Audition '+opt.name} onClick={()=>void audition(choice)} disabled={busy}>▶︎</button>
      <button className="project-vault-primary" type="button" aria-label={action+' · '+opt.name} onClick={()=>void pick(choice)} disabled={busy}>{action}</button>
     </article>
    })}
    {samples&&<article aria-label="BD Sampler"><div className="rack-picker-icon"><Upload size={19}/></div>
     <div className="rack-picker-copy"><strong>BD Sampler</strong><small>Sampler</small><span>Play your audio across the Piano Roll.</span></div>
     <button type="button" onClick={()=>file.current?.click()} disabled={busy}>Choose audio file</button>
     <input ref={file} type="file" hidden accept="audio/*,.wav,.wave,.mp3,.m4a,.aac,.ogg,.flac,.aif,.aiff,.opus" aria-label="Sampler audio file" onChange={e=>{
      const selected=e.currentTarget.files?.[0];e.currentTarget.value=''
      if(selected)void pick({kind:'sample',file:selected,name:selected.name})
     }}/>
    </article>}
    {samples&&mode==='insert'&&<article aria-label="BD Slicer"><div className="rack-picker-icon"><AudioLines size={19}/></div>
     <div className="rack-picker-copy"><strong>BD Slicer</strong><small>Sampler</small><span>Divide one loop into equal chops, each on its own Rack channel.</span></div>
     <select aria-label="Number of sample chops" value={sliceCount} onChange={e=>setSliceCount(+e.target.value as 4|8|16)}>{[4,8,16].map(n=><option key={n} value={n}>{n} chops</option>)}</select>
     <button type="button" onClick={()=>sliceFile.current?.click()} disabled={busy}>Slice audio file</button>
     <input ref={sliceFile} type="file" hidden accept="audio/*,.wav,.wave,.mp3,.m4a,.aac,.ogg,.flac,.aif,.aiff,.opus" aria-label="Audio file to slice" onChange={e=>{
      const selected=e.currentTarget.files?.[0];e.currentTarget.value=''
      if(selected)void pick({kind:'slices',file:selected,name:selected.name,count:sliceCount})
     }}/>
    </article>}
    {external&&<article aria-label="External instrument tools"><div className="rack-picker-icon"><ExternalLink size={19}/></div>
     <div className="rack-picker-copy"><strong>More plug-ins</strong><small>External &amp; MIDI</small><span>External VST3 workflow and MIDI controller setup.</span></div>
     <button type="button" onClick={onMidi} disabled={busy}>MIDI hardware</button>
     <button type="button" onClick={onExternal} disabled={busy}>External instruments</button>
    </article>}
    {!current.length&&!samples&&!external&&<p>No instruments match. Try a different search or category.</p>}
   </div>
  </div>
  <footer className="rack-picker-footer" role="status">{busy?'Loading sound…':status||(current.length?current.length+' sounds · Audition, then add to the Channel Rack.':'Audition a sound, then add it to the Channel Rack.')}</footer>
 </dialog>
}
