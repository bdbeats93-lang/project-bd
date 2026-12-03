import {ExportPanel} from './ExportPanel'
import {MidiHardware} from './MidiHardware'
import {FloatingWindow} from './FloatingWindow'
import {AutomationPanel} from './AutomationPanel'
import type {Lane} from './audio/Automation'
import {VocalStudio} from "./VocalStudio"
import type {AudioClip} from "./audio/AudioEngine"
import {encodeMidi,decodeMidi} from './audio/Midi'
import {packAudio,unpackAudio,packFile,unpackFile,download,autosave,recover} from './audio/ProjectIO'
import {AudioSettings} from './AudioSettings'
import {defaultDevices} from './audio/Devices'
import {InstrumentPanel} from './InstrumentPanel'
import {defaultVoice,type VoiceSettings} from './audio/Instruments'
import {MixerPanel} from './MixerPanel'
import {type StripSettings} from './audio/Mixer'
import { PianoRoll, type Note } from './PianoRoll'
import { useEffect, useRef, useState } from 'react'
import { Activity, AudioWaveform, Disc3, Folder, Keyboard, LayoutGrid, ListMusic, Pause, Play, Plus, Save, Search, SlidersHorizontal, Square, Upload, Volume2, Waves, X, Copy, Trash2 } from 'lucide-react'
import { AudioEngine, type DrumChannel } from './audio/AudioEngine'

type Pattern = {id:string; name:string; channels:DrumChannel[]; notes:Note[]}
type Clip = {track:number; bar:number; pattern:string}
type Asset = { name: string; type: string; file: File }
const engine = new AudioEngine()
const makeSteps = (...active: number[]) => Array.from({ length: 16 }, (_, i) => active.includes(i))
const initialChannels = (): DrumChannel[] => [
  { id: 'kick', name: 'Kick', volume: 90, muted: false, steps: makeSteps(0, 8) },
  { id: 'snare', name: 'Snare', volume: 82, muted: false, steps: makeSteps(4, 12) },
  { id: 'clap', name: 'Clap', volume: 72, muted: false, steps: makeSteps(4, 12) },
  { id: 'hat', name: 'Hi-Hat', volume: 68, muted: false, steps: makeSteps(0, 2, 4, 6, 8, 10, 12, 14) },
  { id: '808', name: '808', volume: 85, muted: false, steps: makeSteps(0, 8) },
]

function App() {
 const [exportOpen,setExportOpen]=useState(false)
 const [audioOpen,setAudioOpen]=useState(false),[devices,setDevices]=useState(defaultDevices)
  const [voiceSettings,setVoiceSettings]=useState<VoiceSettings>(defaultVoice)
  useEffect(()=>engine.setInstrument(voiceSettings),[voiceSettings])
  const [notes,setNotes] = useState<Note[]>([])
  useEffect(()=>engine.setNotes(notes),[notes])
  const [bpm, setBpm] = useState(130)
  const [playing, setPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [floating,setFloating]=useState(false)
  const [midiOpen,setMidiOpen]=useState(false)
  const [automationOpen,setAutomationOpen]=useState(false)
  const [lanes,setLanes]=useState<Lane[]>([])
  useEffect(()=>engine.setAutomation(lanes),[lanes])
  const [mix,setMix]=useState<Record<string,StripSettings>>({})
  useEffect(()=>engine.setMix(mix),[mix])
  const [master, setMaster] = useState(78)
  const [activePanel, setActivePanel] = useState('Playlist')
  const [fileMenu, setFileMenu] = useState(false)
  const [browserWidth,setBrowserWidth]=useState(184)
  const [mixerWidth,setMixerWidth]=useState(320)
  const [rackOpen,setRackOpen]=useState(true)
  const [search,setSearch]=useState('')
  const [rackHeight, setRackHeight] = useState(250)
  const [mixerOpen, setMixerOpen] = useState(true)
  const openRef = useRef<HTMLInputElement>(null)
  const [browserOpen, setBrowserOpen] = useState(true)
  const [channels, setChannels] = useState<DrumChannel[]>(initialChannels)
  const [assets, setAssets] = useState<Asset[]>([])
  const [projectName, setProjectName] = useState('Untitled Project')
  const [toast, setToast] = useState('')
  const [selectedChannel, setSelectedChannel] = useState('kick')
  const [patternName, setPatternName] = useState('Pattern 1')
  const [patternId,setPatternId]=useState('p1')
  const [bank,setBank]=useState<Pattern[]>([])
  const [clips,setClips]=useState<Clip[]>([])
  const [audioClips,setAudioClips]=useState<AudioClip[]>([])
  useEffect(()=>engine.setAudioClips(audioClips),[audioClips])
  const [song,setSong]=useState(false)
  const [bar,setBar]=useState(-1)
  const patterns=[...bank,{id:patternId,name:patternName,channels,notes}]
  useEffect(()=>{engine.setArrangement(song,patterns,clips);engine.setBarListener(setBar)},[song,bank,patternId,patternName,channels,notes,clips])
  const switchPattern=(id:string)=>{const p=patterns.find(x=>x.id===id);if(!p||id===patternId)return;setBank(patterns.filter(x=>x.id!==id));setPatternId(id);setPatternName(p.name);setChannels(p.channels);setNotes(p.notes)}
  const createPattern=(copy:boolean)=>{setBank(patterns);setPatternId(crypto.randomUUID());setPatternName('Pattern '+(patterns.length+1));if(!copy){setChannels(channels.map(c=>({...c,steps:makeSteps()})));setNotes([])}}
  const toggleClip=(track:number,bar:number)=>setClips(old=>old.some(c=>c.track===track&&c.bar===bar)?old.filter(c=>c.track!==track||c.bar!==bar):[...old,{track,bar,pattern:patternId}])
  const fileRef = useRef<HTMLInputElement>(null)
  const channelFileRef = useRef<HTMLInputElement>(null)
  const selectedRef = useRef('kick')
  const showToast = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2600) }

  useEffect(() => {
    engine.setBeatListener(() => {})
    engine.setStepListener(setCurrentStep)
    return () => engine.dispose()
  }, [])
  useEffect(() => { engine.setChannels(channels) }, [channels])
  const start = async () => {
    try { await engine.initialize(); engine.setBpm(bpm); engine.setMasterVolume(master/100); engine.setChannels(channels); engine.startSequencer(); setPlaying(true) }
    catch { showToast('Audio could not start. Check browser audio permissions.') }
  }
  const stop = () => { engine.stop(); setPlaying(false); setCurrentStep(-1) }
  const togglePlay = () => playing ? stop() : void start()
  const updateChannel = (id: string, patch: Partial<DrumChannel>) => setChannels(old => old.map(c => c.id === id ? { ...c, ...patch } : c))
  const toggleStep = (id: string, step: number) => setChannels(old => old.map(c => c.id === id ? { ...c, steps: c.steps.map((v, i) => i === step ? !v : v) } : c))
  const snapshot = async (name=projectName) => ({format:'bd-studio-project',version:11,lanes,audioClips:audioClips.map(c=>({...c,buffer:packAudio(c.buffer)})),name,bpm,master,voiceSettings,mix,patternId,patternName,clips,notes,channels:channels.map(c=>({...c,sample:packAudio(c.sample)})),bank:bank.map(p=>({...p,channels:p.channels.map(c=>({...c,sample:packAudio(c.sample)}))})),assets:await Promise.all(assets.map(a=>packFile(a.file))),instrumentSample:packAudio(engine.getInstrumentSample())})
  const saveProject = async (rename=false) => {const name=rename?window.prompt('Save project as',projectName):projectName;if(!name)return;try{const data=await snapshot(name);download(new Blob([JSON.stringify(data)],{type:'application/json'}),name.replace(/[^a-z0-9-_]/gi,'_')+'.bdstudio.json');setProjectName(name);showToast('Project downloaded with samples.')}catch{showToast('Save failed.')}}
  const [autoEnabled,setAutoEnabled]=useState(false)
  useEffect(()=>{if(!autoEnabled)return;const t=window.setTimeout(()=>{void snapshot().then(autosave).catch(()=>showToast('Autosave failed: browser storage unavailable or full.'))},2000);return()=>clearTimeout(t)},[autoEnabled,projectName,bpm,master,voiceSettings,mix,patternId,patternName,clips,notes,channels,bank,assets,audioClips,lanes])
  const midiRef=useRef<HTMLInputElement>(null)
  const exportMidi=()=>{download(new Blob([encodeMidi(notes,bpm)],{type:'audio/midi'}),patternName+'.mid');showToast('Active pattern MIDI exported.')}
  const importMidi=async(file?:File)=>{if(!file)return;try{const result=decodeMidi(new Uint8Array(await file.arrayBuffer()));if(!confirm('Replace active pattern notes with MIDI? Only first bar, C3–B5.'))return;stop();setNotes(result.notes);if(result.bpm)setBpm(Math.max(40,Math.min(300,result.bpm)));showToast(`Imported ${result.notes.length} notes; ${result.omitted} omitted.`)}catch{showToast('Invalid or unsupported MIDI file.')}}

  const importFiles = (list: FileList | null) => { if (!list) return; const incoming = Array.from(list).map(file => ({ name: file.name, type: file.type || 'audio file', file })); setAssets(old => [...old, ...incoming]); showToast(`${incoming.length} audio file(s) imported.`) }
  const assignSample = async (file?: File) => {
    if (!file) return
    const channel = channels.find(c => c.id === selectedRef.current); if (!channel) return
    try { const sample = await engine.loadSample(file); updateChannel(channel.id, { sample }); setAssets(old => [...old, { name: file.name, type: file.type || 'audio', file }]); showToast(`${file.name} loaded into ${channel.name}.`) }
    catch { showToast('Could not decode this audio file. Try WAV or MP3.') }
  }
  const addChannel = () => {
    const id = `channel-${Date.now()}`; setChannels(old => [...old, { id, name: `Sampler ${old.length - 4}`, volume: 80, muted: false, steps: makeSteps() }]); setSelectedChannel(id); selectedRef.current = id
  }
  const duplicatePattern = () => createPattern(true)
  const clearPattern = () => setChannels(old => old.map(c => ({ ...c, steps: makeSteps() })))
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject() }
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) { e.preventDefault(); togglePlay() }
      if (e.key === 'Escape') stop()
    }
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler)
  })

  const newProject = () => { if (!window.confirm('Start a new empty project? Save your current work first.')) return; stop(); setProjectName('Untitled Project'); setVoiceSettings(defaultVoice); engine.setInstrumentSample(undefined); setMix({}); setLanes([]); setChannels(initialChannels().map(c => ({...c, steps: makeSteps()}))); setAssets([]); setNotes([]); setBpm(130); setMaster(78); engine.setMasterVolume(.78); setPatternName('Pattern 1'); setPatternId('p1'); setBank([]); setClips([]); setAudioClips([]); setSong(false); setFileMenu(false) }
  const openProject = async (file?: File, recovered?:unknown) => { if (!file && !recovered) return; try { const d = file?JSON.parse(await file.text()):recovered; if (d.format !== 'bd-studio-project' || !Array.isArray(d.channels) || !d.channels.every((c: DrumChannel) => typeof c.name === 'string' && Array.isArray(c.steps) && c.steps.length === 16)) throw Error(); stop(); setVoiceSettings({...defaultVoice,...d.voiceSettings}); engine.setInstrumentSample(undefined); setLanes(Array.isArray(d.lanes)?d.lanes:[]); setMix(d.mix && typeof d.mix==='object'?d.mix:{}); setProjectName(String(d.name || 'Untitled')); setBpm(Math.max(40, Math.min(300, Number(d.bpm)||130))); setMaster(Number(d.master)||0); engine.setMasterVolume((Number(d.master)||0)/100); setChannels(d.channels.map((c: any) => ({...c, sample: unpackAudio(c.sample)}))); setAssets(Array.isArray(d.assets)?d.assets.map((a:any)=>({name:a.name,type:a.type,file:unpackFile(a)})):[]); engine.setInstrumentSample(unpackAudio(d.instrumentSample)); setNotes(Array.isArray(d.notes)?d.notes.filter((n: Note)=>Number.isInteger(n.pitch)&&n.pitch>=48&&n.pitch<=83&&Number.isInteger(n.step)&&n.step>=0&&n.step<16&&Number.isInteger(n.length)&&n.length>0&&n.length<=16-n.step&&Number.isFinite(n.velocity)&&n.velocity>=1&&n.velocity<=100):[]); setPatternName(String(d.patternName || 'Pattern 1')); setPatternId(String(d.patternId||'p1')); setBank(Array.isArray(d.bank)?d.bank.filter((p:Pattern)=>typeof p.id==='string'&&Array.isArray(p.channels)&&Array.isArray(p.notes)).map((p:any)=>({...p,channels:p.channels.map((c:any)=>({...c,sample:unpackAudio(c.sample)}))})):[]); setClips(Array.isArray(d.clips)?d.clips.filter((c:Clip)=>Number.isInteger(c.bar)&&c.bar>=0&&c.bar<16&&Number.isInteger(c.track)&&c.track>=0&&c.track<8):[]); setAudioClips(Array.isArray(d.audioClips)?d.audioClips.map((c:any)=>({...c,buffer:unpackAudio(c.buffer)})).filter((c:AudioClip)=>c.buffer&&c.duration>0&&c.offset>=0&&c.offset+c.duration<=c.buffer.duration+.001&&c.start>=0&&c.start<64&&c.track>=0&&c.track<4):[]); setSong(false); showToast('Project opened.'); } catch { showToast('Invalid project file.'); } }
  return <main className="app-shell">
 {audioOpen && <AudioSettings engine={engine} settings={devices} onChange={setDevices} onClose={()=>setAudioOpen(false)}/>}
    <header className="topbar"><div className="brand"><div className="brand-mark">BD</div><div><b>BD STUDIO</b><small>BY BD BEATS</small></div></div><nav className="menu">{['FILE','EDIT','ADD','PATTERNS','VIEW','OPTIONS','TOOLS','HELP'].map(item => <button key={item} onClick={() => item === 'FILE' ? setFileMenu(v => !v) : item === 'OPTIONS' ? setAudioOpen(true) : item === 'VIEW' ? setBrowserOpen(v => !v) : showToast(`${item} tools are being developed.`)}>{item}</button>)}</nav>{fileMenu && <div className="file-dropdown">{[["New project",newProject],["Open project…",()=>openRef.current?.click()],["Save",()=>saveProject()],["Save as…",()=>saveProject(true)],[autoEnabled?"Disable autosave":"Enable autosave",()=>setAutoEnabled(v=>!v)],["Recover autosave",()=>void recover().then(d=>d?openProject(undefined,d):showToast("No autosave found")).catch(()=>showToast("Recovery failed"))],["Import MIDI…",()=>midiRef.current?.click()],["Export pattern MIDI…",exportMidi],["BD Export Pro…",()=>setExportOpen(true)]].map(([label,action])=><button key={String(label)} onClick={()=>{(action as ()=>void)();setFileMenu(false)}}>{String(label)}</button>)}</div>}<input ref={midiRef} type="file" hidden accept=".mid,.midi" onChange={e=>{void importMidi(e.target.files?.[0]);e.target.value=""}}/><input ref={openRef} type="file" hidden accept=".json" onChange={e=>{void openProject(e.target.files?.[0]);e.target.value=""}}/><div className="top-actions"><span className="trial-tag">PROFESSIONAL / BETA</span></div></header>
    <section className="transport"><div className="transport-group"><button className="transport-btn" onClick={togglePlay} title="Play / Pause">{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button className="transport-btn stop-btn" onClick={stop} title="Stop"><Square size={14} fill="currentColor"/></button></div><div className="tempo-control"><label>BPM</label><input aria-label="Tempo BPM" type="number" min="40" max="300" value={bpm} onChange={e => { const n = Math.max(40, Math.min(300, Number(e.target.value) || 40)); setBpm(n); engine.setBpm(n) }}/></div><button className="small-toggle" title="Sequencer"><Activity size={16}/></button><div className="time-display"><span>{currentStep < 0 ? 'STOP' : `STEP ${String(currentStep + 1).padStart(2, '0')}`}</span><small>16 STEP</small></div><div className="transport-spacer"/><div className="mode-switch"><button className={song?"active":""} onClick={()=>{stop();setSong(true)}}>SONG</button><button className={!song?"active":""} onClick={()=>{stop();setSong(false)}}>PAT</button></div><div className="master-control"><Volume2 size={15}/><input aria-label="Master volume" type="range" min="0" max="100" value={master} onChange={e => { const v = Number(e.target.value); setMaster(v); engine.setMasterVolume(v / 100) }}/><b>{master}%</b></div></section>
    <div className="workspace">
      {browserOpen && <aside className="browser" style={{width:browserWidth,minWidth:browserWidth}}><div className="browser-head"><span>BROWSER</span><button className="icon-btn" onClick={() => setBrowserOpen(false)}>×</button></div><div className="searchbox"><Search size={14}/><input placeholder="Search sounds and files" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="browser-section"><span className="section-label">PROJECT</span><button className="browser-item"><Disc3 size={15}/> {projectName}</button></div><div className="browser-section"><span className="section-label">SOUND CATEGORIES</span>{['Drums','Kicks','Snares','Claps','Hi-Hats','Percussion','808 & Bass','Melodies','Piano','Synths','Vocals','FX'].filter(x=>x.toLowerCase().includes(search.toLowerCase())).map(x => <button className="browser-item" key={x} onClick={() => showToast(`${x}: import your own samples to build this library.`)}><Folder size={14}/>{x}</button>)}</div><div className="browser-section"><div className="section-row"><span className="section-label">IMPORTED FILES</span><button className="icon-btn" onClick={() => fileRef.current?.click()}><Plus size={15}/></button></div>{assets.length === 0 ? <p className="empty-note">Your imported samples will appear here.</p> : assets.filter(a=>a.name.toLowerCase().includes(search.toLowerCase())).map((asset, i) => <button className="browser-item asset-item" key={`${asset.name}-${i}`} onClick={() => void engine.previewFile(asset.file)}><AudioWaveform size={14}/><span>{asset.name}</span><Play size={11}/></button>)}<button className="import-btn" onClick={() => fileRef.current?.click()}><Upload size={14}/> Import audio files</button><input ref={fileRef} hidden type="file" accept="audio/*" multiple onChange={e => importFiles(e.target.files)}/></div><div className="browser-footer"><span className="status-dot"/> AUDIO ENGINE READY</div></aside>}{browserOpen && <div className="vertical-split" role="separator" aria-label="Resize browser" onPointerDown={e=>{const x=e.clientX,w=browserWidth;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setBrowserWidth(Math.max(140,Math.min(320,w+ev.clientX-x)));e.currentTarget.onpointerup=e.currentTarget.onpointercancel=()=>{e.currentTarget.onpointermove=null}}}/>}
      <section className="main-area"><div className="project-strip"><div className="project-title"><Disc3 size={16}/><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/></div><div className="project-tools"><button onClick={() => saveProject()}><Save size={14}/> Save</button><button onClick={() => setBrowserOpen(v => !v)}><Search size={14}/></button></div></div><div className="module-tabs"><button onClick={()=>{setFloating(v=>!v);setMixerOpen(true)}}>Float Mixer</button><button onClick={()=>setAutomationOpen(v=>!v)}>Automation</button><button onClick={()=>setMidiOpen(v=>!v)}>MIDI Hardware</button>{['Workspace','Channel Rack','Piano Roll','Playlist','Mixer','Instruments','Vocal Studio'].map((tab, i) => <button key={tab} className={(tab==='Mixer'?mixerOpen:tab==='Channel Rack'?rackOpen:activePanel===tab) ? 'active' : ''} onClick={() => {if(tab==='Mixer')setMixerOpen(v=>!v); else if(tab==='Channel Rack')setRackOpen(v=>!v); else setActivePanel(tab)}}>{[<LayoutGrid size={14}/>, <ListMusic size={14}/>, <Keyboard size={14}/>, <Waves size={14}/>, <SlidersHorizontal size={14}/>, <Keyboard size={14}/>, <AudioWaveform size={14}/>][i]}{tab}{tab !== 'Overview' && <span className="phase-label">{tab === 'Channel Rack' ? 'LIVE' : `PHASE ${i + 1}`}</span>}</button>)}</div>
      <div className="dock"><div className="center-dock"><div className="panel arrangement">{activePanel==='Vocal Studio'?<VocalStudio engine={engine} devices={devices} clips={audioClips} onChange={setAudioClips} bpm={bpm} bar={bar} step={currentStep} onPlay={()=>{stop();setSong(true);engine.setArrangement(true,patterns,clips);void start()}} onStop={stop} notify={showToast}/>:activePanel==='Instruments'?<InstrumentPanel devices={devices} engine={engine} settings={voiceSettings} onChange={setVoiceSettings} onRecording={file=>{setAssets(old=>[...old,{name:file.name,type:file.type,file}]);const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}/>:activePanel==='Piano Roll'?<PianoRoll notes={notes} onChange={setNotes} preview={p=>void engine.previewNote(p)} step={currentStep}/>:<><div className="panel-title">▦ {activePanel === 'Piano Roll' ? 'PIANO ROLL — layout preview' : 'PLAYLIST — Arrangement'} <span>16 BARS / 4⁄4</span></div><div className="arr-tools"><select aria-label="Active pattern" value={patternId} onChange={e=>switchPattern(e.target.value)}>{patterns.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={()=>createPattern(false)}>+ Pattern</button><button onClick={()=>{if(confirm("Clear arrangement?"))setClips([])}}>Clear arrangement</button><small>Click to place / remove · right-click to edit pattern</small></div><div className="timeline-ruler"><span>TRACK</span>{Array.from({length:16},(_,i)=><span key={i}>{i+1}</span>)}</div>{Array.from({length:8},(_,i)=><div className="track" key={i}><div><b>{String(i+1).padStart(2,'0')}</b> {['Drums','808 Bass','Keys','Melody','Vocals','FX','Track 7','Track 8'][i]}</div><div className="track-grid">{Array.from({length:16},(_,j)=><button key={j} className={`arr-cell ${bar===j&&song?"arr-playhead":""} ${clips.some(c=>c.track===i&&c.bar===j)?"arr-clip":""}`} onClick={()=>toggleClip(i,j)} onContextMenu={e=>{e.preventDefault();const c=clips.find(c=>c.track===i&&c.bar===j);if(c)switchPattern(c.pattern)}}>{patterns.find(p=>p.id===clips.find(c=>c.track===i&&c.bar===j)?.pattern)?.name||""}</button>)}</div></div>)}<small className="preview-label">16 bars · select SONG to play arrangement</small></>}</div>{rackOpen && <><div className="splitter" onPointerDown={e=>{const y=e.clientY,h=rackHeight;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setRackHeight(Math.max(180,Math.min(480,h+y-ev.clientY)));e.currentTarget.onpointerup=()=>{e.currentTarget.onpointermove=null}}}/><div className="panel rack-panel" style={{height:rackHeight}}><div className="panel-title">▤ CHANNEL RACK <span>16 STEPS</span></div><div className="channel-workspace"><div className="rack-toolbar"><div><span className="section-label">PATTERN</span><input value={patternName} onChange={e => setPatternName(e.target.value)} aria-label="Pattern name"/></div><div className="rack-actions"><button onClick={addChannel}><Plus size={14}/> Add channel</button><button onClick={duplicatePattern}><Copy size={14}/> Duplicate</button><button onClick={clearPattern}><Trash2 size={14}/> Clear</button><button className="primary-btn" onClick={() => saveProject()}><Save size={14}/> Save pattern</button></div></div><div className="step-ruler"><div className="channel-label-cell">CHANNEL / SOUND</div><div className="steps-header">{Array.from({ length: 16 }, (_, i) => <div key={i} className={i % 4 === 0 ? 'bar-start' : ''}><span>{i + 1}</span></div>)}</div><div className="channel-controls-label">LEVEL</div></div><div className="channel-list">{channels.map((channel, index) => <div className={`channel-row ${selectedChannel === channel.id ? 'chosen' : ''}`} key={channel.id} onClick={() => { setSelectedChannel(channel.id); selectedRef.current = channel.id }}><div className="channel-info"><span className="channel-number">{String(index + 1).padStart(2, '0')}</span><div className="channel-name"><b>{channel.name}</b><small>{channel.sample ? 'CUSTOM SAMPLE' : 'SYNTH CHANNEL'}</small></div><button title="Preview channel" onClick={e => { e.stopPropagation(); void engine.previewChannel(channel) }}><Play size={12}/></button><button title="Load sample" onClick={e => { e.stopPropagation(); setSelectedChannel(channel.id); selectedRef.current = channel.id; channelFileRef.current?.click() }}><Upload size={12}/></button><button title={channel.muted ? 'Unmute' : 'Mute'} className={channel.muted ? 'muted' : ''} onClick={e => { e.stopPropagation(); updateChannel(channel.id, { muted: !channel.muted }) }}>M</button></div><div className="step-grid">{channel.steps.map((active, step) => <button key={step} aria-label={`${channel.name} step ${step + 1}`} className={`${active ? 'on' : ''} ${currentStep === step ? 'playhead' : ''} ${step % 4 === 0 ? 'bar-start' : ''}`} onClick={e => { e.stopPropagation(); toggleStep(channel.id, step) }} />)}</div><div className="channel-level"><input aria-label={`${channel.name} volume`} type="range" min="0" max="100" value={channel.volume} onChange={e => updateChannel(channel.id, { volume: Number(e.target.value) })}/><span>{channel.volume}</span></div></div>)}</div><input ref={channelFileRef} hidden type="file" accept="audio/*" onChange={e => void assignSample(e.target.files?.[0])}/><div className="rack-footer"><span><span className="status-dot"/> {channels.length} CHANNELS · 16 STEPS</span><span>TIP: CLICK A STEP TO TOGGLE IT · SPACE TO PLAY / STOP</span></div></div></div></>}</div>{mixerOpen && !floating && <><div className="vertical-split" role="separator" aria-label="Resize mixer" onPointerDown={e=>{const x=e.clientX,w=mixerWidth;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setMixerWidth(Math.max(220,Math.min(620,w+x-ev.clientX)));e.currentTarget.onpointerup=e.currentTarget.onpointercancel=()=>{e.currentTarget.onpointermove=null}}}/><div className="mixer-dock" style={{width:mixerWidth}}><MixerPanel engine={engine} channels={[...channels,{id:"vocals",name:"Vocals",volume:100,muted:false,steps:[]}]} mix={mix} onChange={setMix} onClose={()=>setMixerOpen(false)}/></div></>}</div>
      {floating&&mixerOpen&&<FloatingWindow title="BD MIXER · CONSOLE" onClose={()=>setFloating(false)}><MixerPanel engine={engine} channels={[...channels,{id:"vocals",name:"Vocals"}]} mix={mix} onChange={setMix} onClose={()=>setFloating(false)}/></FloatingWindow>}{automationOpen&&<FloatingWindow title="BD AUTOMATION" onClose={()=>setAutomationOpen(false)}><AutomationPanel lanes={lanes} onChange={setLanes} channels={channels} bar={bar} step={currentStep}/></FloatingWindow>}{midiOpen&&<FloatingWindow title="BD MIDI CONTROL" onClose={()=>setMidiOpen(false)}><MidiHardware engine={engine} step={currentStep} playing={playing&&!song} patternId={patternId} onNote={n=>setNotes(old=>[...old.filter(x=>x.pitch!==n.pitch||x.step>=n.step+n.length||x.step+x.length<=n.step),n])}/></FloatingWindow>}{exportOpen&&<FloatingWindow title="BD EXPORT PRO" onClose={()=>setExportOpen(false)}><ExportPanel engine={engine} name={projectName} stems={Array.from(new Map([...channels,...bank.flatMap(p=>p.channels),{id:"keys",name:"Keys"},{id:"vocals",name:"Vocals"}].map(c=>[c.id,{id:c.id,name:c.name}])).values())} prepare={()=>{stop();engine.setBpm(bpm);engine.setMasterVolume(master/100)}}/></FloatingWindow>}<footer className="statusbar"><div><span className="status-dot"/> BD STUDIO v0.14.0</div><div><span>44.1 kHz · Stereo</span><span>16 STEP SEQUENCER</span><span>{playing ? 'PLAYING' : 'STOPPED'}</span><span>CPU —</span></div></footer></section></div>
    {toast && <div className="toast"><span className="status-dot"/>{toast}<button onClick={() => setToast('')}><X size={12}/></button></div>}
  </main>
}
export default App
