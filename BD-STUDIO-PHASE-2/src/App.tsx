import { useEffect, useRef, useState } from 'react'
import { Activity, AudioWaveform, Disc3, Folder, Headphones, Keyboard, LayoutGrid, ListMusic, Pause, Play, Plus, Save, Search, SlidersHorizontal, Square, Upload, Volume2, Waves, X, Copy, Trash2 } from 'lucide-react'
import { AudioEngine, type DrumChannel } from './audio/AudioEngine'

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
  const [bpm, setBpm] = useState(130)
  const [playing, setPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [master, setMaster] = useState(78)
  const [activePanel, setActivePanel] = useState('Channel Rack')
  const [browserOpen, setBrowserOpen] = useState(true)
  const [channels, setChannels] = useState<DrumChannel[]>(initialChannels)
  const [assets, setAssets] = useState<Asset[]>([])
  const [projectName, setProjectName] = useState('Untitled Project')
  const [toast, setToast] = useState('')
  const [selectedChannel, setSelectedChannel] = useState('kick')
  const [patternName, setPatternName] = useState('Pattern 1')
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
    try { await engine.initialize(); engine.setBpm(bpm); engine.setChannels(channels); engine.startSequencer(); setPlaying(true) }
    catch { showToast('Audio could not start. Check browser audio permissions.') }
  }
  const stop = () => { engine.stop(); setPlaying(false); setCurrentStep(-1) }
  const togglePlay = () => playing ? stop() : void start()
  const updateChannel = (id: string, patch: Partial<DrumChannel>) => setChannels(old => old.map(c => c.id === id ? { ...c, ...patch } : c))
  const toggleStep = (id: string, step: number) => setChannels(old => old.map(c => c.id === id ? { ...c, steps: c.steps.map((v, i) => i === step ? !v : v) } : c))
  const saveProject = () => {
    const data = { format: 'bd-studio-project', version: 2, name: projectName, bpm, master, patternName, channels: channels.map(c => ({ id: c.id, name: c.name, volume: c.volume, muted: c.muted, steps: c.steps, sampleName: assets.find(a => a.name === c.id)?.name })) }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${projectName.replace(/[^a-z0-9-_]/gi, '_')}.bdstudio.json`; a.click(); URL.revokeObjectURL(url); showToast('Project pattern exported.')
  }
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
  const duplicatePattern = () => { setChannels(old => old.map(c => ({ ...c, steps: [...c.steps] }))); showToast('Pattern duplicated in the current session.') }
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

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">BD</div><div><b>BD STUDIO</b><small>BY BD BEATS</small></div></div><nav className="menu">{['FILE','EDIT','ADD','PATTERNS','VIEW','OPTIONS','TOOLS','HELP'].map(item => <button key={item} onClick={() => item === 'FILE' ? saveProject() : item === 'VIEW' ? setBrowserOpen(v => !v) : showToast(`${item} tools are being developed.`)}>{item}</button>)}</nav><div className="top-actions"><span className="trial-tag">PHASE 2 BETA</span></div></header>
    <section className="transport"><div className="transport-group"><button className="transport-btn" onClick={togglePlay} title="Play / Pause">{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button className="transport-btn stop-btn" onClick={stop} title="Stop"><Square size={14} fill="currentColor"/></button></div><div className="tempo-control"><label>BPM</label><input aria-label="Tempo BPM" type="number" min="40" max="300" value={bpm} onChange={e => { const n = Math.max(40, Math.min(300, Number(e.target.value) || 40)); setBpm(n); engine.setBpm(n) }}/></div><button className="small-toggle" title="Sequencer"><Activity size={16}/></button><div className="time-display"><span>{currentStep < 0 ? 'STOP' : `STEP ${String(currentStep + 1).padStart(2, '0')}`}</span><small>16 STEP</small></div><div className="transport-spacer"/><div className="mode-switch"><button>SONG</button><button className="active">PAT</button></div><div className="master-control"><Volume2 size={15}/><input aria-label="Master volume" type="range" min="0" max="100" value={master} onChange={e => { const v = Number(e.target.value); setMaster(v); engine.setMasterVolume(v / 100) }}/><b>{master}%</b></div></section>
    <div className="workspace">
      {browserOpen && <aside className="browser"><div className="browser-head"><span>BROWSER</span><button className="icon-btn" onClick={() => setBrowserOpen(false)}>×</button></div><div className="searchbox"><Search size={14}/><input placeholder="Search sounds and files"/></div><div className="browser-section"><span className="section-label">PROJECT</span><button className="browser-item"><Disc3 size={15}/> {projectName}</button></div><div className="browser-section"><span className="section-label">SOUND CATEGORIES</span>{['Drums','Kicks','Snares','Claps','Hi-Hats','Percussion','808 & Bass','Melodies','Piano','Synths','Vocals','FX'].map(x => <button className="browser-item" key={x} onClick={() => showToast(`${x}: import your own samples to build this library.`)}><Folder size={14}/>{x}</button>)}</div><div className="browser-section"><div className="section-row"><span className="section-label">IMPORTED FILES</span><button className="icon-btn" onClick={() => fileRef.current?.click()}><Plus size={15}/></button></div>{assets.length === 0 ? <p className="empty-note">Your imported samples will appear here.</p> : assets.map((asset, i) => <button className="browser-item asset-item" key={`${asset.name}-${i}`} onClick={() => void engine.previewFile(asset.file)}><AudioWaveform size={14}/><span>{asset.name}</span><Play size={11}/></button>)}<button className="import-btn" onClick={() => fileRef.current?.click()}><Upload size={14}/> Import audio files</button><input ref={fileRef} hidden type="file" accept="audio/*" multiple onChange={e => importFiles(e.target.files)}/></div><div className="browser-footer"><span className="status-dot"/> AUDIO ENGINE READY</div></aside>}
      <section className="main-area"><div className="project-strip"><div className="project-title"><Disc3 size={16}/><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/></div><div className="project-tools"><button onClick={saveProject}><Save size={14}/> Save</button><button onClick={() => setBrowserOpen(v => !v)}><Search size={14}/></button></div></div><div className="module-tabs">{['Overview','Channel Rack','Piano Roll','Playlist','Mixer'].map((tab, i) => <button key={tab} className={activePanel === tab ? 'active' : ''} onClick={() => setActivePanel(tab)}>{[<LayoutGrid size={14}/>, <ListMusic size={14}/>, <Keyboard size={14}/>, <Waves size={14}/>, <SlidersHorizontal size={14}/>][i]}{tab}{tab !== 'Overview' && <span className="phase-label">{tab === 'Channel Rack' ? 'LIVE' : `PHASE ${i + 1}`}</span>}</button>)}</div>
      {activePanel === 'Channel Rack' ? <div className="channel-workspace"><div className="rack-toolbar"><div><span className="section-label">PATTERN</span><input value={patternName} onChange={e => setPatternName(e.target.value)} aria-label="Pattern name"/></div><div className="rack-actions"><button onClick={addChannel}><Plus size={14}/> Add channel</button><button onClick={duplicatePattern}><Copy size={14}/> Duplicate</button><button onClick={clearPattern}><Trash2 size={14}/> Clear</button><button className="primary-btn" onClick={saveProject}><Save size={14}/> Save pattern</button></div></div><div className="step-ruler"><div className="channel-label-cell">CHANNEL / SOUND</div><div className="steps-header">{Array.from({ length: 16 }, (_, i) => <div key={i} className={i % 4 === 0 ? 'bar-start' : ''}><span>{i + 1}</span></div>)}</div><div className="channel-controls-label">LEVEL</div></div><div className="channel-list">{channels.map((channel, index) => <div className={`channel-row ${selectedChannel === channel.id ? 'chosen' : ''}`} key={channel.id} onClick={() => { setSelectedChannel(channel.id); selectedRef.current = channel.id }}><div className="channel-info"><span className="channel-number">{String(index + 1).padStart(2, '0')}</span><div className="channel-name"><b>{channel.name}</b><small>{channel.sample ? 'CUSTOM SAMPLE' : 'SYNTH CHANNEL'}</small></div><button title="Preview channel" onClick={e => { e.stopPropagation(); void engine.previewChannel(channel) }}><Play size={12}/></button><button title="Load sample" onClick={e => { e.stopPropagation(); setSelectedChannel(channel.id); selectedRef.current = channel.id; channelFileRef.current?.click() }}><Upload size={12}/></button><button title={channel.muted ? 'Unmute' : 'Mute'} className={channel.muted ? 'muted' : ''} onClick={e => { e.stopPropagation(); updateChannel(channel.id, { muted: !channel.muted }) }}>M</button></div><div className="step-grid">{channel.steps.map((active, step) => <button key={step} aria-label={`${channel.name} step ${step + 1}`} className={`${active ? 'on' : ''} ${currentStep === step ? 'playhead' : ''} ${step % 4 === 0 ? 'bar-start' : ''}`} onClick={e => { e.stopPropagation(); toggleStep(channel.id, step) }} />)}</div><div className="channel-level"><input aria-label={`${channel.name} volume`} type="range" min="0" max="100" value={channel.volume} onChange={e => updateChannel(channel.id, { volume: Number(e.target.value) })}/><span>{channel.volume}</span></div></div>)}</div><input ref={channelFileRef} hidden type="file" accept="audio/*" onChange={e => void assignSample(e.target.files?.[0])}/><div className="rack-footer"><span><span className="status-dot"/> {channels.length} CHANNELS · 16 STEPS</span><span>TIP: CLICK A STEP TO TOGGLE IT · SPACE TO PLAY / STOP</span></div><div className="rack-bottom"><div className="info-card"><div className="card-heading"><span>SELECTED CHANNEL</span><span className="status-pill">{channels.find(c => c.id === selectedChannel)?.name ?? 'CHANNEL'}</span></div><p>Click the step buttons to program your rhythm. Use the speaker button to preview the sound, or load a WAV/MP3 sample into this channel.</p></div><div className="info-card"><div className="card-heading"><span>QUICK WORKFLOW</span><Headphones size={15}/></div><p>Start with Kick and Snare, add Hi-Hats for movement, then program the 808. Adjust each channel level before saving your pattern.</p></div></div></div> : activePanel === 'Overview' ? <div className="overview"><div className="welcome-card"><div className="eyebrow"><span className="live-dot"/> BD BEATS PRODUCTION ENVIRONMENT</div><h1>Make something<br/><em>unforgettable.</em></h1><p>Phase 2 is ready. Build drum patterns with the 16-step sequencer.</p><div className="welcome-actions"><button className="primary-btn" onClick={() => setActivePanel('Channel Rack')}><Plus size={16}/> Open Channel Rack</button><button className="secondary-btn" onClick={() => fileRef.current?.click()}><Upload size={15}/> Import samples</button></div><div className="welcome-watermark">BD</div></div></div> : <div className="module-placeholder"><div className="placeholder-icon"><Keyboard size={28}/></div><span className="eyebrow">BD STUDIO DEVELOPMENT ROADMAP</span><h2>{activePanel}</h2><p>{activePanel === 'Piano Roll' ? 'MIDI note editor, piano keyboard and velocity lane are planned for Phase 3.' : activePanel === 'Playlist' ? 'Multitrack arrangement timeline is planned for Phase 4.' : 'Mixing console, routing and effects rack are planned for Phase 5.'}</p><small>PHASE 2 BUILD · MODULE IN DEVELOPMENT</small><button className="secondary-btn" onClick={() => setActivePanel('Channel Rack')}>Back to Channel Rack</button></div>}
      <footer className="statusbar"><div><span className="status-dot"/> BD STUDIO v0.2.0</div><div><span>44.1 kHz · Stereo</span><span>16 STEP SEQUENCER</span><span>{playing ? 'PLAYING' : 'STOPPED'}</span><span>CPU —</span></div></footer></section></div>
    {toast && <div className="toast"><span className="status-dot"/>{toast}<button onClick={() => setToast('')}><X size={12}/></button></div>}
  </main>
}
export default App
