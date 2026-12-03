import {useEffect,useRef,useState} from 'react'
import {ListMusic,X} from 'lucide-react'
import './project-vault.css'
import './piano-channel-selector.css'

type Props={instrument:string;tracks:readonly string[];suggestedTrack:number;bars:number;onClose:()=>void;onSend:(track:number,bar:number)=>void}
export function InstrumentPatternSend({instrument,tracks,suggestedTrack,bars,onClose,onSend}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [track,setTrack]=useState(suggestedTrack),[bar,setBar]=useState(0)
 useEffect(()=>{
  const el=dialog.current
  el?.showModal()
  return()=>{if(el?.open)el.close()}
 },[])
 return <dialog ref={dialog} className="project-vault-dialog instrument-pattern-dialog" aria-labelledby="instrument-pattern-heading" onCancel={e=>{e.preventDefault();onClose()}}>
   <header className="project-vault-header">
    <div><p>BD STUDIO · PIANO ROLL</p><h2 id="instrument-pattern-heading"><ListMusic size={19}/> Send pattern to Playlist</h2></div>
    <button type="button" className="project-vault-close" aria-label="Close Send pattern" onClick={onClose}><X size={18}/></button>
   </header>
   <form className="project-vault-body" onSubmit={e=>{e.preventDefault();onSend(track,bar)}}>
    <p className="project-vault-intro">Copy {instrument}’s notes into a new editable pattern. Your source notes and other channels stay in place.</p>
    <div className="instrument-pattern-placement">
     <label>Track <select aria-label="Pattern destination track" value={track} onChange={e=>setTrack(+e.target.value)}>{tracks.map((label,i)=><option key={i} value={i}>{label}</option>)}</select></label>
     <label>Bar <select aria-label="Pattern destination bar" value={bar} onChange={e=>setBar(+e.target.value)}>{Array.from({length:17-bars},(_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
     <small>{bars} {bars===1?'bar':'bars'} · editable MIDI pattern</small>
    </div>
    <button type="submit" className="project-vault-primary">Add pattern to Playlist</button>
   </form>
 </dialog>
}
