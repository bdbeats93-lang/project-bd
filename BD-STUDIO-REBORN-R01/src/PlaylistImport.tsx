import {useRef,useState} from 'react'
import {Upload} from 'lucide-react'

const bars=Array.from({length:16},(_,i)=>i);
const beats=[0,1,2,3];
const accept='audio/*,.wav,.wave,.mp3,.m4a,.aac,.ogg,.flac,.aif,.aiff,.opus';

export function PlaylistImport({tracks,onImport,disabled,busy}:{tracks:readonly string[];onImport:(files:File[],track:number,position:number)=>void;disabled:boolean;busy:boolean}){
 const input=useRef<HTMLInputElement>(null)
 const [track,setTrack]=useState(6),[bar,setBar]=useState(0),[beat,setBeat]=useState(0)
 const locked=disabled||busy
 return <section className="playlist-import" aria-label="Playlist audio import" aria-busy={busy}>
  <button type="button" disabled={locked} onClick={()=>input.current?.click()} title="Add audio files to the chosen Playlist track, bar and beat.">
   <Upload size={13} aria-hidden="true"/> {busy?'Importing audio…':'Import audio / samples'}
  </button>
  <input ref={input} hidden type="file" accept={accept} multiple aria-label="Choose audio files for Playlist" onChange={e=>{
    const files=Array.from(e.currentTarget.files??[])
    e.currentTarget.value=''
    if(files.length&&!locked)onImport(files,track,bar*4+beat)
  }}/>
  <label>Track <select aria-label="Audio import track" disabled={locked} value={track} onChange={e=>setTrack(+e.target.value)}>{tracks.map((label,i)=><option key={label} value={i}>{label}</option>)}</select></label>
  <label>Bar <select aria-label="Audio import start bar" disabled={locked} value={bar} onChange={e=>setBar(+e.target.value)}>{bars.map(i=><option key={i} value={i}>{i+1}</option>)}</select></label>
  <label>Beat <select aria-label="Audio import start beat" disabled={locked} value={beat} onChange={e=>setBeat(+e.target.value)}>{beats.map(i=><option key={i} value={i}>{i+1}</option>)}</select></label>
 </section>
}
