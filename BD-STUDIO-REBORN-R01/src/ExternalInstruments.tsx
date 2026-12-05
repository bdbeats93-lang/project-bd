import {useEffect,useRef,useState} from 'react'
import {Disc3,ExternalLink,X} from 'lucide-react'
import type {InstalledPlugin,PluginSelection,VstEditorState} from './ExternalVst'
import type {AudioEngine} from './audio/AudioEngine'
import {beginVstLive,forgetVstProjectBinding,savedVstBinding,stopVstLive} from './VstLivePreview'
import type {Note} from './PianoRoll'
import directory from './external-instruments.json'
import './external-instruments.css'

type Props={
 engine:AudioEngine
 onClose:()=>void
 onMidi:()=>void
 onImport:()=>void
 initialCandidate?:InstalledPlugin
 initialPlugin?:PluginSelection
 rackMode:boolean
 onRackLive:(selection:PluginSelection,savedChannel?:string)=>Promise<void>
 canAddSample:boolean
 onSample:(name:string,buffer:AudioBuffer)=>void
 onRendered:(name:string,buffer:AudioBuffer,track:number,bar:number)=>void
 notes:readonly Note[]
 bpm:number
 tracks:readonly string[]
}

export function ExternalInstruments({engine,onClose,onMidi,onImport,onRendered,onSample,initialCandidate,initialPlugin,rackMode,onRackLive,canAddSample,notes,bpm,tracks}:Props) {
 const dialog=useRef<HTMLDialogElement>(null)
 const [plugin,setPlugin]=useState<PluginSelection|null>(initialPlugin??null)
 const [editor,setEditor]=useState<VstEditorState|null>(null)
 const [track,setTrack]=useState(7),[bar,setBar]=useState(0),[tail,setTail]=useState(1.5)
 const [installed,setInstalled]=useState<InstalledPlugin[]|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 const [query,setQuery]=useState('')
 const pickedCandidate=useRef<string>()
 const matches=directory.filter(item=>query.trim().toLowerCase().split(/\s+/).every(term=>[item.name,item.sound,item.edition].join(' ').toLowerCase().includes(term)))
 const available=window.bdVst
 const saved=savedVstBinding()
 useEffect(()=>{
  let active=true
  setEditor(null)
  if(!available?.editorState||!plugin)return
  const get=available.editorState
  const update=()=>{void get(plugin.id).then(value=>{if(active)setEditor(value)}).catch(()=>{})}
  update()
  const timer=window.setInterval(update,400)
  return ()=>{active=false;window.clearInterval(timer)}
 },[available,plugin])
 const playable=notes.filter(n=>!n.muted&&n.velocity>0)
 const close=()=>{if(!busy){dialog.current?.close();onClose()}}
 useEffect(()=>{
  const panel=dialog.current
  const origin=document.querySelector<HTMLElement>('.menu button[aria-controls="studio-menu"]:nth-child(7)')
  panel?.showModal()
  return ()=>{if(panel?.open)panel.close();if(document.activeElement===document.body)origin?.focus()}
 },[])
 const scan=async()=>{
  if(!available?.scanInstalled||busy)return
  setBusy(true);setError('')
  try{setInstalled(await available.scanInstalled())}
  catch{setError('Installed VST3 folders could not be scanned. Choose a plug-in file manually.')}
  finally{setBusy(false)}
 }
 const pick=async(candidateId?:string)=>{
  if(!available||busy)return
  setBusy(true);setError('')
  try{
   const selected=await available.choose('instrument',candidateId)
   if(selected){if('error' in selected)setError(selected.error);else{setPlugin(selected);if(rackMode)await onRackLive(selected)}}
  }catch(problem){setError(problem instanceof Error?problem.message:'The desktop plug-in picker could not open.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  if(!initialCandidate||pickedCandidate.current===initialCandidate.id)return
  pickedCandidate.current=initialCandidate.id
  void pick(initialCandidate.id)
 },[initialCandidate])
 const showEditor=async()=>{
  if(!available?.openEditor||!plugin)return
  setError('')
  try{const response=await available.openEditor(plugin.id);if('error' in response)setError(response.error)}
  catch{setError('The native VST3 editor did not open.')}
 }
 const loadPreset=async()=>{
  if(!available?.loadPreset||!plugin||busy)return
  setBusy(true);setError('')
  try{
   const response=await available.loadPreset(plugin.id)
   if(response){if('error' in response)setError(response.error);else if(rackMode)await onRackLive(plugin);else stopVstLive(engine)}
  }catch(problem){setError(problem instanceof Error?problem.message:'Could not load the VST3 preset.')}
  finally{setBusy(false)}
 }
 const enableLive=async(restore=false)=>{
  if(!available?.startLive||busy)return
  setBusy(true);setError('')
  try{
   let selected=plugin
   if(restore){
    if(!saved||!available.restoreProject)return
    const response=await available.restoreProject(saved)
    if(!response)return
    if('error' in response)throw Error(response.error)
    setPlugin(response);selected=response
   }
   if(!selected)return
   if(restore&&saved?.rackChannelId)await onRackLive(selected,saved.rackChannelId)
   else if(rackMode)await onRackLive(selected)
   else await beginVstLive(engine,selected)
   onClose()
  }catch(problem){setError(problem instanceof Error?problem.message:'The native instrument could not start.')}
  finally{setBusy(false)}
 }
 const bounce=async(asSample=false)=>{
  if(!available?.renderInstrument||!plugin||busy||(asSample?!canAddSample:!playable.length))return
  setBusy(true);setError('')
  try{
   const phrase=asSample?{notes:[{pitch:60,step:0,length:16,velocity:85}],bpm:120,tail:.5}:
    {notes:playable.map(({pitch,step,length,velocity})=>({pitch,step,length,velocity})),bpm,tail}
   const result=await available.renderInstrument(plugin.id,phrase)
   if('error' in result)throw new Error(result.error)
   if(result.sampleRate!==48000||result.audio.byteLength%8||result.audio.byteLength<8||result.audio.byteLength>16*1024*1024)throw new Error('Invalid instrument render.')
   const samples=new Float32Array(result.audio.slice().buffer)
   if(!samples.every(Number.isFinite))throw new Error('Invalid instrument samples.')
   const frames=samples.length/2,buffer=new AudioBuffer({numberOfChannels:2,length:frames,sampleRate:result.sampleRate})
   buffer.copyToChannel(samples.subarray(0,frames),0)
   buffer.copyToChannel(samples.subarray(frames),1)
   if(asSample)onSample(plugin.name,buffer)
   else onRendered(plugin.name,buffer,track,bar)
  }catch(problem){setError(problem instanceof Error?problem.message:'The VST3 render failed.')}
  finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="project-vault-dialog external-instruments" aria-labelledby="external-instrument-heading" onCancel={e=>{e.preventDefault();close()}}>
  <header className="project-vault-header"><div><p>BD STUDIO · PRODUCER TOOLS</p><h2 id="external-instrument-heading"><Disc3 size={22}/> External instruments</h2></div>
   <button type="button" className="project-vault-close" aria-label="Close External instruments" onClick={close} disabled={busy}><X size={18}/></button>
  </header>
  <div className="project-vault-body">
   {available?.renderInstrument&&<section className="external-workflow" aria-label="Desktop instrument render">
    <strong>Desktop · VST3 instruments</strong>
    <p>{rackMode?'This instrument is added as live VST3, not a WAV. The original editor is still an external native window in this build. Close it and click Resume Rack instrument to hear its edited preset.':'Choose an instrument to play it through BD Keys. The original editor opens in a separate native window.'}</p>
    {available.scanInstalled&&<div className="installed-vst">
     <button type="button" disabled={busy} onClick={()=>void scan()}>{installed?'Rescan installed VST3':'Scan installed VST3'}</button>
     {installed!==null&&(installed.length?<ul aria-label="Installed VST3 plug-ins">{installed.map(item=><li key={item.id}>
      <button type="button" disabled={busy} onClick={()=>void pick(item.id)}>{item.name}<small>{item.scope}</small></button>
     </li>)}</ul>:<p role="status">No VST3 bundles found in the default folders. Try the manual picker below.</p>)}
    </div>}
    <div className="external-actions">
     {initialCandidate&&!plugin&&<button type="button" onClick={()=>void pick(initialCandidate.id)} disabled={busy}>Choose {initialCandidate.name}</button>}
     <button type="button" onClick={()=>void pick()} disabled={busy}>{plugin?'Change VST3 instrument':'Choose VST3 instrument'}</button>
     {plugin&&<small>{plugin.name}</small>}
     {plugin&&available.openEditor&&<button type="button" disabled={busy||editor?.open} onClick={()=>void showEditor()}>Open original editor · external window</button>}
     {plugin&&available.loadPreset&&<button type="button" disabled={busy||editor?.open} onClick={()=>void loadPreset()}>Load VST3 preset…</button>}
     {plugin&&available.startLive&&<button type="button" disabled={busy||editor?.open} onClick={()=>void enableLive()}>{busy?'Preparing native instrument…':rackMode?'Resume Rack instrument':'Enable live BD Keys (Pattern / Song)'}</button>}
     {available.stopLive&&<button type="button" disabled={busy} onClick={()=>stopVstLive(engine)}>Disable live preview</button>}
     {editor&&<small role="status">{editor.visible?plugin?.name+' editor visible':editor.open?'Opening native editor…':editor.presetName?'Preset ready: '+editor.presetName:editor.retained?'Editor settings ready':''}</small>}
    </div>
    {saved&&available.restoreProject&&<div className="external-actions">
     <small>Project VST3: {saved.pluginFile} {saved.presetName}</small>
     <button type="button" disabled={busy} onClick={()=>void enableLive(true)}>{busy?'Preparing native instrument…':'Restore project VST3'}</button>
     <button type="button" disabled={busy} onClick={()=>{forgetVstProjectBinding(engine);onClose()}}>Remove project VST3</button>
    </div>}
    {!rackMode&&<><div className="external-actions">
     <label>Track <select aria-label="VST3 destination track" disabled={busy} value={track} onChange={e=>setTrack(+e.target.value)}>{tracks.map((label,i)=><option key={i} value={i}>{label}</option>)}</select></label>
     <label>Bar <select aria-label="VST3 destination bar" disabled={busy} value={bar} onChange={e=>setBar(+e.target.value)}>{Array.from({length:16},(_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
     <label>Tail <select aria-label="VST3 effect tail" disabled={busy} value={tail} onChange={e=>setTail(+e.target.value)}>{[0,1.5,4].map(t=><option key={t} value={t}>{t} s</option>)}</select></label>
     <button type="button" className="project-vault-primary" disabled={busy||!plugin||!playable.length} onClick={()=>void bounce(false)}>{busy?'Working…':'Render to Playlist'}</button>
    </div>
    <div className="external-actions">
     <button type="button" disabled={busy||!plugin||!canAddSample} onClick={()=>void bounce(true)}>Sample to Rack</button>
     <small>Records one C4 note as a pitched sampler channel. It does not host the plug-in live.</small>
    </div></>}
    {error&&<p className="is-error" role="alert">{error}</p>}
   </section>}
   <p className="project-vault-intro">These third-party plug-ins are not included. Install and license them separately from their developers.</p>
   <label className="external-search">Find an external instrument<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Piano, bells, bass…"/></label>
   {!matches.length&&<p role="status">No instruments match this search.</p>}
   <ul className="external-directory">{matches.map(plugin=><li key={plugin.name}>
    <a href={plugin.url} target="_blank" rel="noopener noreferrer">{plugin.name}<ExternalLink size={12}/></a>
    <small>{plugin.edition}</small><span>{plugin.sound}</span>
   </li>)}</ul>
   <section className="external-workflow" aria-label="External instrument MIDI and WAV workflow">
    <strong>{available?'Use a specific patch in another DAW':'Browser · MIDI out, WAV back in'}</strong>
    <p>{!available?'The browser cannot load VST3 instruments. ':''}Export the active Piano Roll as MIDI, play it through the plug-in in a compatible desktop DAW at {bpm} BPM, then import its WAV here.</p>
    <div className="external-actions">
     <button type="button" onClick={onMidi} disabled={busy||!playable.length}>Export Piano Roll MIDI</button>
     <button type="button" onClick={()=>{close();onImport()}} disabled={busy}>Go to Playlist import</button>
     {!playable.length&&<small>Add notes in the Piano Roll to export MIDI.</small>}
    </div>
   </section>
  </div>
 </dialog>
}
