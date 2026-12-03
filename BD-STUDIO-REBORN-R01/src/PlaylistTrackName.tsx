import {useState} from 'react'
import {Pencil} from 'lucide-react'
import './playlist-track-name.css'

export const PLAYLIST_TRACK_COUNT=8
const historicalNames=['Drums','808 & Bass','Keys','Melody','Vocals','FX']
export const unnamedPlaylistTracks=():string[]=>Array(PLAYLIST_TRACK_COUNT).fill('')
export const playlistTrackLabel=(name:string,index:number)=>name || `Track ${index+1}`
export const normalizePlaylistTrackName=(name:unknown)=>typeof name==='string'?name.trim().slice(0,100):''
export function readPlaylistTrackNames(data:unknown) {
  // Before custom track names, old projects always displayed the original fixed labels.
  if(!Array.isArray(data))return unnamedPlaylistTracks().map((_,i)=>historicalNames[i]??'')
  return unnamedPlaylistTracks().map((_,i)=>normalizePlaylistTrackName(data[i]))
}

export function PlaylistTrackName({name,index,onRename}:{name:string;index:number;onRename:(name:string)=>void}){
  const [draft,setDraft]=useState<string|null>(null)
  const label=playlistTrackLabel(name,index)
  const finish=()=>{if(draft===null)return;onRename(normalizePlaylistTrackName(draft));setDraft(null)}
  return <div className="playlist-track-heading">
    <b aria-hidden="true">{String(index+1).padStart(2,'0')}</b>
    {draft===null
      ? <button className="playlist-track-rename" type="button" aria-label={`Rename track ${index+1}`} title={`${label} · Click to rename`} onClick={()=>setDraft(name)}><span>{label}</span><Pencil size={10} aria-hidden="true"/></button>
      : <input className="playlist-track-name-input" aria-label={`Track ${index+1} name`} value={draft} placeholder={`Track ${index+1}`} maxLength={100}
          autoFocus onFocus={e=>e.currentTarget.select()} onChange={e=>setDraft(e.target.value)} onBlur={finish}
          onKeyDown={e=>{e.stopPropagation();if(e.nativeEvent.isComposing)return;if(e.key==='Enter'){e.preventDefault();finish()}else if(e.key==='Escape'){e.preventDefault();setDraft(null)}}}/>}
  </div>
}
