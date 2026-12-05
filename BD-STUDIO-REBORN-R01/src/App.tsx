import {blankMixerMix,blankMixerOrder,displayedMixerStrips,normalizeMixerOrder,swapSlotAutomation,usedMixerStemChannels} from './MixerConsoleState'
import {applyVocalRegion,normalizedVocalWaveMetadata,restoreVocalRegion} from './audio/VocalWaveEdits'
import {isMidiPitch} from './audio/PianoPitch'
import {defaultClipMixerDestination,playlistMixerDestination,storedClipMixerDestination} from './audio/ClipMixerDestination'
import {VocalTreatment} from './VocalTreatment'
import {customMixerIds} from './audio/MixerRoutes'
import {MasterPitch} from './MasterPitch'
import {masterSemitones,type MasterPitchStatus} from './audio/MasterPitch'
import {PlaylistClipInspector} from './PlaylistClipInspector'
import {TempoDrop} from './TempoDrop'
import {RackNotePreview,type RackPreviewNote} from './RackNotePreview'
import {midiReceivers} from './audio/MidiRoutes'
import {patternClipTiming} from './audio/PatternTimeline'
import type {VstSampleInstrument} from './VstInventory'
import {PROJECT_FILE_ACCEPT,saveProjectFile} from './ProjectSave'
import {useProjectFileLaunch} from './ProjectFileLaunch'
import {MAX_PLAYLIST_TRACKS,playlistSwap,playlistSwapAddress,clipSelectionBox,overlapClipBox} from './PlaylistWorkspace'
import {useLinkedSampleFolder} from './useLinkedSampleFolder'
import {StudioThemes,useStudioTheme} from './StudioThemes'
import {applySavedMix,insertProcessingPreset,type UserPreset} from './UserPresets'
import type {InstalledPlugin} from './ExternalVst'
import {ClipClipboardToolbar,clipEditorShortcut} from './ClipClipboard'
import {RackLevel} from './RackLevel'
import {canRouteMidi} from './audio/MidiRoutes'
import {rackInstrumentLabel,RackChannelLabel,RackChannelPopup,rackColors,rackVelocity,type RackMenuAction,type RackPopup} from './ChannelRackMenu'
import {channelTrapVoice,findTrapPatch,trapVoiceOverrides} from './audio/TrapBank'
import {decodeExternalSound,externalLibrarySounds,externalSound} from './audio/ExternalBank'
import {ExternalInstruments} from './ExternalInstruments'
import {auditionVstLive,beginVstLive,collectVstProjectBinding,forgetVstProjectBinding,savedVstBinding,setVstProjectBinding,stopVstLive} from './VstLivePreview'
import {ExternalVst,type PluginSelection} from './ExternalVst'
import {followProjectTempo,restoreLibraryLoopTempo,syncLibraryLoop,validLoopBpm} from './audio/LoopTempo'
import {equalSampleChops} from './audio/SampleChops'
import {RackPluginPicker,type RackPickerMode,type RackPickerChoice} from './RackPluginPicker'
import {InstrumentPatternSend} from './InstrumentPatternSend'
import {PianoChannelSelector} from './PianoChannelSelector'
import {PlaylistRecorder,usePlaylistRecorder} from './PlaylistRecorder'
import {PlaylistImport} from './PlaylistImport'
import {PlaylistTrackName,normalizePlaylistTrackName,playlistTrackLabel,readPlaylistTrackNames,unnamedPlaylistTracks} from './PlaylistTrackName'
import {timelineWidth,useTimelinePinch} from './TimelinePinch'
import {SampleFolderBrowser} from './SampleFolderBrowser'
import {RotaryInput,AutomationControls} from './RotaryInput'
import {useProjectHistory} from './ProjectHistory'
import {ProjectVault} from './ProjectVault'
import {replayStartupIntro} from './StartupIntro'
import {PlaylistAutomation} from './PlaylistAutomation'
import {ctl,type AutomationAddress} from './audio/Automation'
import {BrowserCollection} from './BrowserCollection'
import {soundBank,soundBankBuffer} from './audio/SoundBank'
import {isAudioLibraryFile,readLibrarySample,readSampleLibrary,sampleName,writeSampleLibrary,type FolderSample} from './audio/LocalSampleLibrary'
import type {FXKind,FXSlot} from './audio/Mixer'
import {PlaylistEditing,toRange,type PlaylistTool,type PlaylistRange,type StretchMode} from './PlaylistEditing'
import {snapPlaylistBeat,playlistTickCount,type PlaylistSnap} from './PlaylistSnap'
import {PlaylistWave,playlistLanes} from './PlaylistWave'
import {ClipGainLine} from './ClipGainLine'
import {clipKey,patternStart,patternLength,placePattern,patternRate,stackClips,PLAYLIST_LENGTH,RATE_MIN,RATE_MAX,audioSourceWindow,type Clip} from './PlaylistClip'
import {factorySample,factoryVoiceName} from './audio/FactorySamples'
import './sample-drag.css'
import {ComputerPiano} from './ComputerPiano'
import {TransportScope} from './TransportScope'
import {TransportClipMonitor} from './TransportClipMonitor'
import {pointerGesture} from './PointerGesture'
import {EQPanel} from "./EQPanel"
import {defaultEQ,defaultStrip} from "./audio/Mixer"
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
import { Fragment, Suspense, lazy, useEffect, useMemo, useRef, useState, type DragEvent, type CSSProperties } from 'react'
import { Activity, AudioWaveform, Disc3, Folder, Keyboard, LayoutGrid, ListMusic, Pause, Play, Plus, Save, Search, SlidersHorizontal, Square, Upload, Volume2, Waves, X, Copy, Trash2 } from 'lucide-react'
import { AudioEngine, type DrumChannel } from './audio/AudioEngine'

type Pattern = {id:string; name:string; channels:DrumChannel[]; notes:Note[]}
type Asset = { name: string; type: string; file: File }
type SampleSource = {name:string; file?:File; readFile?:()=>Promise<File>; bankId?:string}
type RackInstrumentSource={name:string;settings?:VoiceSettings;sample?:AudioBuffer}
type RackDropSpot={before?:string;replace?:string}
const rackInstrumentMime='application/x-bd-studio-rack-instrument'
const rackDropKey=({before,replace}:RackDropSpot)=>replace?'rack-'+replace:before?'rack-before:'+before:'rack-new'

const sampleMime='application/x-bd-studio-sample'
const sampleTitle=(name:string)=>name.replace(/\.[^./]+$/,'').slice(0,60)||'Imported sample'
type StudioMenu = "FILE"|"EDIT"|"ADD"|"PATTERNS"|"VIEW"|"OPTIONS"|"TOOLS"|"HELP"
const studioMenus: StudioMenu[] = ["FILE","EDIT","ADD","PATTERNS","VIEW","OPTIONS","TOOLS","HELP"]
const engine = new AudioEngine()
const factoryChannels=[
  {id:'kick',name:'Kick',volume:90},
  {id:'snare',name:'Snare',volume:82},
  {id:'clap',name:'Clap',volume:72},
  {id:'hat',name:'Hi-Hat',volume:66},
  {id:'808',name:'808',volume:85},
]
const blankChannels=():DrumChannel[]=>[
  {id:'kick',name:'Kik',volume:90},
  {id:'clap',name:'Clap',volume:72},
  {id:'snare',name:'Snare',volume:82},
  {id:'hat',name:'Hit',volume:66},
].map(channel=>({...channel,muted:false,steps:Array<boolean>(16).fill(false)}))

const soundGroups = [
 {name:'Drums',ids:['kick','snare','clap','hat']}, {name:'Kicks',ids:['kick']},{name:'Snares',ids:['snare']},{name:'Claps',ids:['clap']},{name:'Hi-Hats',ids:['hat']},{name:'808 & Bass',ids:['808']},
]
function MasterPeak(){
 const [peak,setPeak]=useState(0);
 useEffect(()=>{const timer=window.setInterval(()=>setPeak(engine.channelPeak('master')),66);return()=>window.clearInterval(timer)},[])
 const db=peak>0?Math.max(-60,20*Math.log10(peak)):-60;
 return <div className="master-peak" title="Master output peak · dBFS"><span aria-hidden="true">0<br/>−12<br/>−24<br/>−48</span><meter aria-label="Master output peak" min={-60} max={0} value={db} low={-36} high={-6} optimum={-18}/><small>{peak>0?db.toFixed(1):'−∞'} dBFS</small></div>
}

function ClipPreview({pattern,clip,length}:{pattern:Pattern;clip:Clip;length:number}){
 const start=(clip.trimBeats??0)*4,window=length*patternRate(clip)*4,end=start+window;
 const x=(step:number)=>(step-start)/window*128;
 const visibleNotes=pattern.notes.filter(n=>!n.muted&&isMidiPitch(n.pitch)&&n.step<end&&n.step+n.length>start)
 const maxPitch=visibleNotes.reduce((max,n)=>Math.max(max,n.pitch),-1),minPitch=visibleNotes.reduce((min,n)=>Math.min(min,n.pitch),128)
 const pitchSpan=Math.max(12,maxPitch-minPitch),pitchMid=(maxPitch+minPitch)/2;
 return <span className="pattern-thumb"><span>{clip.muted?'MUTE · ':''}{pattern.name}</span><svg viewBox="0 0 128 12" preserveAspectRatio="none" aria-hidden="true">{pattern.notes.some(n=>!n.muted)?visibleNotes.map((note,i)=><rect key={i} x={x(Math.max(start,note.step))} y={5.5-(note.pitch-pitchMid)/pitchSpan*10} width={Math.max(1,x(Math.min(end,note.step+note.length))-x(Math.max(start,note.step))-1)} height="1"/>):pattern.channels.filter(c=>!c.muted).flatMap((channel,k)=>channel.steps.flatMap((on,j)=>on&&j>=start&&j<end?[<rect key={`${k}:${j}`} x={x(j)} y={2+k%4*2} width="2" height="2"/>]:[]))}</svg></span>
}

const MidiRouteMap=lazy(()=>import('./MidiRouteMap'))

function rackSampleReplacement(name:string,sampleName:string,sample:AudioBuffer):Partial<DrumChannel>{
  return {name,sample,sampleName,sampleStart:undefined,sampleEnd:undefined,sampleLoop:undefined,sampleRootPitch:undefined,instrumentPresetId:undefined,instrumentVoice:undefined,factorySoundName:undefined}
}
function App() {
 const [studioTheme,setStudioTheme]=useStudioTheme()
 const [studioThemesOpen,setStudioThemesOpen]=useState(false)
 const [arrZoom,setArrZoom]=useState(40);
 const [arrZoomY,setArrZoomY]=useState(23);
 const arrangementRef=useRef<HTMLDivElement>(null)
 const playlistEditWidth=timelineWidth(arrZoom,40,16*arrZoom,125)
 const [importingAudio,setImportingAudio]=useState(false)
 const importBusy=useRef(false)
 const [soundGroup,setSoundGroup]=useState('Drums');
 const [folderSamples,setFolderSamples]=useState<FolderSample[]>([])
 const [libraryInsert,setLibraryInsert]=useState<{id:string;index:number}|null>(null)
 const folderPicker=useRef<HTMLInputElement|null>(null)
 useEffect(()=>{let mounted=true;void readSampleLibrary().then(loaded=>{if(mounted)setFolderSamples(old=>{const byPath=new Map(loaded.map(s=>[s.path,s]));for(const file of old)byPath.set(file.path,file);return Array.from(byPath.values())})}).catch(()=>{});return()=>{mounted=false}},[])
 const [exportOpen,setExportOpen]=useState(false)
 const [rackPluginPicker,setRackPluginPicker]=useState<{mode:RackPickerMode;channelId?:string;pattern:string;generation:number}|null>(null)
 const [externalInstrumentsOpen,setExternalInstrumentsOpen]=useState(false)
 const [externalLibraryCandidate,setExternalLibraryCandidate]=useState<InstalledPlugin>()
 const [rackVstDialog,setRackVstDialog]=useState<string>()
 const [rackVstSelection,setRackVstSelection]=useState<{channelId:string;plugin:PluginSelection;generation:number}>()
 const openExternalLibrary=(item?:InstalledPlugin,rackId?:string)=>{
   setRackVstDialog(rackId);setExternalLibraryCandidate(item);externalInstrumentGeneration.current=projectGeneration.current;setExternalInstrumentsOpen(true)
 }
 const externalInstrumentGeneration=useRef(0)
 const [projectVaultOpen,setProjectVaultOpen]=useState(false)
 const [pluginWindows,setPluginWindows]=useState<string[]>([])
 const [allChannels,setAllChannels]=useState(false)
 const [audioOpen,setAudioOpen]=useState(false),[devices,setDevices]=useState(defaultDevices)
  const [voiceSettings,setVoiceSettings]=useState<VoiceSettings>(defaultVoice)
  useEffect(()=>engine.setInstrument(voiceSettings),[voiceSettings])
  const [notes,setNotes] = useState<Note[]>([])
  useEffect(()=>engine.setNotes(notes),[notes])
  const [bpm, setBpm] = useState(130)
  const currentBpm=useRef(bpm);currentBpm.current=bpm
  const [autoFitLoops,setAutoFitLoops]=useState(true)
  const autoFitLoopsRef=useRef(autoFitLoops);autoFitLoopsRef.current=autoFitLoops

  const [playing, setPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [floating,setFloating]=useState(false)
  const [midiOpen,setMidiOpen]=useState(false)
  const [automationOpen,setAutomationOpen]=useState(false)
  const [playlistTrackNames,setPlaylistTrackNames]=useState(unnamedPlaylistTracks)
  const trackLabels=playlistTrackNames.map(playlistTrackLabel)
  const setPlaylistTrackName=(index:number,name:string,onlyUnnamed=false)=>{
    const label=normalizePlaylistTrackName(name)
    setPlaylistTrackNames(old=>old[index]===undefined||old[index]===label||onlyUnnamed&&old[index] ? old : old.map((existing,i)=>i===index?label:existing))
  }
  const [lanes,setLanes]=useState<Lane[]>([])
  useEffect(()=>engine.setAutomation(lanes),[lanes])
  const [mix,setMix]=useState<Record<string,StripSettings>>(blankMixerMix)
  const [mixerOrder,setMixerOrder]=useState<string[]>(blankMixerOrder),[neutralMixerNames,setNeutralMixerNames]=useState(true)
  const moveMixerSlot=(id:string,from:number,to:number)=>{
   if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=10||to>=10||from===to||!mix[id]?.slots?.[from])return
   setMix(old=>{
    const strip=old[id];if(!strip?.slots?.[from])return old
    const slots=Array.from({length:10},(_,i)=>strip.slots?.[i]??null)
    ;[slots[from],slots[to]]=[slots[to],slots[from]]
    return {...old,[id]:{...strip,slots}}
   })
   setLanes(old=>swapSlotAutomation(old,id,from,to))
  }
  useEffect(()=>engine.setMix(mix),[mix])
  const [master, setMaster] = useState(78)
  const [masterPitch,setMasterPitch]=useState(0),[masterPitchStatus,setMasterPitchStatus]=useState<MasterPitchStatus>('idle')
  useEffect(()=>{engine.setMasterPitchListener(setMasterPitchStatus);return()=>engine.setMasterPitchListener()},[])
  useEffect(()=>engine.setMasterPitch(masterPitch),[masterPitch])
  const [activePanel, setActivePanel] = useState('Workspace')
  useTimelinePinch({scroll:arrangementRef,zoom:arrZoom,setZoom:setArrZoom,min:20,max:160,hit:'.track-grid,.timeline-ruler,.playlist-automation',dataGrid:'.track-grid',view:activePanel})
  const [fileMenu, setFileMenu] = useState<StudioMenu|null>(null)
  const [browserWidth,setBrowserWidth]=useState(184)
  const [mixerWidth,setMixerWidth]=useState(320)
  const [rackOpen,setRackOpen]=useState(true)
  const [search,setSearch]=useState('')
  const [rackHeight, setRackHeight] = useState(250)
  const [mixerOpen, setMixerOpen] = useState(true)
  const openRef = useRef<HTMLInputElement>(null)
  const [browserOpen, setBrowserOpen] = useState(true)
  const [channels, setChannels] = useState<DrumChannel[]>(blankChannels)
  const [instrumentPatternOpen,setInstrumentPatternOpen]=useState(false)
  const [instrumentTarget,setInstrumentTarget]=useState('keys')
  const [pianoTarget,setPianoTarget]=useState('keys')
  const pianoChannel=channels.find(c=>c.id===pianoTarget)
  const pianoId=pianoChannel?.id
  const pianoNotes=useMemo(()=>notes.filter(n=>n.channelId===pianoId),[notes,pianoId])
  const canSendPiano=!!pianoChannel&&pianoNotes.some(n=>!n.muted&&n.velocity>0)
  const pianoSendBars=Math.ceil(Math.max(1,...pianoNotes.map(n=>n.step+n.length))/16)
  const updatePianoNotes=(next:Note[])=>setNotes(old=>[...old.filter(n=>n.channelId!==pianoId),...next.map(n=>({...n,channelId:pianoId}))])
  const previewPiano=(pitch:number)=>{if(pianoChannel)void engine.previewChannelNote(pianoChannel,pitch);else if(!auditionVstLive(engine,pitch))void engine.previewNote(pitch)}

  const stepCount=channels[0]?.steps.length||16
  const resizeSteps=(n:number)=>{stop();setChannels(old=>old.map(c=>({...c,steps:Array.from({length:n},(_,i)=>c.steps[i]||false)})));setNotes(old=>old.filter(x=>x.step<n).map(x=>({...x,length:Math.min(x.length,n-x.step)})))}
  const [assets, setAssets] = useState<Asset[]>([])
  const [projectName, setProjectName] = useState('Untitled Project')
  const [toast, setToast] = useState('')
  const [selectedChannel, setSelectedChannel] = useState('kick')
  const [rackPopup,setRackPopup]=useState<RackPopup|null>(null)
  const [routeMapOpen,setRouteMapOpen]=useState(false)
  const [rackCopy,setRackCopy]=useState<{steps:boolean[];velocity?:number[];notes:Note[]}|null>(null)
  const [patternName, setPatternName] = useState('Pattern 1')
  const [patternId,setPatternId]=useState('p1')
  const [bank,setBank]=useState<Pattern[]>([])
  const [clips,setClips]=useState<Clip[]>([])
  const cancelGesture=useRef<()=>void>(()=>{})
  useEffect(()=>()=>cancelGesture.current(),[activePanel])
  const [playlistTool,setPlaylistTool]=useState<PlaylistTool>('move')
  const previousPlaylistTool=useRef<Exclude<PlaylistTool,'erase'>>('move')
  const [stretchMode,setStretchMode]=useState<StretchMode>('pitch')
  const [playlistSnap,setPlaylistSnap]=useState<PlaylistSnap>('bar')
  const [loopRange,setLoopRange]=useState<PlaylistRange>({startBar:0,endBar:1})
  const [loopEnabled,setLoopEnabled]=useState(false)
  const [rangeMarked,markRange]=useState(false)
  const [clipSelection,setClipSelection]=useState<string[]>([])
  const [audioSelection,setAudioSelection]=useState<string[]>([])
  const sampleDrag=useRef<SampleSource|null>(null)
  const rackInstrumentDrag=useRef<RackInstrumentSource|null>(null)
  const [dropTarget,setDropTarget]=useState('')
  const projectGeneration=useRef(0)
  const currentPattern=useRef(patternId);currentPattern.current=patternId
  const [playlistClipboard,setPlaylistClipboard]=useState<{generation:number;patterns:Clip[];audio:AudioClip[]}|null>(null)
  const [playlistCursor,setPlaylistCursor]=useState(0)
  const [vocalClipboard,setVocalClipboard]=useState<{generation:number;clips:AudioClip[]}|null>(null)
  const copyPlaylistClips=()=>{
    const selectedPatterns=clips.filter(c=>clipSelection.includes(clipKey(c)))
    const selectedAudio=playlistAudio.filter(c=>audioSelection.includes(c.id))
    const count=selectedPatterns.length+selectedAudio.length
    if(!count)return
    setPlaylistClipboard({generation:projectGeneration.current,patterns:selectedPatterns,audio:selectedAudio})
    showToast(`Copied ${count} Playlist clip(s). Paste at the marked bar or an empty cell.`)
  }
  const pastePlaylistClips=()=>{
    if(!playlistClipboard||playlistClipboard.generation!==projectGeneration.current)return
    const source=playlistClipboard.patterns.filter(c=>patterns.some(p=>p.id===c.pattern))
    const audio=playlistClipboard.audio
    if(!source.length&&!audio.length)return
    const first=Math.min(...source.map(patternStart),...audio.map(c=>c.start))
    const shift=playlistCursor-first
    const right=Math.max(...source.map(c=>patternStart(c)+patternLength(c,sourceBeats(c))),...audio.map(c=>c.start+c.duration*bpm/60))
    if(right+shift>PLAYLIST_LENGTH+1e-8){showToast('Paste earlier: the copied clips extend past the Playlist.');return}
    const pastedPatterns=source.map(c=>placePattern({...c,id:crypto.randomUUID()},patternStart(c)+shift))
    const pastedAudio=audio.map(c=>({...c,id:crypto.randomUUID(),start:c.start+shift}))
    stop();setClips(old=>[...old,...pastedPatterns]);setAudioClips(old=>[...old,...pastedAudio])
    setClipSelection(pastedPatterns.map(clipKey));setAudioSelection(pastedAudio.map(c=>c.id))
  }
  const clearClipSelection=()=>{setClipSelection([]);setAudioSelection([])}
  const selectClips=()=>{setClipSelection(clips.map(clipKey));setAudioSelection(audioClips.filter(c=>c.region==='playlist').map(c=>c.id))}
  const deleteClips=()=>{if(!clipSelection.length&&!audioSelection.length)return;arrangementRef.current?.focus({preventScroll:true});stop();setClips(old=>old.filter(c=>!clipSelection.includes(clipKey(c))));setAudioClips(old=>old.filter(c=>c.region!=='playlist'||!audioSelection.includes(c.id)));clearClipSelection()}
  const [selectedPlaylistTrack,setSelectedPlaylistTrack]=useState<number|null>(null)
  const [playlistMaximized,setPlaylistMaximized]=useState(false)
  const playlistRestorePanel=useRef('Workspace')
  const addPlaylistTrack=()=>{
    if(playlistTrackNames.length>=MAX_PLAYLIST_TRACKS)return
    setPlaylistTrackNames(old=>[...old,'']);setSelectedPlaylistTrack(playlistTrackNames.length)
  }
  const movePlaylistTrack=(from:number,delta:number)=>{
    const to=from+delta
    if(from<0||from>=trackLabels.length||to<0||to>=trackLabels.length||recordingPhase.current!=='idle')return
    const remap=(index:number)=>playlistSwap(index,from,to)
    const address=(key:string)=>playlistSwapAddress(key,from,to)
    const remapAudio=(c:AudioClip)=>c.region==='playlist'?{...c,track:remap(c.track),mixerDestination:c.mixerDestination?address(c.mixerDestination):undefined}:c
    const remapPattern=(c:Clip)=>({...c,track:remap(c.track)})
    setPlaylistTrackNames(old=>old.map((_,i)=>old[remap(i)]))
    setClips(old=>old.map(remapPattern));setAudioClips(old=>old.map(remapAudio))
    setClipSelection(clips.filter(c=>clipSelection.includes(clipKey(c))).map(c=>clipKey(remapPattern(c))))
    setMix(old=>Object.fromEntries(Object.entries(old).map(([key,state])=>[
      address(key),state?.routes&&typeof state.routes==='object'?{...state,routes:Object.fromEntries(Object.entries(state.routes).map(([target,amount])=>[address(target),amount]))}:state,
    ])))
    setLanes(old=>old.map(l=>({...l,target:address(l.target)})))
    setMixerOrder(old=>old.map(address))
    setPlaylistClipboard(old=>old?{...old,patterns:old.patterns.map(remapPattern),audio:old.audio.map(remapAudio)}:old)
    setSelectedPlaylistTrack(to)
    requestAnimationFrame(()=>arrangementRef.current?.querySelector<HTMLButtonElement>(`[data-playlist-row="${to}"] .playlist-track-pick`)?.focus({preventScroll:true}))
  }
  const togglePlaylistMaximized=()=>{
    if(playlistMaximized){setPlaylistMaximized(false);setActivePanel(playlistRestorePanel.current);return}
    playlistRestorePanel.current=activePanel;setPlaylistMaximized(true);setActivePanel('Playlist')
  }
  useEffect(()=>{if(activePanel!=='Playlist')setPlaylistMaximized(false)},[activePanel])
  const renderPlaylistTrackColumn=()=> <span className="playlist-track-ruler">TRACK
    <button type="button" className="playlist-track-add" aria-label="Add Playlist track" title="Add Playlist track" disabled={trackLabels.length>=MAX_PLAYLIST_TRACKS} onClick={addPlaylistTrack}>＋</button>
  </span>
  const renderPlaylistHeader=()=> <div className="panel-title">▦ PLAYLIST — Arrangement
    <span className="playlist-header-actions"><small>16 BARS / 4⁄4</small>
    <button type="button" aria-label={playlistMaximized?'Restore Playlist':'Maximize Playlist'} onClick={togglePlaylistMaximized}>{playlistMaximized?'↙ Restore':'↗ Maximize'}</button></span>
  </div>
  const playlistKeys=(e:React.KeyboardEvent<HTMLElement>)=>{
    if((e.target as HTMLElement).closest('.vocal-studio,.piano-editor,.instrument-panel'))return
    const target=e.target as HTMLElement
    if(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&!target.closest('input,textarea,select,[contenteditable]')&&selectedPlaylistTrack!==null){
      e.preventDefault();e.stopPropagation();movePlaylistTrack(selectedPlaylistTrack,e.key==='ArrowUp'?-1:1);return
    }
    clipEditorShortcut(e,{all:selectClips,copy:copyPlaylistClips,paste:pastePlaylistClips,remove:deleteClips,clear:clearClipSelection})
  }
  const renderClipClipboard=()=> <ClipClipboardToolbar area="Playlist" selecting={playlistTool==='select'} onSelectMode={()=>setPlaylistTool(t=>t==='select'?'move':'select')}
    hasClips={!!(clips.length||playlistAudio.length)} count={clipSelection.length+audioSelection.length} canPaste={playlistClipboard?.generation===projectGeneration.current} pasteAnchor={`bar ${Math.floor(playlistCursor/4)+1}`}
    all={selectClips} copy={copyPlaylistClips} paste={pastePlaylistClips} remove={deleteClips}
    eraser={{active:playlistTool==='erase',toggle:()=>{
      if(playlistTool==='erase'){setPlaylistTool(previousPlaylistTool.current);return}
      previousPlaylistTool.current=playlistTool;setPlaylistTool('erase')
    }}}/>
  const toggleSelectedMute=()=>{const muted=!selectedClipsMuted;stop();setClips(old=>old.map(c=>clipSelection.includes(clipKey(c))?{...c,muted}:c));setAudioClips(old=>old.map(c=>c.region==='playlist'&&audioSelection.includes(c.id)?{...c,muted}:c))}
  const [audioClips,setAudioClips]=useState<AudioClip[]>([])
  const [legacyVocalOpen,setLegacyVocalOpen]=useState(false)
  const [inspectedClipId,setInspectedClipId]=useState<string>()
  const inspectedClip=inspectedClipId?audioClips.find(c=>c.id===inspectedClipId&&c.region==='playlist'):undefined
  const openClipInspector=(clip:AudioClip)=>{setClipSelection([]);setAudioSelection([clip.id]);setInspectedClipId(clip.id)}

  const selectedClipsMuted=!!(clipSelection.length||audioSelection.length)&&clips.filter(c=>clipSelection.includes(clipKey(c))).every(c=>c.muted)&&audioClips.filter(c=>c.region==='playlist'&&audioSelection.includes(c.id)).every(c=>c.muted);
  useEffect(()=>engine.setAudioClips(audioClips),[audioClips])
  const playlistAudio=audioClips.filter(c=>c.region==='playlist')
  const playlistBars=Math.min(512,Math.max(16,...playlistAudio.map(c=>Math.ceil((c.start+c.duration*bpm/60)/4))))
  const playlistBeats=playlistBars*4
  const playlistWidth=timelineWidth(arrZoom*playlistBars/16,40,playlistBars*arrZoom,125)
  const vocalAudio=audioClips.filter(c=>c.region!=='playlist')
  const replaceVocalAudio=(next:AudioClip[])=>setAudioClips(old=>[...old.filter(c=>c.region==='playlist'),...next])
  const usedPlaylistStrips=trackLabels.flatMap((name,track)=>{
    const id='playlist-'+track
    return (playlistAudio.some(c=>(c.track===track&&c.vocalSource===undefined)||c.mixerDestination===id)||!!mix[id]||Object.values(mix).some(s=>s?.routes&&Object.hasOwn(s.routes,id)))?[{id,name:'Audio · '+name}]:[]
  })
  const clearArrangement=()=>{if(confirm('Clear arrangement patterns and Playlist audio?')){stop();setClips([]);setAudioClips(old=>old.filter(c=>c.region!=='playlist'));clearClipSelection()}}
  const sendVocalToPlaylist=(id:string)=>{const clip=vocalAudio.find(c=>c.id===id);if(!clip)return;if(clip.start>=64){showToast('Move the vocal inside the first 16 bars before sending to Playlist.');return}stop();setAudioClips(old=>old.map(c=>c.id===id?{...c,region:'playlist',track:c.track===3?5:4,vocalSource:c.track}:c));setClipSelection([]);setAudioSelection([id]);setSong(true);setActivePanel('Playlist');showToast('Vocal moved to Playlist with its Mixer effects.')}
  const chooseLoopRange=(range:PlaylistRange)=>{if(loopEnabled&&playing)stop();setLoopRange(range);markRange(true)}
  const loopFromSelection=()=>{
    const bounds=[...clips.filter(c=>clipSelection.includes(clipKey(c))).map(c=>{const start=patternStart(c);return [start/4,(start+patternLength(c,sourceBeats(c)))/4]}),...playlistAudio.filter(c=>audioSelection.includes(c.id)).map(c=>[c.start/4,(c.start+c.duration*bpm/60)/4])];
    if(bounds.length)chooseLoopRange({startBar:Math.max(0,Math.floor(Math.min(...bounds.map(b=>b[0])))),endBar:Math.min(16,Math.ceil(Math.max(...bounds.map(b=>b[1]))))})
  }
  const toggleLoop=()=>{stop();setLoopEnabled(!loopEnabled);markRange(true);if(!loopEnabled)setSong(true)}
  const selectRulerBar=(e:React.PointerEvent<HTMLElement>,mark=false)=>{
    if(e.button!==0||recording.phase!=='idle')return
    const grid=e.currentTarget.closest('.playlist-ruler-grid')!
    const at=(x:number)=>Math.max(0,Math.min(playlistBeats-.0001,beatAt(grid,x)))
    const target=at(e.clientX)
    e.preventDefault();e.currentTarget.focus({preventScroll:true});cancelGesture.current()
    if(mark){
      const barAt=(beat:number)=>Math.min(15,Math.floor(beat/4))
      cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
        if(target>=PLAYLIST_LENGTH&&!moved)return
        chooseLoopRange(toRange(moved?barAt(target):loopRange.startBar,barAt(at(end.clientX))))
      })
      return
    }
    setDragPlayhead(target)
    cancelGesture.current=pointerGesture(e.nativeEvent,
      end=>seekPlaylist(at(end.clientX)),
      {capture:e.currentTarget,threshold:0,onMove:move=>setDragPlayhead(at(move.clientX)),onEnd:()=>setDragPlayhead(null)})
  }

  const [song,setSong]=useState(false)
  const [bar,setBar]=useState(-1)
  const patterns=[...bank,{id:patternId,name:patternName,channels,notes}]
  const sourceBeats=(clip:Clip)=>{const p=patterns.find(p=>p.id===clip.pattern);return Math.max(2,p?.channels[0]?.steps.length??16,...(p?.notes??[]).map(n=>n.step+n.length))/4}
  useEffect(()=>{engine.setArrangement(song,patterns,clips);engine.setBarListener(setBar)},[song,bank,patternId,patternName,channels,notes,clips])
  const switchPattern=(id:string)=>{const p=patterns.find(x=>x.id===id);if(!p||id===patternId)return;setBank(patterns.filter(x=>x.id!==id));setPatternId(id);setPatternName(p.name);setChannels(p.channels);setNotes(p.notes)}
  const createPattern=(copy:boolean)=>{setBank(patterns);setPatternId(crypto.randomUUID());setPatternName('Pattern '+(patterns.length+1));if(!copy){setChannels(channels.map(c=>({...c,steps:Array(stepCount).fill(false)})));setNotes([])}}
  const addPatternClip=(track:number,bar:number)=>{const id=crypto.randomUUID();setClips(old=>[...old,{id,track,bar,pattern:patternId}]);setAudioSelection([]);setClipSelection([id])}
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
  const playbackRequest=useRef(0)
  const [pausedBeat,setPausedBeat]=useState(0)
  const [dragPlayhead,setDragPlayhead]=useState<number|null>(null)
  const songCursor=useRef(0),patternCursor=useRef(0)
  const revealPlaylistBeat=(beat:number)=>{
    const owner=arrangementRef.current,grid=owner?.querySelector('.playlist-ruler-grid')
    if(!owner||!grid)return
    const view=owner.getBoundingClientRect(),ruler=grid.getBoundingClientRect(),x=ruler.left+beat/playlistBeats*ruler.width
    if(x>=view.right-7||x<view.left+3)owner.scrollLeft+=x-view.left-view.width*.3
  }
  useEffect(()=>{
    let frame=0
    let previousBeat:number|undefined
    const draw=()=>{
      const playhead=dragPlayhead??(song?(engine.getSequencerBeat()??songCursor.current):songCursor.current)
      const beat=Math.min(playlistBeats-.0001,Math.max(0,playhead))
      const owner=arrangementRef.current
      owner?.style.setProperty('--playlist-head',beat/playlistBeats*100+'%')
      const grid=owner?.querySelector('.playlist-ruler-grid')
      if(owner&&grid&&playing&&song&&dragPlayhead===null&&previousBeat!==undefined){
        const view=owner.getBoundingClientRect(),ruler=grid.getBoundingClientRect()
        const previousX=ruler.left+previousBeat/playlistBeats*ruler.width,x=ruler.left+beat/playlistBeats*ruler.width
        const right=view.right-14,left=view.left+2
        // Follow a running head at the viewport edge; allow peeking elsewhere manually.
        if(previousX>=left&&previousX<=right&&(x>right||x<left))owner.scrollLeft+=x-view.left-view.width*.3
      }
      previousBeat=beat
      const handle=owner?.querySelector('.playlist-playhead-handle')
      handle?.setAttribute('aria-valuenow',beat.toFixed(3))
      handle?.setAttribute('aria-valuetext',`Bar ${Math.floor(beat/4)+1}, beat ${(beat%4+1).toFixed(2)}`)
      if(playing&&song&&dragPlayhead===null)frame=requestAnimationFrame(draw)
    }
    draw();return ()=>cancelAnimationFrame(frame)
  },[playing,song,activePanel,playlistMaximized,pausedBeat,dragPlayhead,playlistBeats])
  const [audioPreparing,setAudioPreparing]=useState(false)
  const start = async (position=song?songCursor.current:patternCursor.current,mode=song,useLoop=loopEnabled) => {
    const request=++playbackRequest.current
    setAudioPreparing(true)
    try {
      await engine.initialize();engine.setBpm(bpm);engine.setMasterVolume(master/100);engine.setChannels(channels)
      await engine.preparePianoRollPlayback();await engine.preparePlaylistAudio()
      if(request!==playbackRequest.current)return
      engine.setArrangement(mode,patterns,clips);engine.setPlaylistLoop(mode&&activePanel!=='Vocal Studio'&&useLoop?loopRange:null);engine.startSequencer(position,mode?playlistBars:0);if(mode)revealPlaylistBeat(engine.getSequencerBeat()??position);setPlaying(true)
    } catch (error) {
      if(request===playbackRequest.current)showToast(error instanceof Error?error.message:'Audio could not start. Check browser audio permissions.')
    } finally {if(request===playbackRequest.current)setAudioPreparing(false)}
  }
  const haltPlayback=(reset=false)=>{
    const cursor=song?songCursor:patternCursor
    const beat=engine.getSequencerBeat()
    if(reset){songCursor.current=0;patternCursor.current=0}
    else if(beat!==null)cursor.current=beat
    setPausedBeat(cursor.current)
    playbackRequest.current++;engine.stop();setAudioPreparing(false);setPlaying(false);setCurrentStep(-1)
  }
  const seekPlaylist=(target:number)=>{
    if(recording.phase!=='idle')return
    const beat=Math.max(0,Math.min(playlistBeats-.0001,target))
    const resume=playing||audioPreparing
    haltPlayback()
    songCursor.current=beat;setPausedBeat(beat);setPlaylistCursor(beat);setSong(true);revealPlaylistBeat(beat)
    const useLoop=loopEnabled&&beat>=loopRange.startBar*4&&beat<loopRange.endBar*4
    if(loopEnabled&&!useLoop)setLoopEnabled(false)
    if(resume)void start(beat,true,useLoop)
  }
  const applyStretchMode=()=>{
    if(recording.phase!=='idle'){showToast('Stop the current take before changing stretch.');return}
    haltPlayback();setAudioClips(old=>old.map(clip=>audioSelection.includes(clip.id)?{...clip,preservePitch:stretchMode==='pitch'}:clip))
  }
  const recording=usePlaylistRecorder({
   engine,devices,bpm,
   startPlayback:fromBeat=>{
    haltPlayback();setSong(true);setLoopEnabled(false)
    engine.setBpm(bpm);engine.setMasterVolume(master/100);engine.setChannels(channels);engine.setArrangement(true,patterns,clips);engine.setAudioClips(audioClips);engine.setPlaylistLoop(null)
    const anchor=engine.startSequencer(fromBeat,16)
    if(anchor!==undefined)setPlaying(true)
    return anchor
   },
   stopPlayback:()=>haltPlayback(),
   onClip:clip=>{setAudioClips(old=>[...old,clip]);setClipSelection([]);setAudioSelection([clip.id]);showToast(clip.name+' added to Playlist.')},
   notify:showToast,
  })
  const stop=()=>{if(!recording.stop())haltPlayback()}
  const recordingPhase=useRef(recording.phase);recordingPhase.current=recording.phase
  const togglePlay=()=>recording.phase!=='idle'||playing||audioPreparing?stop():void start()
  const changeTransportMode=(mode:boolean)=>{if(song===mode)return;stop();setSong(mode);setPausedBeat(mode?songCursor.current:patternCursor.current)}
  const changeProjectBpm=(next:number)=>{
    if(next===currentBpm.current||recording.phase!=='idle')return
    const hasSync=audioClips.some(clip=>validLoopBpm(clip.syncTempoBpm))
    const detach=hasSync&&audioClips.some(clip=>validLoopBpm(clip.syncTempoBpm)&&!followProjectTempo(clip,next).syncTempoBpm)
    if(hasSync||audioPreparing)haltPlayback()
    setBpm(next);engine.setBpm(next)
    if(hasSync)setAudioClips(old=>old.map(clip=>followProjectTempo(clip,next)))
    if(detach)showToast('An extreme stretch reached its limit. That clip was unlinked from BPM.')
  }
  const eligibleTempoClips=audioClips.filter(clip=>audioSelection.includes(clip.id)&&validLoopBpm(clip.sourceBpm))
  const applySelectionTempo=(fit:boolean)=>{
    if(recording.phase!=='idle'){showToast('Stop the current take before changing loop tempo.');return}
    if(!eligibleTempoClips.length)return
    haltPlayback()
    setAudioClips(old=>old.map(c=>audioSelection.includes(c.id)?fit?syncLibraryLoop(c,bpm):restoreLibraryLoopTempo(c):c))
  }

  const goToPlaylistRecorder=()=>{setPluginWindows(old=>old.filter(name=>name!=='BD Instruments'));setActivePanel('Playlist');showToast('Choose a vocal bus, bar and beat to record in Playlist.');requestAnimationFrame(()=>document.querySelector<HTMLElement>('.playlist-recorder button')?.focus())}
  const vstClipsRef=useRef(audioClips)
  vstClipsRef.current=audioClips
  const renderPlaylistRecorder=()=><><PlaylistImport tracks={trackLabels} onImport={(files,track,start)=>void importIntoPlaylist(files,track,start)} disabled={recording.phase!=='idle'} busy={importingAudio}/><PlaylistRecorder control={recording}/><ExternalVst clip={audioSelection.length===1?playlistAudio.find(c=>c.id===audioSelection[0]):undefined} notify={showToast} onRendered={(source,buffer,pluginName)=>{
   if(!vstClipsRef.current.includes(source)){showToast('The source clip changed during rendering. Select it and try again.');return}
   const id=crypto.randomUUID()
   stop()
   setAudioClips(old=>old.includes(source)?old.flatMap(c=>c===source?[{...c,muted:true},{...c,id,name:`${c.name} · ${pluginName}`,buffer,offset:0,duration:Math.min(c.duration,buffer.duration/(c.playbackRate??1)),muted:false}]:[c]):old)
   setClipSelection([]);setAudioSelection([id]);setSong(true)
   showToast('VST3 take added. The original is muted and can be restored.')
  }}/></>
  useEffect(()=>{if(activePanel!=='Playlist'&&activePanel!=='Workspace'&&recording.phase!=='idle')recording.stop()},[activePanel,recording.phase])
  const updateChannel = (id: string, patch: Partial<DrumChannel>) => {
    const replacesSound='sample' in patch||'instrumentPresetId' in patch
    setChannels(old=>old.map(c=>c.id!==id?c:{...c,...patch,...(replacesSound?{nativeVst:undefined}:{})}))
  }
  const toggleStep = (id: string, step: number) => setChannels(old => old.map(c => c.id === id ? { ...c, steps: c.steps.map((v, i) => i === step ? !v : v) } : c))
  const renderPiano=()=><PianoChannelSelector target={pianoId??'keys'} onTarget={setPianoTarget} channels={channels} channel={pianoChannel} canSend={canSendPiano} onSend={()=>{if(recordingPhase.current==='idle')setInstrumentPatternOpen(true);else showToast('Finish recording before sending a pattern.')}} onCopyGlobal={!pianoChannel&&voiceSettings.presetId&&pianoNotes.length?()=>addTrapPatchChannel(voiceSettings.presetId!,voiceSettings,true):undefined} onEditInstrument={id=>{if(pianoChannel?.nativeVst){openExternalLibrary(undefined,id);return}setInstrumentTarget(id);setPluginWindows(old=>old.filter(name=>name!=='BD Instruments'));setActivePanel('Instruments')}} onSample={patch=>{if(pianoChannel)updateChannel(pianoChannel.id,patch)}}>
   <PianoRoll key={pianoId??'keys'} channelId={pianoId} channelLabel={pianoChannel?.name} steps={stepCount} notes={pianoNotes} onChange={updatePianoNotes} preview={previewPiano} step={currentStep} onUndo={history.undo} onRedo={history.redo} canUndo={history.canUndo} canRedo={history.canRedo}/>
  </PianoChannelSelector>
  const snapshot = async (name=projectName) => ({format:'bd-studio-project',version:11,externalVst:await collectVstProjectBinding(),playbackMode:song?'song':'pattern',lanes,playlistTrackNames,mixerOrder,neutralMixerNames,audioClips:audioClips.map(c=>({...c,buffer:packAudio(c.buffer),originalVocalBuffer:packAudio(c.originalVocalBuffer)})),name,bpm,master,masterPitch,voiceSettings,mix,patternId,patternName,clips,notes,channels:channels.map(c=>({...c,sample:packAudio(c.sample)})),bank:bank.map(p=>({...p,channels:p.channels.map(c=>({...c,sample:packAudio(c.sample)}))})),assets:await Promise.all(assets.map(a=>packFile(a.file))),instrumentSample:packAudio(engine.getInstrumentSample())})
  const projectSavePending=useRef(false)
  const saveProject = async (rename=false) => {
    if(projectSavePending.current)return
    if(recording.phase!=='idle'){showToast('Stop the recording and wait for its waveform before saving.');return}
    const name=rename?window.prompt('Save project as',projectName):projectName
    if(!name?.trim())return
    const generation=projectGeneration.current
    projectSavePending.current=true
    try{
      const result=await saveProjectFile(name,()=>snapshot(name))
      if(result==='cancelled'||generation!==projectGeneration.current)return
      if(rename)setProjectName(name)
      showToast(result==='saved'?'Project saved with samples.':'Project sent to browser downloads. Enable “Ask where to save” to choose a folder.')
    }catch{showToast('Save failed. Your open project has not changed.')}
    finally{projectSavePending.current=false}
  }
  const [autoEnabled,setAutoEnabled]=useState(false)
  useEffect(()=>{if(!autoEnabled)return;const t=window.setTimeout(()=>{void snapshot().then(autosave).catch(()=>showToast('Autosave failed: browser storage unavailable or full.'))},2000);return()=>clearTimeout(t)},[autoEnabled,projectName,song,mixerOrder,neutralMixerNames,bpm,master,masterPitch,voiceSettings,mix,patternId,patternName,clips,notes,channels,bank,assets,audioClips,lanes,playlistTrackNames])
  const midiRef=useRef<HTMLInputElement>(null)
  const exportMidi=()=>{download(new Blob([encodeMidi(pianoNotes,bpm)],{type:'audio/midi'}),patternName+'.mid');showToast('Active pattern MIDI exported.')}
  const importMidi=async(file?:File)=>{if(!file)return;try{const result=decodeMidi(new Uint8Array(await file.arrayBuffer()));if(!confirm('Replace active pattern notes with MIDI? Only the first bar, all MIDI pitches (C−1 to G9).'))return;stop();updatePianoNotes(result.notes);if(result.bpm)changeProjectBpm(Math.max(40,Math.min(300,result.bpm)));showToast(`Imported ${result.notes.length} notes; ${result.omitted} omitted.`)}catch{showToast('Invalid or unsupported MIDI file.')}}

  const importFiles = (list: FileList | null) => { if (!list) return; const incoming = Array.from(list).map(file => ({ name: file.name, type: file.type || 'audio file', file })); setAssets(old => [...old, ...incoming]); showToast(`${incoming.length} audio file(s) imported.`) }
  const linkedFolder=useLinkedSampleFolder(showToast)
  const visibleFolderSamples=useMemo(()=>{
   const linkedPaths=new Set(linkedFolder.samples.map(s=>s.path))
   return [...folderSamples.filter(s=>!linkedPaths.has(s.path)),...linkedFolder.samples]
  },[folderSamples,linkedFolder.samples])
  const importSampleFolder=(list:FileList|null)=>{
    if(!list?.length)return
    const incoming=Array.from(list).filter(isAudioLibraryFile).map(file=>({path:file.webkitRelativePath||file.name,file}))
    if(!incoming.length){showToast('No audio files found in this folder.');return}
    setFolderSamples(old=>{const byPath=new Map(old.map(s=>[s.path,s]));for(const sample of incoming)byPath.set(sample.path,sample);return Array.from(byPath.values()).sort((a,b)=>a.path.localeCompare(b.path))})
    showToast(`${incoming.length} audio file(s) imported. Matching paths were updated, not duplicated.`)
    void writeSampleLibrary(incoming).catch(()=>showToast('Folder available for this session only: browser storage is full or unavailable.'))
  }
  const loadLibrarySample=async(source:SampleSource)=>{
    if(source.file)return engine.loadSample(source.file)
    if(source.readFile)return engine.loadSample(await source.readFile())
    const external=externalSound(source.bankId)
    if(external)return decodeExternalSound(external,f=>engine.loadSample(f))
    return source.bankId?soundBankBuffer(source.bankId):factorySample(source.name)
  }
  const [previewId,setPreviewId]=useState<string|null>(null)
  const previewRef=useRef<string|null>(null)
  const clearLibraryPreview=()=>{
    previewRef.current=null
    engine.stopLibraryPreview()
    setPreviewId(null)
  }
  const stopTransport=()=>{
    clearLibraryPreview()
    recording.stop();haltPlayback(true);if(arrangementRef.current)arrangementRef.current.scrollLeft=0
  }
  const previewSample=(id:string,source:SampleSource)=>{
    if(previewRef.current===id){clearLibraryPreview();return}
    previewRef.current=id;setPreviewId(id)
    const reset=()=>{
     previewRef.current=null;setPreviewId(null)
    }
    void engine.previewLibrarySample(()=>loadLibrarySample(source),reset,()=>{
     reset()
     showToast(source.readFile?'Sample unavailable. Reconnect its folder if access changed.':'Audio preview unavailable.')
    })
  }
  useEffect(()=>{
    if(!browserOpen){
     previewRef.current=null;engine.stopLibraryPreview();setPreviewId(null)
    }
  },[browserOpen])
  const finishSampleDrag=()=>{sampleDrag.current=null;rackInstrumentDrag.current=null;setDropTarget('')}
  const beginSampleDrag=(ev:DragEvent<HTMLElement>,source:SampleSource)=>{
    clearLibraryPreview()
    sampleDrag.current=source;rackInstrumentDrag.current=null
    ev.dataTransfer.setData(sampleMime,'sample')
    ev.dataTransfer.setData('text/plain',source.name)
    ev.dataTransfer.effectAllowed='copy'
  }
  const canDropSample=(ev:DragEvent<HTMLElement>)=>sampleDrag.current!==null&&Array.from(ev.dataTransfer.types).includes(sampleMime)
  const allowSampleDrop=(ev:DragEvent<HTMLElement>,target:string)=>{
    if(!canDropSample(ev))return
    ev.preventDefault();ev.stopPropagation();ev.dataTransfer.dropEffect='copy';setDropTarget(target)
  }
  const takeSample=(ev:DragEvent<HTMLElement>)=>{
    if(!canDropSample(ev))return null
    ev.preventDefault();ev.stopPropagation()
    const source=sampleDrag.current;finishSampleDrag()
    return source
  }
  const canDropTempo=(ev:DragEvent<HTMLElement>)=>canDropSample(ev)||Array.from(ev.dataTransfer.types).includes('Files')
  const loadTempoFile=async(file:File)=>{
    // Bound the bytes before decodeAudioData allocates PCM for the entire file.
    const maxBytes=/\.(wav|wave|aiff?|flac)$/i.test(file.name)?96*1024*1024:16*1024*1024
    if(file.size>maxBytes)throw new Error('tempo-file-too-large')
    return engine.loadSample(file)
  }
  const readTempoFile=(file:File)=>{
    if(isAudioLibraryFile(file))return {name:file.name,load:()=>loadTempoFile(file)}
    showToast('Choose a supported audio file, such as WAV or MP3.')
  }
  const readTempoDrop=(ev:DragEvent<HTMLElement>)=>{
    const source=takeSample(ev)
    if(source)return {name:source.name,load:async()=>source.file?loadTempoFile(source.file):source.readFile?loadTempoFile(await source.readFile()):loadLibrarySample(source)}
    const file=Array.from(ev.dataTransfer.files).find(isAudioLibraryFile)
    if(file)return {name:file.name,load:()=>loadTempoFile(file)}
    showToast('Drop a supported audio file, such as WAV or MP3.')
  }
  const beginRackInstrumentDrag=(ev:DragEvent<HTMLElement>,settings:VoiceSettings,name:string)=>{
    const sample=settings.instrument==='BD SAMPLER'?engine.getInstrumentSample():undefined
    const patch=sample?undefined:findTrapPatch(settings.presetId)
    if(!sample&&(!patch||settings.instrument==='BD SAMPLER')){ev.preventDefault();return}
    clearLibraryPreview();sampleDrag.current=null
    rackInstrumentDrag.current={name:sample?name:patch!.name,settings:sample?undefined:{...settings,presetId:patch!.id},sample}
    ev.dataTransfer.setData(rackInstrumentMime,'instrument')
    ev.dataTransfer.setData('text/plain',rackInstrumentDrag.current.name)
    ev.dataTransfer.effectAllowed='copy'
  }
  const rackDragInstrument=(ev:DragEvent<HTMLElement>)=>Array.from(ev.dataTransfer.types).includes(rackInstrumentMime)?rackInstrumentDrag.current:null
  const canDropInRack=(ev:DragEvent<HTMLElement>)=>!!rackDragInstrument(ev)||canDropSample(ev)||Array.from(ev.dataTransfer.types).includes('Files')
  const rackRowDropSpot=(ev:DragEvent<HTMLElement>,id:string):RackDropSpot=>{
    const row=ev.currentTarget.getBoundingClientRect(),at=ev.clientY-row.top
    const edge=Math.max(4,Math.min(7,row.height*.21))
    if(ev.clientY>0&&at>=0&&at<edge)return {before:id}
    if(ev.clientY>0&&at<=row.height&&at>row.height-edge){
      const next=channels[channels.findIndex(channel=>channel.id===id)+1]
      return next?{before:next.id}:{}
    }
    return {replace:id}
  }
  const rackGapDropSpot=(ev:DragEvent<HTMLElement>):RackDropSpot=>{
    const next=Array.from(ev.currentTarget.querySelectorAll<HTMLElement>('[data-rack-channel-id]')).find(row=>ev.clientY>0&&row.getBoundingClientRect().top>=ev.clientY)
    return next?{before:next.dataset.rackChannelId}:{}
  }
  const allowRackDrop=(ev:DragEvent<HTMLElement>,spot:RackDropSpot)=>{
    if(!canDropInRack(ev))return
    ev.preventDefault();ev.stopPropagation()
    const blocked=(recordingPhase.current!=='idle')||(!spot.replace&&channels.length>=32)
    ev.dataTransfer.dropEffect=blocked?'none':'copy'
    setDropTarget(blocked?'':rackDropKey(spot))
  }
  const leaveRackDrop=(ev:DragEvent<HTMLElement>)=>{
    if(!(ev.relatedTarget instanceof Node)||!ev.currentTarget.contains(ev.relatedTarget))setDropTarget(old=>old.startsWith('rack-')?'':old)
  }
  const rackDropChannels=useRef(channels)
  rackDropChannels.current=channels
  const commitRackSound=({before,replace}:RackDropSpot,name:string,title:string,sound:Partial<DrumChannel>)=>{
    const nextId=replace??crypto.randomUUID()
    setChannels(old=>{
      if(replace)return old.map(channel=>channel.id===replace?{...channel,...sound,nativeVst:undefined}:channel)
      if(old.length>=32)return old
      const occupied=new Set(old.map(channel=>channel.name.toLowerCase()))
      let label=name
      for(let i=2;occupied.has(label.toLowerCase());i++)label=`${name} ${i}`
      const channel:DrumChannel={...sound,id:nextId,name:label,volume:80,muted:false,steps:Array(old[0]?.steps.length??16).fill(false)}
      const at=before?old.findIndex(channel=>channel.id===before):old.length
      return at<0?old:[...old.slice(0,at),channel,...old.slice(at)]
    })
    setSelectedChannel(nextId);selectedRef.current=nextId;setAllChannels(false)
    showToast(replace?`${title} assigned. Steps, notes and Mixer route kept.`:`${title} added to Channel Rack.`)
  }
  const addRackSamplerFromPanel=(title:string)=>{
    const sample=engine.getInstrumentSample()
    if(!sample||recordingPhase.current!=='idle')return
    if(rackDropChannels.current.length>=32){showToast('Channel Rack is full (32 channels).');return}
    const name=sampleTitle(title)
    commitRackSound({},name,title,rackSampleReplacement(name,title,sample))
  }
  const dropRackItem=async(ev:DragEvent<HTMLElement>,{before,replace}:RackDropSpot)=>{
    if(!canDropInRack(ev))return
    const instrument=rackDragInstrument(ev)
    const source=canDropSample(ev)?sampleDrag.current:null
    const file=instrument||source?undefined:Array.from(ev.dataTransfer.files).find(isAudioLibraryFile)
    ev.preventDefault();ev.stopPropagation();finishSampleDrag()
    if(!instrument&&!source&&!file){showToast('Drop a supported audio file, such as WAV or MP3.');return}
    if(recordingPhase.current!=='idle'){showToast('Finish the current take before editing the Channel Rack.');return}
    if(!replace&&rackDropChannels.current.length>=32){showToast('Channel Rack is full (32 channels).');return}
    const generation=projectGeneration.current,pattern=currentPattern.current
    try{
      const sample=instrument?.sample??(source?await loadLibrarySample(source):file?await engine.loadSample(file):undefined)
      if(generation!==projectGeneration.current||pattern!==currentPattern.current||recordingPhase.current!=='idle')return
      if(!replace&&rackDropChannels.current.length>=32){showToast('Channel Rack is full (32 channels).');return}
      if((replace&&!rackDropChannels.current.some(c=>c.id===replace))||(before&&!rackDropChannels.current.some(c=>c.id===before))){
        showToast('That Channel Rack position changed. Drop the sound again.');return
      }
      const title=instrument?.name??source?.name??file?.name??'Imported sample'
      const name=file||source?.file||source?.readFile?sampleTitle(title):title
      const settings=instrument?.settings
      const sound:Partial<DrumChannel>=sample?rackSampleReplacement(name,title,sample):{
        name,instrumentPresetId:settings?.presetId,instrumentVoice:trapVoiceOverrides(settings),factorySoundName:undefined,
        sample:undefined,sampleName:undefined,sampleStart:undefined,sampleEnd:undefined,sampleLoop:undefined,sampleRootPitch:undefined
      }
      commitRackSound({before,replace},name,title,sound)
    }catch{if(generation===projectGeneration.current)showToast('Could not decode this sample. Try WAV or MP3.')}
  }
  const importIntoPlaylist=async(files:File[],track:number,placement:number,autoName=false)=>{
    if(!Number.isFinite(placement)||placement<0||placement>=PLAYLIST_LENGTH||!trackLabels[track])return
    if(recordingPhase.current!=='idle'){showToast('Finish the take before importing audio.');return}
    if(importBusy.current){showToast('Wait for the current import to finish.');return}
    importBusy.current=true;setImportingAudio(true)
    const generation=projectGeneration.current,added:AudioClip[]=[]
    try{
      for(const file of files){
        if(!isAudioLibraryFile(file))continue
        try{
          const buffer=await engine.loadSample(file)
          if(generation!==projectGeneration.current)return
          if(buffer.duration>0)added.push({id:crypto.randomUUID(),name:sampleTitle(file.name),buffer,start:placement,track,offset:0,duration:buffer.duration,gain:1,region:'playlist'})
        }catch{/* Skip undecodable files without losing the rest of the batch. */}
      }
      if(generation!==projectGeneration.current)return
      if(recordingPhase.current!=='idle'){showToast('Finish the take before importing audio.');return}
      if(!added.length){showToast('No audio could be imported. Try WAV or MP3.');return}
      haltPlayback();setSong(true);setAudioClips(old=>[...old,...added]);if(autoName)setPlaylistTrackName(track,added[0].name,true);setClipSelection([]);setAudioSelection(added.map(c=>c.id))
      const skipped=files.length-added.length
      showToast(`${added.length} audio file(s) added to ${trackLabels[track]}, bar ${Math.floor(placement/4)+1}.${skipped?` ${skipped} file(s) skipped.`:''}`)
    }finally{importBusy.current=false;setImportingAudio(false)}
  }
  const allowPlaylistDrop=(ev:DragEvent<HTMLElement>,target:string)=>{
    if(canDropSample(ev)){allowSampleDrop(ev,target);return}
    if(!Array.from(ev.dataTransfer.types).includes('Files'))return
    ev.preventDefault();ev.stopPropagation();ev.dataTransfer.dropEffect='copy';setDropTarget(target)
  }
  const dropPlaylistSample=async(ev:DragEvent<HTMLElement>,track:number,placement:number)=>{
    if(placement<0){ev.preventDefault();ev.stopPropagation();finishSampleDrag();showToast('Place new clips within the first 16 bars.');return}
    const source=takeSample(ev)
    if(!source){
      const files=Array.from(ev.dataTransfer.files)
      if(!files.length)return
      ev.preventDefault();ev.stopPropagation();finishSampleDrag()
      await importIntoPlaylist(files,track,placement,true)
      return
    }
    if(!Number.isFinite(placement)||placement<0||placement>=64)return
    const generation=projectGeneration.current
    try{
      const buffer=await loadLibrarySample(source)
      if(generation!==projectGeneration.current)return
      const sound=source.bankId?soundBank.find(x=>x.id===source.bankId):undefined
      const sourceBpm=externalSound(source.bankId)?.bpm??(sound&&'bpm' in sound?sound.bpm:undefined)
      const original:AudioClip={id:crypto.randomUUID(),name:source.name,buffer,start:placement,track,offset:0,duration:buffer.duration,gain:1,region:'playlist',sourceBpm}
      const clip=autoFitLoopsRef.current?syncLibraryLoop(original,currentBpm.current):original
      stop();setSong(true);setAudioClips(old=>[...old,clip]);setPlaylistTrackName(track,clip.name,true);setClipSelection([]);setAudioSelection([clip.id])
      showToast(`${source.name} added to ${trackLabels[track]}, bar ${Math.floor(placement/4)+1}${clip.syncTempoBpm?` · fitted to ${clip.syncTempoBpm} BPM`:''}.`)
    }catch{if(generation===projectGeneration.current)showToast('Could not decode this sample. Try WAV or MP3.')}
  }
  const assignSample = async (file?: File) => {
    if (!file) return
    const channel = channels.find(c => c.id === selectedRef.current); if (!channel) return
    const generation=projectGeneration.current,pattern=currentPattern.current
    try { const sample = await engine.loadSample(file); if(generation!==projectGeneration.current||pattern!==currentPattern.current)return; updateChannel(channel.id, rackSampleReplacement(sampleTitle(file.name),file.name,sample)); setAssets(old => [...old, { name: file.name, type: file.type || 'audio file', file }]); showToast(`${file.name} loaded. Steps, notes and Mixer route kept.`) }
    catch { if(generation===projectGeneration.current)showToast('Could not decode this audio file. Try WAV or MP3.') }
  }
  const snapAt=(beat:number,{exclude=[] as string[],min=0,max=64}:{exclude?:string[];min?:number;max?:number}={})=>{
    const audioEdges=playlistSnap==='events'?playlistAudio.filter(c=>!exclude.includes(c.id)).flatMap(c=>[c.start,c.start+c.duration*bpm/60]):[];
    const patternEdges=playlistSnap==='events'?clips.filter(c=>!exclude.includes(clipKey(c))).flatMap(c=>{const start=patternStart(c);return [start,start+patternLength(c,sourceBeats(c))]}):[];
    return snapPlaylistBeat(beat,playlistSnap,arrZoom,{events:[...audioEdges,...patternEdges],markers:rangeMarked?[loopRange.startBar*4,loopRange.endBar*4]:[],min,max});
  }
  const beatAt=(grid:Element,clientX:number)=>{const rect=grid.getBoundingClientRect();return (clientX-rect.left)/rect.width*playlistBeats}
  const audioDropPosition=(grid:Element,clientX:number)=>(beatAt(grid,clientX)>=PLAYLIST_LENGTH?-1:snapAt(beatAt(grid,clientX),{max:64-.001}))
  const playlistTicks=playlistTickCount(playlistSnap,arrZoom)
  const leavePlaylistDrop=(e:DragEvent<HTMLElement>,track:number)=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropTarget(old=>old.startsWith(`playlist-${track}-`)?'':old)}

  const getClipMove=(panel:HTMLElement,ev:PointerEvent,grab:number,min:number,max:number,exclude:string[],free:boolean)=>{
    const dest=document.elementFromPoint(ev.clientX,ev.clientY)?.closest<HTMLElement>('.track-grid[data-playlist-track]');if(!dest||!panel.contains(dest))return null;
    const rect=dest.getBoundingClientRect();if(!rect.width)return null;
    const track=Number(dest.dataset.playlistTrack),raw=beatAt(dest,ev.clientX)-grab;
    return {dest,track,width:rect.width,start:free?Math.max(min,Math.min(max,raw)):snapAt(raw,{exclude,min,max})}
  }
  const clipDragFeedback=(e:React.PointerEvent<HTMLButtonElement>,moving:boolean,free:boolean,length:number,label:string,targetOf:(ev:PointerEvent)=>ReturnType<typeof getClipMove>)=>{
    const capture=e.currentTarget,buttonMask=e.button===2?2:1,threshold=3;
    if(!moving)return {capture,buttonMask,threshold};
    const origin=capture.closest<HTMLElement>('.track-grid')!;
    const clip=capture.closest<HTMLElement>('.playlist-audio-clip,.playlist-pattern-clip')??capture;
    const top=clip.getBoundingClientRect().top-origin.getBoundingClientRect().top;
    const ghost=document.createElement('span');
    ghost.className='playlist-drag-preview';ghost.setAttribute('aria-hidden','true');ghost.textContent=label;
    return {capture,buttonMask,threshold,onMove:(ev:PointerEvent)=>{
      const target=targetOf(ev);
      if(!target){ghost.remove();return}
      if(ghost.parentNode!==target.dest)target.dest.append(ghost);
      ghost.style.transform=`translate3d(${target.start/playlistBeats*target.width}px,${target.dest===origin?top:1}px,0)`;
      ghost.style.width=`${Math.min(length,PLAYLIST_LENGTH-target.start)/playlistBeats*target.width}px`;
      ghost.dataset.free=String(free);
    },onEnd:()=>ghost.remove()};
  }
  const startPlaylistMarquee=(e:React.PointerEvent<HTMLDivElement>)=>{
    const target=e.target as HTMLElement
    if(playlistTool!=='select'||e.button!==0||!(target===e.currentTarget||target.closest('.arr-cell')))return
    const grid=e.currentTarget,panel=grid.closest<HTMLElement>('.arrangement')!
    e.preventDefault();e.stopPropagation();panel.focus({preventScroll:true});cancelGesture.current()
    const x=e.clientX,y=e.clientY,keep=e.shiftKey||e.ctrlKey||e.metaKey
    const overlay=document.createElement('div')
    overlay.className='playlist-marquee';overlay.setAttribute('aria-hidden','true')
    let highlighted:HTMLElement[]=[]
    const hit=(event:PointerEvent)=>{
      const viewport=panel.getBoundingClientRect()
      const box=clipSelectionBox(x,y,Math.max(viewport.left,Math.min(viewport.right,event.clientX)),Math.max(viewport.top,Math.min(viewport.bottom,event.clientY)))
      const elements=Array.from(panel.querySelectorAll<HTMLElement>('[data-pattern-select],[data-audio-select]')).filter(el=>overlapClipBox(box,el.getBoundingClientRect()))
      return {box,elements}
    }
    cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
      if(!moved){if(!keep)clearClipSelection();setPlaylistCursor(Math.floor(beatAt(grid,x)/4)*4);return}
      const {elements}=hit(end)
      const unique=(ids:string[])=>[...new Set(ids)]
      setClipSelection(unique([...(keep?clipSelection:[]),...elements.flatMap(el=>el.dataset.patternSelect?[el.dataset.patternSelect]:[])]))
      setAudioSelection(unique([...(keep?audioSelection:[]),...elements.flatMap(el=>el.dataset.audioSelect?[el.dataset.audioSelect]:[])]))
    },{threshold:4,capture:e.currentTarget,onMove:event=>{
      const {box,elements}=hit(event)
      if(!overlay.isConnected)document.body.append(overlay)
      Object.assign(overlay.style,{left:box.left+'px',top:box.top+'px',width:(box.right-box.left)+'px',height:(box.bottom-box.top)+'px'})
      for(const el of highlighted)el.classList.remove('playlist-marquee-hit')
      highlighted=elements;for(const el of highlighted)el.classList.add('playlist-marquee-hit')
    },onEnd:()=>{overlay.remove();for(const el of highlighted)el.classList.remove('playlist-marquee-hit')}})
  }
  const startPlaylistGroupDrag=(e:React.PointerEvent<HTMLButtonElement>,anchor:{start:number;track:number;key:string;audio:boolean})=>{
    if(e.shiftKey||e.ctrlKey||e.metaKey||!['move','select'].includes(playlistTool)&&e.button!==2&&!e.altKey)return false
    if(!(anchor.audio?audioSelection.includes(anchor.key):clipSelection.includes(anchor.key)))return false
    const p=clips.filter(c=>clipSelection.includes(clipKey(c))),a=playlistAudio.filter(c=>audioSelection.includes(c.id))
    if(p.length+a.length<2)return false
    const items=[...p.map(c=>({start:patternStart(c),track:c.track,length:patternLength(c,sourceBeats(c)),label:patterns.find(v=>v.id===c.pattern)?.name??'Pattern'})),
      ...a.map(c=>({start:c.start,track:c.track,length:c.duration*bpm/60,label:c.name}))]
    const capture=e.currentTarget,grid=capture.closest<HTMLElement>('.track-grid')!,panel=grid.closest<HTMLElement>('.arrangement')!
    const grab=beatAt(grid,e.clientX)-anchor.start
    const min=anchor.start-Math.min(...items.map(c=>c.start)),max=anchor.start+PLAYLIST_LENGTH-.001-Math.max(...items.map(c=>c.start))
    const lowerTrack=anchor.track-Math.min(...items.map(c=>c.track)),upperTrack=anchor.track+trackLabels.length-1-Math.max(...items.map(c=>c.track))
    const targetOf=(event:PointerEvent)=>{
      const point=getClipMove(panel,event,grab,min,max,[],true)
      return point?{shift:point.start-anchor.start,shiftTrack:Math.max(lowerTrack,Math.min(upperTrack,point.track))-anchor.track}:null
    }
    const ghosts=items.map(({label})=>{const el=document.createElement('span');el.className='playlist-drag-preview';el.dataset.free='true';el.textContent=label;el.setAttribute('aria-hidden','true');return el})
    cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
      if(!moved)return
      const point=targetOf(end);if(!point||Math.abs(point.shift)<1e-8&&!point.shiftTrack)return
      const {shift,shiftTrack}=point, movedPatterns=new Map(p.map(c=>[clipKey(c),placePattern(c,Math.max(0,patternStart(c)+shift),c.track+shiftTrack)]))
      stop()
      setClips(old=>old.map(c=>movedPatterns.get(clipKey(c))??c))
      setAudioClips(old=>old.map(c=>c.region==='playlist'&&audioSelection.includes(c.id)?{...c,start:Math.max(0,c.start+shift),track:c.track+shiftTrack}:c))
      const movedKeys=[...movedPatterns.values()].map(clipKey)
      setClipSelection(movedKeys)
    },{capture,buttonMask:e.button===2?2:1,threshold:3,onMove:event=>{
      const point=targetOf(event)
      if(!point){ghosts.forEach(el=>el.remove());return}
      items.forEach((item,i)=>{
        const dest=panel.querySelector<HTMLElement>(`.track-grid[data-playlist-track="${item.track+point.shiftTrack}"]`)
        if(!dest)return
        const ghost=ghosts[i],start=item.start+point.shift
        if(ghost.parentNode!==dest)dest.append(ghost)
        ghost.style.left=`${start/playlistBeats*100}%`
        ghost.style.width=`${Math.min(item.length,PLAYLIST_LENGTH-start)/playlistBeats*100}%`
      })
    },onEnd:()=>ghosts.forEach(el=>el.remove())})
    return true
  }
  const erasePlaylistClip=(type:'pattern'|'audio',id:string)=>{
    arrangementRef.current?.focus({preventScroll:true})
    stop()
    if(type==='pattern'){
      setClips(old=>old.filter(c=>clipKey(c)!==id));setClipSelection(old=>old.filter(key=>key!==id))
    }else{
      setAudioClips(old=>old.filter(c=>c.id!==id||c.region!=='playlist'));setAudioSelection(old=>old.filter(key=>key!==id))
    }
  }
  const tryPlaylistErase=(e:React.PointerEvent<HTMLButtonElement>,type:'pattern'|'audio',id:string)=>{
    // macOS may report Ctrl-click as a secondary button. Plain right-drag stays free move.
    const controlClick=e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&(e.button===0||e.button===2)
    const eraserClick=playlistTool==='erase'&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey
    if(!controlClick&&!eraserClick)return false
    const button=e.currentTarget
    cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
      if(!moved&&button.contains(document.elementFromPoint(end.clientX,end.clientY)))erasePlaylistClip(type,id)
    },{threshold:4,capture:button,buttonMask:e.button===2?2:1})
    return true
  }
  const editAudioClip=(clip:AudioClip,e:React.PointerEvent<HTMLButtonElement>)=>{
    if(e.button!==0&&e.button!==2)return;const free=e.button===2||(e.button===0&&e.altKey);
    e.preventDefault();e.stopPropagation();e.currentTarget.focus({preventScroll:true});cancelGesture.current();
    if(tryPlaylistErase(e,'audio',clip.id))return;
    if(startPlaylistGroupDrag(e,{start:clip.start,track:clip.track,key:clip.id,audio:true}))return;
    const grid=e.currentTarget.closest<HTMLElement>('.track-grid')!;
    const barRect=grid.getBoundingClientRect(),clipRect=e.currentTarget.getBoundingClientRect(),secondsPerBeat=60/bpm;
    const pos=beatAt(grid,e.clientX),grab=Math.max(0,pos-clip.start),len=clip.duration/secondsPerBeat,rate=clip.playbackRate??1;
    const fromX=e.clientX,trimIn=fromX<clipRect.left+clipRect.width/2,multi=e.shiftKey||e.ctrlKey||e.metaKey;
    const ids=audioSelection.includes(clip.id)?audioSelection:[clip.id],moving=playlistAudio.filter(c=>ids.includes(c.id));
    const min=clip.start-Math.min(...moving.map(c=>c.start)),max=clip.start+PLAYLIST_LENGTH-.001-Math.max(...moving.map(c=>c.start));
    const panel=grid.closest<HTMLElement>('.arrangement')!;
    const targetOf=(ev:PointerEvent)=>getClipMove(panel,ev,grab,min,max,ids,free);
    const select=()=>{if(!multi)setClipSelection([]);setAudioSelection(old=>multi?(old.includes(clip.id)?old.filter(id=>id!==clip.id):[...old,clip.id]):[clip.id])};
    if(multi&&!free){select();return}
    const move=free||playlistTool==='move'||playlistTool==='select'
    cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
     if(!free&&playlistTool==='slice'&&!moved){
      const cut=(snapAt(pos,{exclude:[clip.id],min:clip.start,max:clip.start+len})-clip.start)*secondsPerBeat;
      if(cut>.01&&cut<clip.duration-.01){
       stop();const id=crypto.randomUUID();
       setAudioClips(old=>old.flatMap(c=>c.id===clip.id?[{...c,duration:cut},{...c,id,start:c.start+cut/secondsPerBeat,offset:c.offset+audioSourceWindow(cut,rate),duration:c.duration-cut}]:[c]));setClipSelection([]);setAudioSelection([id])
      }else select();
      return
     }
     if(!free&&(playlistTool==='trim'||playlistTool==='stretch')&&moved){
      const delta=(end.clientX-fromX)/barRect.width*playlistBeats;
      const edge=clip.start+(trimIn?0:len),bound=clip.start+len;
      stop();setAudioClips(old=>old.map(c=>{
       if(c.id!==clip.id)return c;
       if(playlistTool==='stretch'){
        const sourceBeats=len*rate;
        const lower=trimIn?Math.max(0,bound-sourceBeats/RATE_MIN):clip.start+sourceBeats/RATE_MAX,upper=trimIn?bound-sourceBeats/RATE_MAX:Math.min(PLAYLIST_LENGTH,clip.start+sourceBeats/RATE_MIN);
        if(upper<lower)return c;
        const target=snapAt(edge+delta,{exclude:[c.id],min:lower,max:upper});
        const newLength=trimIn?bound-target:target-clip.start;
        return {...c,start:trimIn?target:c.start,duration:newLength*secondsPerBeat,playbackRate:sourceBeats/newLength,preservePitch:stretchMode==='pitch'}
       }
       if(trimIn){
        const lower=Math.max(0,c.start-c.offset/(rate*secondsPerBeat)),upper=bound-.01/secondsPerBeat;
        if(upper<lower)return c;
        const target=snapAt(edge+delta,{exclude:[c.id],min:lower,max:upper});
        const shift=(target-c.start)*secondsPerBeat;return {...c,start:target,offset:Math.max(0,c.offset+shift*rate),duration:c.duration-shift}
       }
       const target=snapAt(edge+delta,{exclude:[c.id],min:c.start+.01/secondsPerBeat,max:Math.min(PLAYLIST_LENGTH,c.start+(c.buffer.duration-c.offset)/(rate*secondsPerBeat))});
       return {...c,duration:(target-c.start)*secondsPerBeat}
      }));setClipSelection([]);setAudioSelection([clip.id]);return
     }
     if(move&&moved){
      const target=targetOf(end);if(!target)return;
      const deltaStart=target.start-clip.start,deltaTrack=target.track-clip.track;
      if(moving.some(c=>c.start+deltaStart<0||c.start+deltaStart>=PLAYLIST_LENGTH||c.track+deltaTrack<0||c.track+deltaTrack>=trackLabels.length))return;
      stop();setAudioClips(old=>old.map(c=>ids.includes(c.id)?{...c,start:c.start+deltaStart,track:c.track+deltaTrack}:c));setClipSelection([]);setAudioSelection(ids);return
     }
     if(!moved)select()
    },clipDragFeedback(e,move,free,len,clip.name,targetOf))
  }
  const editPatternClip=(clip:Clip,e:React.PointerEvent<HTMLButtonElement>)=>{
    if(e.button!==0&&e.button!==2)return;const free=e.button===2||(e.button===0&&e.altKey);
    e.preventDefault();e.stopPropagation();e.currentTarget.focus({preventScroll:true});cancelGesture.current();
    if(tryPlaylistErase(e,'pattern',clipKey(clip)))return;
    if(startPlaylistGroupDrag(e,{start:patternStart(clip),track:clip.track,key:clipKey(clip),audio:false}))return;
    const grid=e.currentTarget.closest<HTMLElement>('.track-grid')!,r=grid.getBoundingClientRect(),clipRect=e.currentTarget.getBoundingClientRect();
    const key=clipKey(clip),source=sourceBeats(clip),start=patternStart(clip),len=patternLength(clip,source),rate=patternRate(clip),trim=clip.trimBeats??0,endBeat=start+len;
    const fromX=e.clientX,pos=beatAt(grid,fromX),grab=Math.max(0,pos-start),trimIn=fromX<clipRect.left+clipRect.width/2,multi=e.shiftKey||e.ctrlKey||e.metaKey;
    const keys=clipSelection.includes(key)?clipSelection:[key],moving=clips.filter(c=>keys.includes(clipKey(c)));
    const min=start-Math.min(...moving.map(patternStart)),max=start+PLAYLIST_LENGTH-.001-Math.max(...moving.map(patternStart));
    const panel=grid.closest<HTMLElement>('.arrangement')!;
    const targetOf=(ev:PointerEvent)=>getClipMove(panel,ev,grab,min,max,keys,free);
    const select=()=>{if(!multi)setAudioSelection([]);setClipSelection(old=>multi?(old.includes(key)?old.filter(k=>k!==key):[...old,key]):[key])};
    if(multi&&!free){select();return}
    const move=free||playlistTool==='move'||playlistTool==='select'
    cancelGesture.current=pointerGesture(e.nativeEvent,(end,moved)=>{
     if(!free&&playlistTool==='slice'&&!moved){
      const cut=snapAt(pos,{exclude:[key],min:start,max:endBeat})-start;
      if(cut>=1/64&&cut<=len-1/64){
       const left=placePattern({...clip,lengthBeats:cut},start),right=placePattern({...clip,id:undefined,lengthBeats:len-cut,trimBeats:trim+cut*rate},start+cut);
       stop();setClips(old=>old.flatMap(c=>clipKey(c)===key?[left,right]:[c]));setAudioSelection([]);setClipSelection([clipKey(right)])
      }else select();
      return
     }
     if(!free&&(playlistTool==='trim'||playlistTool==='stretch')&&moved){
      const delta=(end.clientX-fromX)/r.width*playlistBeats,edge=trimIn?start:endBeat;
      let next:Clip;
      if(playlistTool==='stretch'){
       const sourceSpan=len*rate,lower=trimIn?Math.max(0,endBeat-sourceSpan/RATE_MIN):start+sourceSpan/RATE_MAX,upper=trimIn?endBeat-sourceSpan/RATE_MAX:Math.min(PLAYLIST_LENGTH,start+sourceSpan/RATE_MIN);
       if(upper<lower)return;
       const target=snapAt(edge+delta,{exclude:[key],min:lower,max:upper}),lengthBeats=trimIn?endBeat-target:target-start;
       next=placePattern({...clip,lengthBeats,stretchRate:sourceSpan/lengthBeats},trimIn?target:start)
      }else{
       const lower=trimIn?Math.max(0,start-trim/rate):start+1/64,upper=trimIn?endBeat-1/64:Math.min(PLAYLIST_LENGTH,start+(source-trim)/rate);
       if(upper<lower)return;
       const target=snapAt(edge+delta,{exclude:[key],min:lower,max:upper});
       next=placePattern({...clip,lengthBeats:trimIn?endBeat-target:target-start,trimBeats:trimIn?Math.max(0,trim+(target-start)*rate):trim},trimIn?target:start)
      }
      stop();setClips(old=>old.map(c=>clipKey(c)===key?next:c));setAudioSelection([]);setClipSelection([clipKey(next)]);return
     }
     if(move&&moved){
      const target=targetOf(end);if(!target)return;
      const deltaStart=target.start-start,deltaTrack=target.track-clip.track;
      if(moving.some(c=>patternStart(c)+deltaStart<0||patternStart(c)+deltaStart>=PLAYLIST_LENGTH||c.track+deltaTrack<0||c.track+deltaTrack>=trackLabels.length))return;
      const moved=moving.map(c=>placePattern(c,patternStart(c)+deltaStart,c.track+deltaTrack));
      stop();setClips(old=>[...old.filter(c=>!keys.includes(clipKey(c))),...moved]);setAudioSelection([]);setClipSelection(moved.map(clipKey));return
     }
     if(!moved){select();if(free)switchPattern(clip.pattern)}
    },clipDragFeedback(e,move,free,len,patterns.find(p=>p.id===clip.pattern)?.name??'Pattern',targetOf))
  }
  const resizeChannels = (count:number) => {
    if(count<2||count>32)return
    if(count<channels.length&&!window.confirm('Remove the last channels from this pattern?'))return
    const next=channels.slice(0,count)
    while(next.length<count)next.push({id:crypto.randomUUID(),name:`Sampler ${next.length+1}`,volume:80,muted:false,steps:Array(stepCount).fill(false)})
    setChannels(next.map(c=>c.midiReceiveFrom&&!next.some(source=>source.id===c.midiReceiveFrom)?{...c,midiReceiveFrom:undefined}:c));if(!next.some(c=>c.id===selectedChannel)){setSelectedChannel(next[0].id);selectedRef.current=next[0].id}
  }
  const addChannel = () => resizeChannels(channels.length+1)
  const selectRackChannel=(id:string)=>{setAllChannels(false);setSelectedChannel(id);selectedRef.current=id}
  const addNativeRack=async(plugin:PluginSelection,savedChannel?:string)=>{
    const generation=externalInstrumentGeneration.current
    const valid=()=>generation===projectGeneration.current&&recordingPhase.current==='idle'
    if(!valid())throw Error('Project changed or is recording. No instrument was added.')
    const existing=channels.find(c=>c.id===(savedChannel??rackVstDialog)&&c.nativeVst)||channels.find(c=>c.nativeVst)
    if(!existing&&channels.length>=32)throw Error('Channel Rack is full (32 channels).')
    const channel:DrumChannel={...existing,id:existing?.id??crypto.randomUUID(),name:plugin.name,volume:existing?.volume??80,muted:existing?.muted??false,steps:existing?.steps??Array<boolean>(stepCount).fill(false),nativeVst:true,rackIcon:'synth'}
    if(playing||audioPreparing)stop()
    await beginVstLive(engine,plugin,channel)
    if(!valid()){stopVstLive(engine);throw Error('Project changed before the instrument was ready.')}
    setChannels(old=>existing?old.map(c=>c.id===channel.id?channel:c):[...old,channel])
    setBank(old=>old.map(p=>({...p,channels:p.channels.map(c=>c.id===channel.id?{...c,name:plugin.name}:c)})))
    setRackVstDialog(channel.id);setRackVstSelection({channelId:channel.id,plugin,generation});selectRackChannel(channel.id);setRackOpen(true);setPianoTarget(channel.id);setActivePanel('Piano Roll')
    showToast(plugin.name+' · live VST3 on Channel Rack')
  }
  const openRackOptions=(event:React.MouseEvent<HTMLElement>|React.KeyboardEvent<HTMLElement>,id:string)=>{
    event.preventDefault();event.stopPropagation();selectRackChannel(id)
    const rect=event.currentTarget.getBoundingClientRect()
    const pointer='clientX' in event&&event.type==='contextmenu'&&(event.clientX!==0||event.clientY!==0)
    setRackPopup({id,mode:'menu',x:pointer?event.clientX:rect.left,y:pointer?event.clientY:rect.bottom,generation:projectGeneration.current})
  }
  const rackChannel=rackPopup?.generation===projectGeneration.current?channels.find(c=>c.id===rackPopup.id):undefined
  const closeRackOptions=()=>setRackPopup(null)
  const fillRackSteps=(channel:DrumChannel,every:number,offset=0)=>{
    if(!Number.isInteger(every)||every<1||every>stepCount||!Number.isInteger(offset)||offset<0||offset>=stepCount)return
    updateChannel(channel.id,{steps:channel.steps.map((_,i)=>i>=offset&&(i-offset)%every===0),stepVelocity:undefined})
    closeRackOptions()
  }
  const rackCommand=(command:RackMenuAction)=>{
    if(!rackChannel||!rackPopup)return
    const c=rackChannel,id=c.id,own=notes.filter(n=>n.channelId===id)
    const mode=command==='midi-in'||command==='midi-out'?command:command==='fill-custom'?'fill':command==='graph'?'graph':command==='appearance'?'appearance':null
    if(mode){setRackPopup({...rackPopup,mode});return}
    closeRackOptions()
    switch(command){
      case 'piano':setPianoTarget(id);setActivePanel('Piano Roll');break
      case 'send':
        if(!own.some(n=>!n.muted&&n.velocity>0)||recordingPhase.current!=='idle')break
        setPianoTarget(id);setActivePanel('Piano Roll');setInstrumentPatternOpen(true);break
      case 'insert':case 'replace':openRackPluginPicker(command,id);break
      case 'random-color':{const colors=rackColors.filter(color=>color!==c.rackColor);updateChannel(id,{rackColor:colors[Math.floor(Math.random()*colors.length)]});break}
      case 'clone':{
        if(channels.length>=32||c.nativeVst)break
        const newId=crypto.randomUUID(),index=channels.findIndex(channel=>channel.id===id)
        const base=c.name+' copy';let name=base
        for(let i=2;channels.some(channel=>channel.name===name);i++)name=base+' '+i
        setChannels(old=>[...old.slice(0,index+1),{...c,id:newId,name,midiReceiveFrom:undefined,factorySoundName:c.factorySoundName??(!c.sample&&!c.instrumentPresetId?factoryVoiceName(c.name):undefined),steps:[...c.steps],stepVelocity:c.stepVelocity?.slice()},...old.slice(index+1)])
        setNotes(old=>[...old,...own.map(n=>({...n,channelId:newId}))])
        if(mix[id])setMix(old=>({...old,[newId]:old[id]}))
        selectRackChannel(newId);break
      }
      case 'delete':{
        if(channels.length<=2||!window.confirm(`Delete “${c.name}” and its notes from this pattern?`))break
        if(c.nativeVst&&savedVstBinding()?.rackChannelId===id){stopVstLive(engine);setRackVstSelection(undefined)}
        const next=channels.filter(channel=>channel.id!==id)
        setChannels(next.map(channel=>channel.midiReceiveFrom===id?{...channel,midiReceiveFrom:undefined}:channel));setNotes(old=>old.filter(n=>n.channelId!==id));selectRackChannel(next[0].id)
        if(pianoTarget===id)setPianoTarget(next[0].id)
        break
      }
      case 'copy':case 'cut':
        setRackCopy({steps:[...c.steps],velocity:c.stepVelocity?.slice(),notes:own.map(n=>({...n}))})
        if(command==='cut'){updateChannel(id,{steps:c.steps.map(()=>false),stepVelocity:undefined});setNotes(old=>old.filter(n=>n.channelId!==id))}
        showToast(command==='cut'?'Channel steps and notes cut.':'Channel steps and notes copied.');break
      case 'paste':
        if(!rackCopy)break
        updateChannel(id,{steps:c.steps.map((_,i)=>!!rackCopy.steps[i]),stepVelocity:c.steps.map((_,i)=>rackVelocity(rackCopy.velocity?.[i]))})
        setNotes(old=>[...old.filter(n=>n.channelId!==id),...rackCopy.notes.filter(n=>n.step<stepCount).map(n=>({...n,channelId:id,length:Math.min(n.length,stepCount-n.step)}))]);break
      case 'fill2':case 'fill4':case 'fill8':fillRackSteps(c,Number(command.slice(4)));break
      case 'left':case 'right':{
        const delta=command==='left'?-1:1,wrap=(v:number)=>(v+stepCount)%stepCount
        updateChannel(id,{steps:c.steps.map((_,i)=>c.steps[wrap(i-delta)]),stepVelocity:c.steps.map((_,i)=>rackVelocity(c.stepVelocity?.[wrap(i-delta)]))})
        setNotes(old=>old.map(n=>{if(n.channelId!==id)return n;const step=wrap(n.step+delta);return {...n,step,length:Math.min(n.length,stepCount-step)}}));break
      }
    }
  }
  const addTrapPatchChannel=(id:string,settings:VoiceSettings,moveNotes=false)=>{
    const patch=findTrapPatch(id);if(!patch)return
    if(channels.length>=32){showToast('Channel Rack is full (32 channels).');return}
    const channelId=crypto.randomUUID()
    const taken=new Set(channels.map(c=>c.name.toLowerCase()))
    let name=patch.name
    for(let i=2;taken.has(name.toLowerCase());i++)name=patch.name+' '+i
    setChannels(old=>[...old,{id:channelId,name,instrumentPresetId:id,instrumentVoice:trapVoiceOverrides(settings),volume:80,muted:false,steps:Array(old[0]?.steps.length??16).fill(false)}])
    if(moveNotes)setNotes(old=>old.map(n=>n.channelId?n:{...n,channelId}))
    selectedRef.current=channelId;setSelectedChannel(channelId);setAllChannels(false);setRackOpen(true);setPianoTarget(channelId)
    setPluginWindows(old=>old.filter(window=>window!=='BD Instruments'))
    setActivePanel('Piano Roll');showToast(moveNotes?name+' added to Channel Rack with your Piano Roll notes.':name+' added to Channel Rack. Draw notes in its Piano Roll.')
  }
  const trapChannels=channels.filter(c=>!c.sample&&findTrapPatch(c.instrumentPresetId))
  const editInstrument=trapChannels.find(c=>c.id===instrumentTarget)
  const instrumentEditorSettings=(editInstrument&&channelTrapVoice(editInstrument.instrumentPresetId,editInstrument.instrumentVoice))??voiceSettings
  const editInstrumentVoice=(settings:VoiceSettings)=>{
    if(!editInstrument){setVoiceSettings(settings);return}
    const patch=findTrapPatch(settings.presetId)
    if(!patch)return
    const overrides=trapVoiceOverrides(settings)
    const update=(c:DrumChannel)=>c.id===editInstrument.id&&findTrapPatch(c.instrumentPresetId)?
      {...c,name:c.instrumentPresetId===patch.id?c.name:patch.name,instrumentPresetId:patch.id,instrumentVoice:overrides}:c
    setChannels(old=>old.map(update))
    setBank(old=>old.map(p=>{
      if(!p.channels.some(c=>c.id===editInstrument.id&&findTrapPatch(c.instrumentPresetId)))return p
      return {...p,channels:p.channels.map(update)}
    }))
  }
  const instrumentPanel=()=> <InstrumentPanel engine={engine} settings={instrumentEditorSettings}
      onChange={editInstrumentVoice} onRecordInPlaylist={goToPlaylistRecorder} onAddPatch={addTrapPatchChannel}
      onRackDrag={beginRackInstrumentDrag} onRackDragEnd={finishSampleDrag} onRackAddSampler={addRackSamplerFromPanel}
      scope={{channels:trapChannels,channel:editInstrument,onTarget:setInstrumentTarget}}/>
  const sendInstrumentPattern=(track:number,destinationBar:number)=>{
    if(!canSendPiano||!pianoChannel||!trackLabels[track]||destinationBar<0||destinationBar+pianoSendBars>16||recordingPhase.current!=='idle')return
    const id=crypto.randomUUID(),clipId=crypto.randomUUID(),base=pianoChannel.name+' · Pattern'
    let name=base
    for(let i=2;patterns.some(p=>p.name===name);i++)name=base+' '+i
    const isolated:Pattern={id,name,channels:channels.map(c=>({...c,steps:Array<boolean>(pianoSendBars*16).fill(false)})),notes:pianoNotes.map(n=>({...n}))}
    stop()
    setBank(old=>[...old,isolated])
    setClips(old=>[...old,{id:clipId,track,bar:destinationBar,pattern:id}])
    setInstrumentPatternOpen(false);setClipSelection([clipId]);setAudioSelection([]);setSong(true)
    setPluginWindows(old=>old.filter(name=>name!=='Piano Roll'))
    setActivePanel('Playlist');showToast(name+' added to '+trackLabels[track]+', bar '+(destinationBar+1)+'.')
    requestAnimationFrame(()=>document.querySelector<HTMLElement>('.playlist-pattern-clip.selected')?.scrollIntoView({block:'nearest',inline:'nearest'}))
  }
  const openRackPluginPicker=(mode:RackPickerMode='insert',channelId?:string)=>{
    if(recordingPhase.current!=='idle'){showToast('Finish recording before loading an instrument.');return}
    if(mode==='insert'&&channels.length>=32){showToast('Channel Rack is full (32 channels).');return}
    if(channelId&&!channels.some(c=>c.id===channelId))return
    setRackPluginPicker({mode,channelId,pattern:currentPattern.current,generation:projectGeneration.current})
  }
  const auditionRackPlugin=async(choice:RackPickerChoice)=>{
    if(choice.kind==='sample'||choice.kind==='slices')return engine.previewFile(choice.file)
    if(choice.kind==='drum')return engine.previewChannel({id:'rack-picker-audition',name:choice.name,volume:80,muted:false,steps:[]})
    const patch=findTrapPatch(choice.id)
    if(!patch)throw Error('The instrument preset could not be found.')
    await engine.previewInstrument({...patch.settings,presetId:patch.id})
  }
  const useRackPlugin=async(choice:RackPickerChoice)=>{
    const request=rackPluginPicker
    if(!request)return
    if((choice.kind==='sample'||choice.kind==='slices')&&!isAudioLibraryFile(choice.file))throw Error('Choose a supported audio file, such as WAV or MP3.')
    if(choice.kind==='slices'&&channels.length+choice.count>32)throw Error('Choose fewer chops. The Channel Rack has room for '+(32-channels.length)+' more channels.')
    if(request.mode==='insert'&&channels.length>=32)throw Error('Channel Rack is full (32 channels).')
    const patch=choice.kind==='preset'?findTrapPatch(choice.id):undefined
    if(choice.kind==='preset'&&!patch)throw Error('The instrument preset could not be found.')
    const sample=choice.kind==='sample'||choice.kind==='slices'?await engine.loadSample(choice.file):choice.kind==='drum'?await factorySample(choice.name):undefined
    if(request.generation!==projectGeneration.current||request.pattern!==currentPattern.current||
       recordingPhase.current!=='idle')throw Error('The project changed. Close the picker and try again.')
    if(choice.kind==='slices'&&sample){
      const chopped=equalSampleChops(sample,choice.count),ids=chopped.map(()=>crypto.randomUUID())
      haltPlayback()
      setChannels(old=>{
        if(old.length+chopped.length>32)return old
        const occupied=new Set(old.map(c=>c.name.toLowerCase()))
        const fresh=chopped.map((buffer,i):DrumChannel=>{
          const base=sampleTitle(choice.name)+' · Chop '+(i+1)
          let name=base
          for(let n=2;occupied.has(name.toLowerCase());n++)name=base+' ('+n+')'
          occupied.add(name.toLowerCase())
          return {id:ids[i],name,sample:buffer,sampleName:name,volume:80,muted:false,steps:Array<boolean>(old[0]?.steps.length??16).fill(false)}
        })
        const after=old.findIndex(c=>c.id===request.channelId)
        return after<0?[...old,...fresh]:[...old.slice(0,after+1),...fresh,...old.slice(after+1)]
      })
      setSelectedChannel(ids[0]);selectedRef.current=ids[0];setAllChannels(false);setRackOpen(true);setPianoTarget(ids[0]);setRackPluginPicker(null);setActivePanel('Piano Roll')
      showToast(chopped.length+' playable chops added to Channel Rack. The source audio was not changed.')
      return
    }
    const replacement:Partial<DrumChannel>={
      ...(patch?{instrumentPresetId:patch.id}:{instrumentPresetId:undefined}),
      instrumentVoice:undefined,factorySoundName:choice.kind==='drum'?choice.name:undefined,sample,sampleName:sample?choice.name:undefined,
      sampleStart:undefined,sampleEnd:undefined,sampleLoop:undefined,sampleRootPitch:undefined
    }
    const label=choice.kind==='sample'?sampleTitle(choice.name):choice.name
    const replace=request.mode==='replace'
    const id=replace?request.channelId:crypto.randomUUID()
    if(!id)throw Error('Select a channel before replacing its sound.')
    haltPlayback()
    setChannels(old=>{
      if(replace)return old.map(c=>c.id===id?{...c,...replacement,name:label,nativeVst:undefined}:c)
      if(old.length>=32)return old
      let name=label
      for(let i=2;old.some(c=>c.name.toLowerCase()===name.toLowerCase());i++)name=`${label} ${i}`
      const inserted:DrumChannel={...replacement,id,name,volume:80,muted:false,steps:Array<boolean>(old[0]?.steps.length??16).fill(false)}
      const after=old.findIndex(c=>c.id===request.channelId)
      return after<0?[...old,inserted]:[...old.slice(0,after+1),inserted,...old.slice(after+1)]
    })
    setSelectedChannel(id);selectedRef.current=id;setAllChannels(false);setRackOpen(true);setPianoTarget(id);setRackPluginPicker(null)
    setPluginWindows(old=>old.filter(name=>name!=='BD Instruments'&&name!=='Piano Roll'))
    setActivePanel('Piano Roll')
    showToast(replace?label+' loaded. Steps, notes and Mixer route kept.':label+' added to Channel Rack.')
  }
  const duplicatePattern = () => createPattern(true)
  const clearPattern = () => setChannels(old => old.map(c => ({ ...c, steps: Array(stepCount).fill(false) })))
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if(!(e.target instanceof Element))return
      const target = e.target as HTMLElement
      if(target.closest('.studio-theme-dialog[open]'))return
      if(target.closest('dialog[open]'))return
      const editing=target.isContentEditable||!!target.closest('input:not([type=range]), textarea, select, [contenteditable=true]')&&!target.closest('.playlist-clip-inspector :is(select,input[type=checkbox])')
      if((e.metaKey||e.ctrlKey)&&!e.altKey&&!editing&&(e.key.toLowerCase()==='z'||e.key.toLowerCase()==='y')){
        e.preventDefault();e.stopImmediatePropagation()
        if(!e.repeat){if(e.shiftKey||e.key.toLowerCase()==='y')history.redo();else history.undo()}
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject() }
      if(e.code==='Space'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.isComposing){
        // Keep spaces in names and text fields. Elsewhere Space is transport only;
        // Enter remains the keyboard activation key for mixer/editing buttons.
        if(target.isContentEditable||target.closest('textarea,[contenteditable=true],input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=password],[type=tel])'))return
        e.preventDefault();e.stopImmediatePropagation()
        if(!e.repeat)togglePlay()
        return
      }
      if ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&target.closest('.rack-panel')&&!target.closest('input,textarea')) {e.preventDefault();setAllChannels(true)}
      if (e.key === 'Escape') {setFileMenu(null);setAllChannels(false);cancelGesture.current();finishSampleDrag()}
    }
    window.addEventListener('keydown', handler,true); return () => window.removeEventListener('keydown', handler,true)
  })

  const newProject=()=>{
    if(!window.confirm('Start a new empty project? Save your current work first.'))return
    projectGeneration.current++
    setPlaylistCursor(0);setSelectedPlaylistTrack(null);setPlaylistMaximized(false);setPlaylistClipboard(null);setVocalClipboard(null)
    cancelGesture.current();recording.cancel();clearClipSelection();haltPlayback(true)
    setProjectName('Untitled Project');setVoiceSettings(defaultVoice);engine.setInstrumentSample(undefined)
    setMix(blankMixerMix());setMixerOrder(blankMixerOrder());setNeutralMixerNames(true);setLanes([]);setPlaylistTrackNames(unnamedPlaylistTracks());setChannels(blankChannels());setAssets([]);setNotes([])
    setBpm(130);setMaster(78);setMasterPitch(0);engine.setMasterVolume(.78)
    setPatternName('Pattern 1');setPatternId('p1');setBank([]);setClips([]);setAudioClips([])
    setSong(false);setLoopEnabled(false);setLoopRange({startBar:0,endBar:1});markRange(false)
    setAllChannels(false);setSelectedChannel('kick');selectedRef.current='kick';setPianoTarget('keys');setInstrumentTarget('keys')
    setLibraryInsert(null);setRackOpen(true);setActivePanel('Workspace');setFileMenu(null)
    forgetVstProjectBinding(engine)
    showToast('Empty project ready.')
  }
  const openRequest=useRef(0)
  const openProject=async(file?:File,recovered?:unknown):Promise<boolean>=>{
    if(!file&&!recovered)return false
    const request=++openRequest.current,generation=projectGeneration.current
    try{
      const d=file?JSON.parse(await file.text()):recovered
      if(request!==openRequest.current||generation!==projectGeneration.current)return false
      if(d?.format!=='bd-studio-project'||!Array.isArray(d.channels)||!d.channels.length||
        !d.channels.every((c:DrumChannel)=>c&&typeof c.id==='string'&&typeof c.name==='string'&&Array.isArray(c.steps)&&c.steps.length>=2&&c.steps.length<=64))throw Error()
      const restoredSteps=d.channels[0].steps.length
      // Decode all saved audio before touching the current project. A damaged
      // sample or interrupted file read must not leave the editor half reset.
      const loadedChannels:DrumChannel[]=d.channels.map((c: any) => ({...c, sample: unpackAudio(c.sample)}))
      const loadedAssets:Asset[]=Array.isArray(d.assets)?d.assets.map((a:any)=>({name:a.name,type:a.type,file:unpackFile(a)})):[]
      const loadedInstrument=unpackAudio(d.instrumentSample)
      const loadedNotes:Note[]=Array.isArray(d.notes)?d.notes.filter((n: Note)=>isMidiPitch(n.pitch)&&Number.isFinite(n.step)&&n.step>=0&&n.step<restoredSteps&&Number.isFinite(n.length)&&n.length>0&&n.length<=restoredSteps-n.step+1e-8&&Number.isFinite(n.velocity)&&n.velocity>=1&&n.velocity<=100):[]
      const loadedBank:Pattern[]=Array.isArray(d.bank)?d.bank.filter((p:Pattern)=>typeof p.id==='string'&&Array.isArray(p.channels)&&Array.isArray(p.notes)).map((p:any)=>({...p,channels:p.channels.map((c:any)=>({...c,sample:unpackAudio(c.sample)}))})):[]
      const loadedPlaylistTracks=readPlaylistTrackNames(d.playlistTrackNames)
      const loadedClips:Clip[]=Array.isArray(d.clips)?d.clips.filter((c:Clip)=>c&&typeof c.pattern==='string'&&Number.isInteger(c.bar)&&c.bar>=0&&c.bar<16&&Number.isInteger(c.track)&&c.track>=0&&c.track<loadedPlaylistTracks.length&&(c.startBeat===undefined||Number.isFinite(c.startBeat)&&c.startBeat>=0&&c.startBeat<64)&&(c.lengthBeats===undefined||Number.isFinite(c.lengthBeats)&&c.lengthBeats>0)&&(c.trimBeats===undefined||Number.isFinite(c.trimBeats)&&c.trimBeats>=0)&&(c.stretchRate===undefined||Number.isFinite(c.stretchRate)&&c.stretchRate>=RATE_MIN-1e-8&&c.stretchRate<=RATE_MAX+1e-8)).map((c:Clip)=>({...c,id:crypto.randomUUID(),muted:c.muted===true})):[]
      const loadedAudio:AudioClip[]=Array.isArray(d.audioClips)?d.audioClips.map((c:any)=>{
       const dest=c.region==='playlist'?storedClipMixerDestination(c.mixerDestination):undefined
       const mixerDestination=playlistMixerDestination(dest)&&Number(dest.slice(9))>=loadedPlaylistTracks.length?undefined:dest
       const buffer=unpackAudio(c.buffer)
       let original:AudioBuffer|undefined
       try{original=unpackAudio(c.originalVocalBuffer)}catch{/* An invalid optional backup does not discard the current clip. */}
       const originalVocalBuffer=original&&buffer&&original.length===buffer.length&&original.sampleRate===buffer.sampleRate&&original.numberOfChannels===buffer.numberOfChannels?original:undefined
       return {...c,mixerDestination,buffer,originalVocalBuffer,vocalWave:originalVocalBuffer?normalizedVocalWaveMetadata(c.vocalWave,originalVocalBuffer.length):undefined}
      }).filter((c:AudioClip)=>c.buffer&&Number.isFinite(c.duration)&&c.duration>0&&c.offset>=0&&(c.playbackRate===undefined||Number.isFinite(c.playbackRate)&&c.playbackRate>=RATE_MIN-1e-8&&c.playbackRate<=RATE_MAX+1e-8)&&c.offset+c.duration*(c.playbackRate??1)<=c.buffer.duration+.001&&c.start>=0&&c.start<64&&Number.isInteger(c.track)&&c.track>=0&&c.track<(c.region==='playlist'?loadedPlaylistTracks.length:4)):[]
      if(request!==openRequest.current||generation!==projectGeneration.current)return false
      projectGeneration.current++;setPlaylistCursor(0);setSelectedPlaylistTrack(null);setPlaylistMaximized(false);setPlaylistClipboard(null);setVocalClipboard(null);cancelGesture.current();recording.cancel();clearClipSelection();haltPlayback(true)
      const restoredMaster=typeof d.master==='number'&&Number.isFinite(d.master)?Math.max(0,Math.min(100,d.master)):78
      setVoiceSettings({...defaultVoice,...d.voiceSettings});engine.setInstrumentSample(loadedInstrument)
      setLanes(Array.isArray(d.lanes)?d.lanes:[]);setPlaylistTrackNames(loadedPlaylistTracks);setMixerOrder(normalizeMixerOrder(d.mixerOrder));setNeutralMixerNames(d.neutralMixerNames===true);setMix(d.mix&&typeof d.mix==='object'?d.mix:{})
      setProjectName(String(d.name||'Untitled'));setBpm(Math.max(40,Math.min(300,Number(d.bpm)||130)))
      setMaster(restoredMaster);setMasterPitch(masterSemitones(d.masterPitch));engine.setMasterVolume(restoredMaster/100)
      setChannels(loadedChannels);setAssets(loadedAssets);setNotes(loadedNotes)
      setPatternName(String(d.patternName||'Pattern 1'));setPatternId(String(d.patternId||'p1'))
      setBank(loadedBank);setClips(loadedClips);setAudioClips(loadedAudio)
      if(!loadedChannels.some(c=>c.id===selectedRef.current)){
        selectedRef.current=loadedChannels[0].id;setSelectedChannel(loadedChannels[0].id)
      }
      setAllChannels(false);setSong(d.playbackMode==='song'||d.playbackMode!=='pattern'&&(loadedClips.length>0||loadedAudio.some(c=>c.region==='playlist')));setLoopEnabled(false);setLoopRange({startBar:0,endBar:1});markRange(false)
      setVstProjectBinding(engine,d.externalVst)
      showToast('Project opened.');return true
    }catch{showToast('Invalid project file.');return false}
  }

  useProjectFileLaunch(file=>openProject(file),()=>{
    if(recordingPhase.current!=='idle'){showToast('Finish recording before opening another project.');return false}
    const occupied=projectName!=='Untitled Project'||channels.some(c=>c.nativeVst||c.sample||c.steps.some(Boolean))||notes.length>0||clips.length>0||audioClips.length>0||bank.length>0||assets.length>0||lanes.length>0
    return !occupied||window.confirm('Open this BD STUDIO project? Save the project already open first if you need to keep those edits.')
  },showToast)

  const projectEdit={lanes,playlistTrackNames,mixerOrder,neutralMixerNames,mix,master,masterPitch,voiceSettings,notes,bpm,channels,assets,patternName,patternId,bank,clips,audioClips}
  const history=useProjectHistory(projectEdit,projectGeneration.current,edit=>{
    stop();setLanes(edit.lanes);setPlaylistTrackNames(edit.playlistTrackNames);setMixerOrder(edit.mixerOrder);setNeutralMixerNames(edit.neutralMixerNames);setMix(edit.mix);setMaster(edit.master);setMasterPitch(edit.masterPitch);engine.setMasterVolume(edit.master/100);setVoiceSettings(edit.voiceSettings);setNotes(edit.notes);setBpm(edit.bpm);setChannels(edit.channels);setAssets(edit.assets);setPatternName(edit.patternName);setPatternId(edit.patternId);setBank(edit.bank);setClips(edit.clips);setAudioClips(edit.audioClips)
    setClipSelection([]);setAudioSelection(old=>activePanel==='Vocal Studio'?old.filter(id=>edit.audioClips.some(c=>c.id===id&&c.region==='playlist')):[]);if(!edit.channels.some(c=>c.id===selectedRef.current)){const id=edit.channels[0]?.id??'kick';selectedRef.current=id;setSelectedChannel(id)}
  })
  const addAutomation=(address:AutomationAddress,value:number)=>{
    const at=bar>=0?Math.max(0,Math.min(255,bar*16+Math.max(0,currentStep))):0
    setLanes(old=>{
      const previous=old.find(l=>l.target===address.target&&l.parameter===address.parameter)
      if(previous)return old
      return [...old,{...address,points:[{step:at,value}]}]
    })
    setActivePanel('Playlist');showToast('Automation in Playlist: '+(address.label??address.parameter));requestAnimationFrame(()=>document.querySelector('.playlist-automation')?.scrollIntoView({block:'nearest'}))
  }
  const renderPlaylistZoom=()=> <div className="playlist-zoom-controls" role="group" aria-label="Playlist zoom axes">
    <label title="Horizontal zoom · timeline width">Zoom X
      <button type="button" aria-label="Decrease Playlist horizontal zoom" onClick={()=>setArrZoom(z=>Math.max(20,z-10))}>−</button>
      <input aria-label="Playlist zoom" type="range" min="20" max="160" value={arrZoom} aria-valuetext={Math.round(arrZoom/40*100)+'%'} onChange={e=>setArrZoom(+e.target.value)}/>
      <button type="button" aria-label="Increase Playlist horizontal zoom" onClick={()=>setArrZoom(z=>Math.min(160,z+10))}>＋</button> <output className="playlist-zoom-value">{Math.round(arrZoom/40*100)}%</output>
    </label>
    <label title="Vertical zoom · track height">Zoom Y
      <button type="button" aria-label="Decrease Playlist vertical zoom" onClick={()=>setArrZoomY(z=>Math.max(18,z-5))}>−</button>
      <input aria-label="Playlist vertical zoom" type="range" min="18" max="70" value={arrZoomY} aria-valuetext={Math.round(arrZoomY/23*100)+'%'} onChange={e=>setArrZoomY(+e.target.value)}/>
      <button type="button" aria-label="Increase Playlist vertical zoom" onClick={()=>setArrZoomY(z=>Math.min(70,z+5))}>＋</button> <output className="playlist-zoom-value">{Math.round(arrZoomY/23*100)}%</output>
    </label>
    <button type="button" title="Set both Playlist zoom axes to 200%" onClick={()=>{setArrZoom(80);setArrZoomY(46)}}>200%</button>
    <button type="button" title="Reset both Playlist zoom axes" onClick={()=>{setArrZoom(40);setArrZoomY(23)}}>Reset</button>
  </div>
  const renderPlaylistTracks=()=>trackLabels.map((name,i)=>{
    const pts=stackClips(clips.filter(c=>c.track===i),patternStart,c=>patternStart(c)+patternLength(c,sourceBeats(c)));
    const patternRows=Math.max(1,...pts.map(p=>p.layer+1));
    const audioItems=playlistLanes(playlistAudio.filter(c=>c.track===i),bpm/60);
    const visibleRecording=i===4&&recording.takeStart!==null;
    const audioLayers=Math.max(0,...audioItems.map(item=>item.layer+1));
    const totalRows=patternRows+audioLayers+(visibleRecording?1:0);
    const dropPrefix=`playlist-${i}-`,dropPosition=dropTarget.startsWith(dropPrefix)&&Number(dropTarget.slice(dropPrefix.length))>=0?Number(dropTarget.slice(dropPrefix.length)):null;
    const left=(beat:number)=>`${beat/playlistBeats*100}%`;
    const width=(start:number,end:number)=>left(Math.min(playlistBeats,end)-start);
    return <div key={i} data-playlist-row={i} className={`track${totalRows>1?' has-playlist-audio':''}`} style={{width:playlistWidth,minWidth:0,height:2+totalRows*arrZoomY,minHeight:2+totalRows*arrZoomY}}>
      <PlaylistTrackName key={projectGeneration.current} name={playlistTrackNames[i]} index={i} selected={selectedPlaylistTrack===i} onSelect={()=>setSelectedPlaylistTrack(i)} onRename={value=>setPlaylistTrackName(i,value)}/>
      <div className={`track-grid playlist-${playlistTool}`} data-playlist-track={i} onPointerDown={startPlaylistMarquee} data-track-color={i%8} style={{["--playlist-ticks" as string]:playlistTicks,gridTemplateColumns:`repeat(${playlistBars},minmax(0,1fr))`}}
        onDragOver={e=>allowPlaylistDrop(e,`playlist-${i}-${audioDropPosition(e.currentTarget,e.clientX)}`)} onDragLeave={e=>leavePlaylistDrop(e,i)}
        onDrop={e=>void dropPlaylistSample(e,i,audioDropPosition(e.currentTarget,e.clientX))}>
        {Array.from({length:16},(_,j)=><button type="button" key={j} className={`arr-cell ${loopEnabled&&j>=loopRange.startBar&&j<loopRange.endBar?'looping':''}`}
          aria-label={`${name}, bar ${j+1}`} data-track={i} data-bar={j} onClick={e=>{if(e.ctrlKey||playlistTool==='select'&&e.detail>0)return;setPlaylistCursor(j*4);if(playlistTool==='move')addPatternClip(i,j);else if(playlistTool==='select')clearClipSelection()}}/>)}
        {playlistBars>16&&<div aria-hidden="true" className="playlist-tail-cell" style={{backgroundSize:`${100/(playlistBars-16)}% 100%`}}/>}
        {pts.map(({clip,start,last,layer})=>{
          const p=patterns.find(p=>p.id===clip.pattern);if(!p)return null;
          const key=clipKey(clip),selected=clipSelection.includes(key);
          return <button type="button" key={key} className={`playlist-pattern-clip${selected?' selected':''}${clip.muted?' clip-muted':''}`} title={`${p.name} · ${(last-start).toFixed(2)} beats${clip.muted?' · Muted':''}`}
            aria-label={`${name}, bar ${Math.floor(start/4)+1}, clip${clip.muted?', muted':''}`} aria-pressed={selected} data-pattern-select={key} data-clip-start={start} data-clip-rate={patternRate(clip)}
            style={{'--audio-left':left(start),'--audio-width':width(start,last),'--audio-top':`${1+layer*arrZoomY}px`} as CSSProperties}
            onContextMenu={e=>e.preventDefault()} onDoubleClick={e=>{if(playlistTool!=='move'||e.ctrlKey)return;stop();switchPattern(p.id);const targets=new Set(p.notes.map(n=>n.channelId));if(targets.size===1)setPianoTarget(p.notes[0].channelId??'keys');setActivePanel('Piano Roll')}} onPointerDown={e=>editPatternClip(clip,e)} onClick={e=>{if(e.detail!==0)return;if(playlistTool==='erase'){erasePlaylistClip('pattern',key);return}setAudioSelection([]);setClipSelection([key])}}>
            <ClipPreview pattern={p} clip={clip} length={last-start}/>
          </button>
        })}
        {audioItems.map(({clip,layer,last})=>{
        const clipStyle={'--audio-left':left(clip.start),'--audio-width':width(clip.start,last),'--audio-top':`${1+(patternRows+layer)*arrZoomY}px`} as CSSProperties;
        return <Fragment key={clip.id}><button type="button"  className={`playlist-audio-clip${audioSelection.includes(clip.id)?' selected':''}${clip.muted?' clip-muted':''}`} key={clip.id}
          title={`${clip.name} ·  ${clip.duration.toFixed(2)} s${clip.syncTempoBpm?` · ${clip.sourceBpm} → ${clip.syncTempoBpm} BPM`:clip.sourceBpm?` · Source ${clip.sourceBpm} BPM`:''}${clip.preservePitch&&Math.abs((clip.playbackRate??1)-1)>.00001?' · Keep pitch':''}${clip.muted?' · Muted':''} · Double-click for settings`} aria-label={`${clip.name}, ${name}, bar ${Math.floor(clip.start/4)+1}, audio clip${clip.muted?', muted':''}`} aria-pressed={audioSelection.includes(clip.id)}
          data-audio-select={clip.id} data-clip-start={clip.start} data-clip-rate={clip.playbackRate??1} data-stretch-mode={clip.preservePitch?'pitch':'speed'} data-sync-bpm={clip.syncTempoBpm??undefined}
          style={clipStyle}
          onContextMenu={e=>e.preventDefault()} onDoubleClick={e=>{if(playlistTool==='slice'||playlistTool==='erase'||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey)return;e.stopPropagation();openClipInspector(clip)}} onPointerDown={e=>editAudioClip(clip,e)} onClick={e=>{if(e.detail!==0)return;if(playlistTool==='erase'){erasePlaylistClip('audio',clip.id);return}setClipSelection([]);setAudioSelection([clip.id])}}>
          <span>{clip.muted?'MUTE · ':''}{clip.name}</span><PlaylistWave clip={clip}/>
        </button><ClipGainLine onOpen={()=>openClipInspector(clip)} name={clip.name} gain={clip.gain} style={clipStyle} onSecondaryPointerDown={e=>editAudioClip(clip,e)} onPreview={gain=>engine.previewClipGain(clip.id,gain)} onChange={gain=>setAudioClips(previous=>previous.map(c=>c.id===clip.id&&c.gain!==gain?{...c,gain}:c))}/></Fragment>})}
        {visibleRecording&&<span className="playlist-rec-shadow" style={{'--record-from':left(recording.takeStart!),'--record-span':left(Math.min(playlistBeats-recording.takeStart!,recording.pulse*bpm/60)),'--record-top':`${1+(patternRows+audioLayers)*arrZoomY}px`} as CSSProperties}>● REC</span>}
        <i aria-hidden="true" className="playlist-playhead"/>
        {dropPosition!==null&&<i aria-hidden="true" className="playlist-drop-guide" style={{left:left(dropPosition)}}/>}
      </div>
    </div>;
  })
  const renderPlaylistRuler=()=> <div className="timeline-ruler playlist-position-ruler" style={{width:playlistWidth,minWidth:0}}>
    {renderPlaylistTrackColumn()}
    <div className="playlist-ruler-grid" style={{gridTemplateColumns:`repeat(${playlistBars},minmax(0,1fr))`}}>
      {Array.from({length:playlistBars},(_,i)=>{
        const marked=rangeMarked&&i>=loopRange.startBar&&i<loopRange.endBar
        return <button type="button" key={i} className={`playlist-bar ${marked?'marked':''} ${marked&&loopEnabled?'looping':''}`}
          aria-label={`Seek to bar ${i+1}`} title={`Bar ${i+1} · Click to seek · Shift-click to mark a loop range`}
          onPointerDown={e=>selectRulerBar(e,e.shiftKey)} onClick={e=>{if(e.detail!==0)return;if(e.shiftKey&&i<16)chooseLoopRange(toRange(loopRange.startBar,i));else if(!e.shiftKey)seekPlaylist(i*4)}}>{i+1}</button>
      })}
      <button type="button" className="playlist-playhead-handle" role="slider" aria-label="Playlist playhead"
        aria-valuemin={0} aria-valuemax={playlistBeats} aria-valuenow={songCursor.current} title="Drag playhead · Arrow keys to nudge"
        onPointerDown={e=>selectRulerBar(e)}
        onKeyDown={e=>{
          const beat=(song?engine.getSequencerBeat():null)??songCursor.current
          const amount=e.shiftKey?4:.25
          const target=e.key==='Home'?0:e.key==='End'?playlistBeats:e.key==='ArrowLeft'?beat-amount:e.key==='ArrowRight'?beat+amount:null
          if(target!==null){e.preventDefault();e.stopPropagation();seekPlaylist(target)}
        }}/>
    </div>
  </div>
  const menuItems: Record<StudioMenu,[string,()=>void][]> = {
   FILE:[['New project',newProject],['Project Vault…',()=>setProjectVaultOpen(true)],['Open project…',()=>openRef.current?.click()],['Save',()=>void saveProject()],['Save as…',()=>void saveProject(true)],[autoEnabled?'Disable autosave':'Enable autosave',()=>setAutoEnabled(v=>!v)],['Recover autosave',()=>void recover().then(async d=>{if(d)await openProject(undefined,d);else showToast('No autosave found')}).catch(()=>showToast('Recovery failed'))],['Import MIDI…',()=>midiRef.current?.click()],['Export pattern MIDI…',exportMidi],['BD Export Pro…',()=>setExportOpen(true)]],
   EDIT:[['Undo',history.undo],['Redo',history.redo],['Select arrangement clips',()=>{setActivePanel('Playlist');selectClips()}],['Delete selected clips',deleteClips],['Clear step pattern',()=>{if(confirm('Clear all drum steps in this pattern?'))clearPattern()}]],
   ADD:[['Instrument picker…',()=>openRackPluginPicker()],['Add channel',()=>{setRackOpen(true);addChannel()}],['Import audio…',()=>fileRef.current?.click()],['Open instruments',()=>setActivePanel('Instruments')],['Open plugin inserts',()=>{setMixerOpen(true);setFloating(true)}]],
   PATTERNS:[['New pattern',()=>createPattern(false)],['Duplicate pattern',duplicatePattern],['Save project with patterns',()=>void saveProject()]],
   VIEW:[['Workspace',()=>setActivePanel('Workspace')],['Piano Roll',()=>setActivePanel('Piano Roll')],['Playlist',()=>setActivePanel('Playlist')],['Vocal Studio',()=>setActivePanel('Vocal Studio')],['Toggle sample browser',()=>setBrowserOpen(v=>!v)],['Toggle floating mixer',()=>{setMixerOpen(true);setFloating(v=>!v)}]],
   OPTIONS:[['Workspace theme…',()=>setStudioThemesOpen(true)],['Audio settings',()=>setAudioOpen(true)],['MIDI hardware',()=>setMidiOpen(true)]],
   TOOLS:[['Automation',()=>setAutomationOpen(true)],['MIDI Routing…',()=>setRouteMapOpen(true)],['External instruments…',()=>{openExternalLibrary()}],['Export MIDI',exportMidi],['Render WAV / stems',()=>setExportOpen(true)]],
   HELP:[['Replay intro with sound',()=>{if(playing||audioPreparing||recordingPhase.current!=='idle')showToast('Stop playback or recording before replaying the intro.');else replayStartupIntro()}],['Keyboard shortcuts',()=>showToast('Space: Play / Pause · Cmd/Ctrl + Z: Undo · Shift + Cmd/Ctrl + Z: Redo')],['About BD STUDIO',()=>showToast('BD STUDIO R14 · Signature Series · Web Audio')]],
  }
  const rackPianoNotes=useMemo(()=>{
    const buckets=new Map<string|undefined,RackPreviewNote[]>()
    const byId=new Map(channels.map(channel=>[channel.id,channel]))
    const routes=new Map<string,DrumChannel[]>()
    const append=(key:string|undefined,entry:RackPreviewNote)=>{const bucket=buckets.get(key);if(bucket)bucket.push(entry);else buckets.set(key,[entry])}
    for(const note of notes){
      if(!note.channelId){append(undefined,{note});continue}
      const source=byId.get(note.channelId);if(!source)continue
      append(source.id,{note,silent:source.muted})
      let targets=routes.get(source.id);if(!targets){targets=midiReceivers(channels,source.id);routes.set(source.id,targets)}
      for(const sink of targets)append(sink.id,{note,source:{id:source.id,name:source.name},silent:source.muted||sink.muted})
    }
    return buckets
  },[notes,channels])
  const rackPreviewClips=useMemo(()=>clips.filter(c=>c.pattern===patternId&&!c.muted)
    .map(c=>patternClipTiming(c,{channels,notes})),[clips,patternId,channels,notes])
  const rackPreviewPlayheads=currentStep<0?[]:!song?[currentStep]:rackPreviewClips
    .flatMap(timing=>{
      const beat=bar*4+currentStep/4
      return beat>=timing.start-1e-8&&beat<timing.end-1e-8?[4*(timing.trim+(beat-timing.start)*timing.rate)]:[]
    })
  const openRackPiano=(id:string)=>{if(id!=='keys')selectRackChannel(id);setPianoTarget(id);setActivePanel('Piano Roll')}
  const renderRackNotePreview=(channel:DrumChannel)=>{
    const entries=rackPianoNotes.get(channel.id);if(!entries?.length)return null
    const sources=new Map(entries.flatMap(({source})=>source?[[source.id,source.name] as const]:[]))
    const source=entries.every(x=>x.source)&&sources.size===1?[...sources][0]:undefined
    return <RackNotePreview label={channel.name} steps={stepCount} notes={entries} heads={rackPreviewPlayheads}
      onOpen={()=>openRackPiano(source?.[0]??channel.id)}
      openLabel={source?'Open '+source[1]+' Piano Roll · routed to '+channel.name:undefined}/>
  }
  const renderGlobalRackNotes=()=>{
    const global=rackPianoNotes.get(undefined);if(!global?.length)return null
    return <div className="channel-row rack-global-note-row" aria-label="BD Keys · Global Piano Roll">
      <button type="button" className="rack-note-target" aria-label="Open global BD Keys Piano Roll" onClick={()=>openRackPiano('keys')}><Keyboard size={11}/> BD Keys</button>
      <RackNotePreview label="BD Keys" steps={stepCount} notes={global} heads={rackPreviewPlayheads} onOpen={()=>openRackPiano('keys')}/>
      <small title="Global instrument notes. Not an additional Channel Rack instrument.">GLOBAL</small>
    </div>
  }
  const elapsedSteps=currentStep<0?pausedBeat*4:(song?bar*16:0)+currentStep;
  const centiseconds=Math.floor(elapsedSteps*1500/bpm);
  const position=`${Math.floor(centiseconds/6000)}:${String(Math.floor(centiseconds/100)%60).padStart(2,'0')}.${String(centiseconds%100).padStart(2,'0')}`;
  const vocalStrips=[{id:"vocals",name:"Vocals"},...["Lead vocal","Doubles","Ad-libs","Audio / FX"].map((name,i)=>({id:"vocal-"+i,name}))]
  const mixerChannels=[...channels,...vocalStrips,...usedPlaylistStrips]
  const autoMixerNames=useMemo(()=>{
   const names:Record<string,string>=Object.create(null)
  const activePatterns=new Set([patternId,...clips.map(c=>c.pattern)])
  for(const p of patterns)if(activePatterns.has(p.id)){
   const activeNoteChannels=new Set(p.notes.filter(n=>!n.muted&&n.glide!=='slide'&&n.velocity>0&&n.volume!==0).map(n=>n.channelId??'keys'))
   if(activeNoteChannels.has('keys'))names.keys='BD Keys'
   for(const c of p.channels){
    if(c.nativeVst||c.sample||c.instrumentPresetId||c.factorySoundName||c.steps.some(Boolean)||activeNoteChannels.has(c.id))names[c.id]=c.name
   }
  }
  const knownMixerBuses=new Set([...mixerChannels.map(c=>c.id),...customMixerIds(mix),'master','keys'])
  for(const c of audioClips){
   const forced=c.region==='playlist'?storedClipMixerDestination(c.mixerDestination):undefined
   const target=forced&&knownMixerBuses.has(forced)?forced:defaultClipMixerDestination(c)
   const source=c.region==='playlist'?playlistTrackNames[c.track]?.trim()||c.name:c.name
   if(source&&!names[target])names[target]=source
   if(target.startsWith('vocal-')&&!names.vocals)names.vocals='Vocals'
  }
   return names
  },[channels,notes,bank,clips,audioClips,playlistTrackNames,mix,patternId])
  const mixerProps={channels:mixerChannels,order:mixerOrder,onOrder:setMixerOrder,neutralNames:neutralMixerNames,autoNames:autoMixerNames,onMoveSlot:moveMixerSlot}
  const pluginTargets=displayedMixerStrips([...mixerChannels,{id:'keys',name:'BD Keys'}],mix,mixerOrder,neutralMixerNames,autoMixerNames)
  const customPluginTargets=pluginTargets.filter(c=>customMixerIds(mix).includes(c.id))
  const insertLibraryPlugin=(kind:FXKind,target:string,preset?:FXSlot)=>{
    const settings=mix[target]??defaultStrip()
    const slots=Array.from({length:10},(_,i)=>settings.slots?.[i]??null)
    const free=slots.findIndex(slot=>!slot)
    if(free<0){showToast('All 10 insert slots are occupied.');return false}
    slots[free]=preset?structuredClone(preset):{kind,enabled:true,amount:50}
    setMix(old=>({...old,[target]:{...(old[target]??defaultStrip()),slots}}))
    setLibraryInsert({id:target,index:free});setMixerOpen(true);setFloating(true)
    showToast(`Plugin added to ${pluginTargets.find(c=>c.id===target)?.name??'Mixer'} · slot ${free+1}.`)
    return true
  }
  const rackLength=useRef(channels.length)
  rackLength.current=channels.length
  const loadVstSampleWav=async(instrument:VstSampleInstrument,file:File)=>{
    const generation=projectGeneration.current,pattern=currentPattern.current
    if(recordingPhase.current!=='idle')throw Error('Stop recording before adding the sample.')
    if(rackLength.current>=32)throw Error('Channel Rack is full (32 channels).')
    let buffer:AudioBuffer
    try{buffer=await engine.loadSample(file)}catch{throw Error('Could not decode this WAV. Try exporting it as PCM WAV.')}
    if(!buffer.length)throw Error('The WAV has no sample frames.')
    if(generation!==projectGeneration.current||pattern!==currentPattern.current||recordingPhase.current!=='idle')throw Error('Project or pattern changed before the WAV was loaded.')
    if(rackLength.current>=32)throw Error('Channel Rack is full (32 channels).')
    const id=crypto.randomUUID(),title=sampleTitle(file.name)
    const compact=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]/g,'')
    const base=compact(title).startsWith(compact(instrument))?title:`${instrument} · ${title}`
    stop()
    setChannels(old=>{
      if(old.length>=32)return old
      let name=base
      for(let n=2;old.some(c=>c.name.toLowerCase()===name.toLowerCase());n++)name=base+' '+n
      return [...old,{id,name,sample:buffer,sampleName:file.name,sampleRootPitch:60,volume:80,muted:false,steps:Array<boolean>(old[0]?.steps.length??16).fill(false)}]
    })
    selectRackChannel(id);setRackOpen(true);setPianoTarget(id);setActivePanel('Piano Roll')
    showToast(`${instrument} WAV added as a playable sample. Piano Roll is ready.`)
  }
  const loadLibraryPreset=(preset:UserPreset,target:string)=>{
    const channel=pluginTargets.find(c=>c.id===target)
    switch(preset.type){
      case 'plugin':insertLibraryPlugin(preset.slot.kind,target,preset.slot);break
      case 'mix':{const result=applySavedMix(preset.strips,pluginTargets,mix,setMix);if(result)showToast(result);break}
      case 'strip':
        if(window.confirm(`Replace processing and inserts on ${channel?.name??'this Mixer channel'}? Routing stays unchanged.`)){
          setMix(old=>({...old,[target]:insertProcessingPreset(preset.settings,old[target])}));showToast('Channel preset applied.')
        }
        break
      case 'eq':setMix(old=>({...old,[target]:{...(old[target]??defaultStrip()),eq:structuredClone(preset.bands)}}));showToast('EQ preset applied.');break
      case 'voice':setInstrumentTarget('keys');setVoiceSettings(structuredClone(preset.settings));setActivePanel('Instruments');showToast('Instrument preset applied to the global instrument.');break
    }
  }
  return <AutomationControls.Provider value={addAutomation}><main className={`app-shell signature-workspace${playlistMaximized?' playlist-maximized-mode':''}`} data-studio-theme={studioTheme} style={{'--playlist-row-size':arrZoomY+'px'} as CSSProperties}>
 {studioThemesOpen&&<StudioThemes theme={studioTheme} onChange={setStudioTheme} onDismiss={()=>setStudioThemesOpen(false)}/>}
 {rackPluginPicker&&<RackPluginPicker mode={rackPluginPicker.mode} target={channels.find(c=>c.id===rackPluginPicker.channelId)?.name}
 onCancel={()=>setRackPluginPicker(null)} onChoose={useRackPlugin} onPreview={auditionRackPlugin}
 onExternal={()=>{setRackPluginPicker(null);openExternalLibrary()}}
 onMidi={()=>{setRackPluginPicker(null);setMidiOpen(true)}}/>}
 {routeMapOpen&&<Suspense fallback={null}><MidiRouteMap channels={channels} patternName={patternName} onClose={()=>setRouteMapOpen(false)} onRoute={(destination,source)=>{
  if(source&&!canRouteMidi(channels,source,destination)){showToast('MIDI routing would create a feedback loop.');return}
  setChannels(old=>old.some(c=>c.id===destination&&c.midiReceiveFrom!==source)?old.map(c=>c.id===destination?{...c,midiReceiveFrom:source}:c):old)
 }}/></Suspense>}
 {rackPopup&&rackChannel&&<RackChannelPopup key={`${rackPopup.id}:${rackPopup.mode}`} popup={rackPopup} channel={rackChannel}
    disabled={[...(rackCopy?[]:['paste'] as const),...(rackChannel.nativeVst?['clone'] as const:[]),...(channels.length>=32?['clone','insert'] as const:[]),...(channels.length<=2?['delete'] as const:[]),
      ...(!notes.some(n=>n.channelId===rackChannel.id&&!n.muted&&n.velocity>0)||recordingPhase.current!=='idle'?['send'] as const:[])]}
    channels={channels} onRoutes={edits=>{
      if([...edits].some(([destination,source])=>source&&!canRouteMidi(channels,source,destination))){showToast('MIDI routing would create a feedback loop.');return}
      setChannels(old=>old.some(c=>edits.has(c.id)&&edits.get(c.id)!==c.midiReceiveFrom)?old.map(c=>edits.has(c.id)&&edits.get(c.id)!==c.midiReceiveFrom?{...c,midiReceiveFrom:edits.get(c.id)}:c):old)
      closeRackOptions()
    }}
    close={closeRackOptions} action={rackCommand} onSave={patch=>{updateChannel(rackChannel.id,{...patch,...(!rackChannel.sample&&!rackChannel.instrumentPresetId?{factorySoundName:rackChannel.factorySoundName??factoryVoiceName(rackChannel.name)}:{})});closeRackOptions()}}
    onVelocity={(step,velocity)=>updateChannel(rackChannel.id,{stepVelocity:rackChannel.steps.map((_,i)=>i===step?velocity:rackVelocity(rackChannel.stepVelocity?.[i]))})}
    onFill={(every,offset)=>fillRackSteps(rackChannel,every,offset)}/>}
 {instrumentPatternOpen&&pianoChannel&&<InstrumentPatternSend instrument={pianoChannel.name} tracks={trackLabels}
 suggestedTrack={Math.max(0,trackLabels.findIndex((_,i)=>!clips.some(c=>c.track===i)&&!playlistAudio.some(c=>c.track===i)))}
 bars={pianoSendBars} onClose={()=>setInstrumentPatternOpen(false)} onSend={sendInstrumentPattern}/>}
 {externalInstrumentsOpen&&<ExternalInstruments engine={engine} initialCandidate={externalLibraryCandidate} rackMode={!!rackVstDialog||!!externalLibraryCandidate} onRackLive={addNativeRack} initialPlugin={rackVstDialog===rackVstSelection?.channelId&&rackVstSelection?.generation===projectGeneration.current?rackVstSelection.plugin:undefined} canAddSample={channels.length<32} onSample={(pluginName,buffer)=>{
  if(externalInstrumentGeneration.current!==projectGeneration.current||recordingPhase.current!=='idle')throw Error('Project changed or is recording. The instrument sample was not added.')
  if(channels.length>=32)throw Error('Channel Rack is full (32 channels).')
  const id=crypto.randomUUID(),base=pluginName+' · Sample'
  stop()
  setChannels(old=>{
   if(old.length>=32)return old
   let name=base
   for(let n=2;old.some(c=>c.name===name);n++)name=base+' '+n
   return [...old,{id,name,sample:buffer,sampleName:base,sampleRootPitch:60,volume:80,muted:false,steps:Array<boolean>(old[0]?.steps.length??16).fill(false)}]
  })
  setExternalInstrumentsOpen(false);selectRackChannel(id);setRackOpen(true);setPianoTarget(id);setActivePanel('Piano Roll')
  showToast(pluginName+' sampled to Rack. Play or write notes in its Piano Roll.')
 }} onClose={()=>setExternalInstrumentsOpen(false)} onMidi={exportMidi} notes={pianoNotes} bpm={bpm} tracks={trackLabels} onImport={()=>{
  setActivePanel('Playlist')
  requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.playlist-import button')?.focus())
 }} onRendered={(pluginName,buffer,track,startBar)=>{
  setExternalInstrumentsOpen(false)
  if(externalInstrumentGeneration.current!==projectGeneration.current||recordingPhase.current!=='idle'){showToast('Project changed or is recording. The instrument render was not added.');return}
  stop()
  const id=crypto.randomUUID(),start=startBar*4
  const duration=Math.min(buffer.duration,(PLAYLIST_LENGTH-start)*60/bpm)
  setAudioClips(old=>[...old,{id,name:patternName+' · '+pluginName,buffer,track,start,offset:0,duration,gain:1,region:'playlist'}])
  setActivePanel('Playlist');setSong(true);setClipSelection([]);setAudioSelection([id])
  showToast('Instrument render added to Playlist. Piano Roll notes were kept.')
 }}/>}
 {projectVaultOpen&&<ProjectVault onClose={()=>setProjectVaultOpen(false)} getSnapshot={()=>{
   if(recordingPhase.current!=='idle')return Promise.reject(new Error('Finish recording before saving a project snapshot.'))
   return snapshot()
 }} onRestore={data=>{
   if(recordingPhase.current!=='idle')return Promise.reject(new Error('Finish recording before restoring a project.'))
   return openProject(undefined,data)
 }}/>}
 {audioOpen && <AudioSettings engine={engine} settings={devices} onChange={setDevices} onClose={()=>setAudioOpen(false)}/>}
    <header className="topbar"><div className="brand"><div className="brand-mark" aria-hidden="true">BD</div><div><b>STUDIO</b><small>PROFESSIONAL EDITION</small></div></div><nav className="menu" aria-label="Studio menus">{studioMenus.map(item=><button key={item} aria-expanded={fileMenu===item} aria-controls="studio-menu" onClick={()=>setFileMenu(v=>v===item?null:item)}>{item}</button>)}</nav>{fileMenu&&<div className="file-dropdown" id="studio-menu" style={{left:`min(${190+studioMenus.indexOf(fileMenu)*51}px, calc(100vw - 245px))`}}>{menuItems[fileMenu].map(([label,action])=><button key={label} disabled={label==='Undo'?!history.canUndo:label==='Redo'?!history.canRedo:false} onClick={()=>{setFileMenu(null);action()}}>{label}</button>)}</div>}<input ref={midiRef} type="file" hidden accept=".mid,.midi" onChange={e=>{void importMidi(e.target.files?.[0]);e.target.value=""}}/><input ref={openRef} type="file" hidden accept={PROJECT_FILE_ACCEPT} onChange={e=>{void openProject(e.target.files?.[0]);e.target.value=""}}/><div className="top-actions"><span className="signature-name"><Disc3 size={13}/> BD BEATS</span><span className="trial-tag">R14 / SIGNATURE SERIES</span></div></header>
    <section className="transport"><div className="transport-workspace-actions" aria-label="Workspace shortcuts"><button aria-label="Show workspace" title="Show workspace" aria-pressed={activePanel==='Workspace'} onClick={()=>setActivePanel('Workspace')}><LayoutGrid size={15}/></button><button aria-label="Show piano roll" title="Show piano roll" aria-pressed={activePanel==='Piano Roll'} onClick={()=>setActivePanel('Piano Roll')}><Keyboard size={15}/></button><button aria-label="Show playlist" title="Show playlist" aria-pressed={activePanel==='Playlist'} onClick={()=>setActivePanel('Playlist')}><ListMusic size={15}/></button><button aria-label="Toggle sample panel" title="Toggle sample panel" aria-pressed={browserOpen} onClick={()=>setBrowserOpen(v=>!v)}><Folder size={15}/></button></div><div className="transport-group"><button className="transport-btn" onClick={togglePlay} title="Play / Pause" aria-pressed={playing}>{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button type="button" className="transport-btn stop-btn" onClick={stopTransport} aria-label="Stop" title="Stop"><Square size={14} fill="currentColor"/></button></div><div className="tempo-control"><label>BPM</label><input aria-label="Tempo BPM" disabled={recording.phase==='recording'||recording.phase==='permission'} type="number" min="40" max="300" value={bpm} onChange={e => { const n = Math.max(40, Math.min(300, Number(e.target.value) || 40)); changeProjectBpm(n) }}/></div><button className="small-toggle" title="Toggle Channel Rack" aria-pressed={rackOpen} onClick={()=>setRackOpen(v=>!v)}><Activity size={16}/></button><div className="time-display signature-clock" aria-label="Transport position"><span>{position}</span><small>{audioPreparing?'PREPARING AUDIO':currentStep<0?(pausedBeat?'PAUSED':'STOPPED'):`BAR ${song?bar+1:Math.floor(currentStep/16)+1} · BEAT ${Math.floor(currentStep/4)%4+1}`}</small></div><ComputerPiano engine={engine} targetChannelId={pianoId}/><TransportScope engine={engine}/><TempoDrop canDrop={canDropTempo} readDrop={readTempoDrop} readFile={readTempoFile} onApply={changeProjectBpm} canApply={recording.phase==='idle'}/><TransportClipMonitor engine={engine}/><div className="transport-spacer"/><div className="mode-switch"><button className={song?"active":""} onClick={()=>changeTransportMode(true)}>SONG</button><button className={!song?"active":""} onClick={()=>changeTransportMode(false)}>PAT</button></div><div className="master-control"><Volume2 size={15}/><input aria-label="Master volume" title="Double-click to reset to 78%" type="range" min="0" max="100" value={master} onDoubleClick={()=>{setMaster(78);engine.setMasterVolume(.78)}} onChange={e => { const v = Number(e.target.value); setMaster(v); engine.setMasterVolume(v / 100) }}/><b>{master}%</b></div></section>
    <div className="workspace">
      {browserOpen && <aside className="browser" style={{width:browserWidth,minWidth:browserWidth}}><div className="browser-head"><span>BROWSER</span><button className="icon-btn" aria-label="Close browser" onClick={() => setBrowserOpen(false)}>×</button></div><div className="searchbox"><Search size={14}/><input placeholder="Search sounds and files" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="browser-section"><span className="section-label">PROJECT</span><div className="browser-item browser-project"><Disc3 size={15}/> {projectName}</div></div><div className="browser-section"><span className="section-label">BD SOUND PACKS</span><small className="sample-drag-hint">Drag samples into Rack or Playlist</small>{soundGroups.filter(g=>g.name.toLowerCase().includes(search.toLowerCase())||factoryChannels.some(c=>g.ids.includes(c.id)&&c.name.toLowerCase().includes(search.toLowerCase()))).map(g=><div key={g.name}><button className="browser-item" aria-expanded={soundGroup===g.name} onClick={()=>setSoundGroup(x=>x===g.name?'':g.name)}><Folder size={14}/>{g.name}</button>{soundGroup===g.name&&<div className="preset-list">{factoryChannels.filter(c=>g.ids.includes(c.id)).map(c=><button key={c.id} className="browser-item library-draggable" draggable onDragStart={e=>beginSampleDrag(e,{name:c.name})} onDragEnd={finishSampleDrag} onClick={()=>previewSample('factory:'+c.id,{name:c.name})} aria-label={(previewId==='factory:'+c.id?'Stop ':'Preview ')+c.name+' · Built-in'} aria-pressed={previewId==='factory:'+c.id}>{previewId==='factory:'+c.id?<Square size={11}/>:<Play size={11}/>} {c.name} · Built-in</button>)}</div>}</div>)}<BrowserCollection canAddSample={channels.length<32&&recording.phase==='idle'} onLoadVstSample={loadVstSampleWav} externalSounds={externalLibrarySounds} search={search} targets={pluginTargets} onInsert={insertLibraryPlugin} onPreset={loadLibraryPreset} onExternal={openExternalLibrary} onExternalFX={()=>{setActivePanel('Playlist');showToast('Select an audio clip, then choose a VST3 effect in Playlist.')}} onDrag={beginSampleDrag} onDragEnd={finishSampleDrag} onPreview={source=>previewSample('bank:'+source.bankId,source)} previewId={previewId}/><a className="library-sound-credits" href={import.meta.env.BASE_URL+'sound-library/credits.html'} target="_blank" rel="noreferrer">Sound credits / licenses</a><button className="browser-item" onClick={()=>setActivePanel('Instruments')}><Folder size={14}/> Keys &amp; Synths</button><button className="browser-item" onClick={()=>setActivePanel('Vocal Studio')}><Folder size={14}/> Vocal Studio</button></div><div className="browser-section"><div className="section-row"><span className="section-label">IMPORTED FILES</span><button className="icon-btn" onClick={() => fileRef.current?.click()}><Plus size={15}/></button></div>{assets.length === 0 ? <p className="empty-note">Your imported samples will appear here.</p> : assets.map((asset,i)=>({asset,i})).filter(({asset})=>asset.name.toLowerCase().includes(search.toLowerCase())).map(({asset,i}) => <button className="browser-item asset-item library-draggable" key={`${asset.name}-${i}`} draggable onDragStart={e=>beginSampleDrag(e,asset)} onDragEnd={finishSampleDrag} onClick={()=>previewSample('asset:'+i,asset)} aria-label={(previewId==='asset:'+i?'Stop ':'Preview ')+asset.name} aria-pressed={previewId==='asset:'+i}><AudioWaveform size={14}/><span>{asset.name}</span>{previewId==='asset:'+i?<Square size={11}/>:<Play size={11}/>}</button>)}<button className="import-btn" onClick={() => fileRef.current?.click()}><Upload size={14}/> Import audio files</button><input ref={fileRef} hidden type="file" accept="audio/*" multiple onChange={e => importFiles(e.target.files)}/></div><div className="browser-section"><div className="section-row"><span className="section-label">LOCAL SAMPLE FOLDERS</span></div><div className="library-folder-tools"><button className="import-btn" type="button" onClick={()=>folderPicker.current?.click()}><Folder size={14}/> Import sample folder</button><input ref={node=>{folderPicker.current=node;node?.setAttribute('webkitdirectory','')}} hidden type="file" multiple onChange={e=>{importSampleFolder(e.target.files);e.target.value=''}}/>{linkedFolder.supported&&<button className="import-btn" type="button" disabled={linkedFolder.busy} onClick={linkedFolder.choose}><Folder size={14}/> {linkedFolder.busy?'Reading folders…':'Link local folder'}</button>}{linkedFolder.needsPermission&&linkedFolder.folderName&&<button className="import-btn" type="button" disabled={linkedFolder.busy} onClick={linkedFolder.reconnect}>Reconnect {linkedFolder.folderName}</button>}<small className="sample-drag-hint">{linkedFolder.samples.length?`${linkedFolder.samples.length} linked from ${linkedFolder.folderName} · read only. `:''}Link reads originals only when used. Import stores a copy locally. Nothing is uploaded.</small></div><SampleFolderBrowser samples={visibleFolderSamples} search={search} onPreview={sample=>previewSample('folder:'+sample.path,{name:sampleName(sample),readFile:()=>readLibrarySample(sample)})} previewPath={previewId?.startsWith('folder:')?previewId.slice(7):null} onDrag={(event,sample)=>beginSampleDrag(event,{name:sampleName(sample),readFile:()=>readLibrarySample(sample)})} onDragEnd={finishSampleDrag}/></div><div className="sound-pack-plate" aria-label="BD Beats built-in sounds"><Waves size={26}/><b>BD BEATS</b><span>FACTORY SOUND COLLECTION</span><small>{factoryChannels.length} BUILT-IN VOICES</small></div><div className="browser-footer"><span className="status-dot"/> AUDIO ENGINE READY</div></aside>}{browserOpen && <div className="vertical-split" role="separator" aria-label="Resize browser" onPointerDown={e=>{const x=e.clientX,w=browserWidth;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setBrowserWidth(Math.max(140,Math.min(320,w+ev.clientX-x)));e.currentTarget.onpointerup=e.currentTarget.onpointercancel=()=>{e.currentTarget.onpointermove=null}}}/>}
      <section className="main-area"><div className="project-strip"><div className="project-title"><Disc3 size={16}/><input value={projectName} onChange={e => setProjectName(e.target.value)} aria-label="Project name"/></div><div className="project-tools"><button onClick={() => saveProject()}><Save size={14}/> Save</button><button aria-label="Toggle sample browser" onClick={() => setBrowserOpen(v => !v)}><Search size={14}/></button></div></div><div className="module-tabs"><button onClick={()=>{setFloating(v=>!v);setMixerOpen(true)}}>Float Mixer</button><button onClick={()=>setAutomationOpen(v=>!v)}>Automation</button><button onClick={()=>setMidiOpen(v=>!v)}>MIDI Hardware</button>{['Workspace','Channel Rack','Piano Roll','Playlist','Mixer','Instruments','Vocal Studio'].map((tab, i) => <button key={tab} aria-pressed={tab==='Mixer'?mixerOpen:tab==='Channel Rack'?rackOpen:activePanel===tab} className={(tab==='Mixer'?mixerOpen:tab==='Channel Rack'?rackOpen:activePanel===tab) ? 'active' : ''} onClick={() => {if(tab==='Mixer')setMixerOpen(v=>!v); else if(tab==='Channel Rack')setRackOpen(v=>!v); else setActivePanel(tab)}}>{[<LayoutGrid size={14}/>, <ListMusic size={14}/>, <Keyboard size={14}/>, <Waves size={14}/>, <SlidersHorizontal size={14}/>, <Keyboard size={14}/>, <AudioWaveform size={14}/>][i]}{tab}{tab !== 'Overview' && <span className="phase-label">{tab === 'Channel Rack' ? 'LIVE' : `PHASE ${i + 1}`}</span>}</button>)}</div>
      {activePanel==='Workspace'?<div className={`reborn-grid${rackOpen?'':' rack-closed'}${mixerOpen?'':' mixer-closed'}`} style={{["--r13-step-count" as string]:stepCount}}>{rackOpen&&<div className="reborn-rack"><div className="panel rack-panel" tabIndex={0}><div className="panel-title">▤ CHANNEL RACK <span>{stepCount} STEPS</span></div><div className="channel-workspace"><div className="rack-toolbar"><div><span className="section-label">PATTERN</span><input value={patternName} onChange={e => setPatternName(e.target.value)} aria-label="Pattern name"/></div><div className="rack-actions"><label>Steps <select value={stepCount} onChange={e=>resizeSteps(+e.target.value)}>{[...Array.from({length:31},(_,i)=>i+2),48,64].map(n=><option key={n}>{n}</option>)}</select></label><label>Channels <select value={channels.length} onChange={e=>resizeChannels(+e.target.value)}>{Array.from({length:31},(_,i)=><option key={i} value={i+2}>{i+2}</option>)}</select></label><button onClick={()=>setAllChannels(v=>!v)}>{allChannels?"Deselect":"Select all"}</button><button disabled={channels.length>=32} onClick={addChannel}><Plus size={14}/> Add channel</button><button onClick={duplicatePattern}><Copy size={14}/> Duplicate</button><button onClick={clearPattern}><Trash2 size={14}/> Clear</button><button className="primary-btn" onClick={() => saveProject()}><Save size={14}/> Save pattern</button></div></div><div className="step-ruler"><div className="channel-label-cell">CHANNEL / SOUND</div><div className="steps-header" style={{gridTemplateColumns:`repeat(${stepCount},minmax(12px,1fr))`}}>{Array.from({ length: stepCount }, (_, i) => <div key={i} className={i % 4 === 0 ? 'bar-start' : ''}><span>{i + 1}</span></div>)}</div><div className="channel-controls-label">LEVEL / PAN</div></div><div className="channel-list" onDragOver={e=>allowRackDrop(e,rackGapDropSpot(e))} onDragLeave={leaveRackDrop} onDrop={e=>void dropRackItem(e,rackGapDropSpot(e))}>{channels.map((channel, index) => <div className={`channel-row ${allChannels || selectedChannel === channel.id ? 'chosen' : ''}`} key={channel.id} title={rackInstrumentLabel(channel)} data-rack-channel-id={channel.id} data-rack-insert-before={dropTarget==='rack-before:'+channel.id} data-sample-over={dropTarget==='rack-'+channel.id} onDragOver={e=>allowRackDrop(e,rackRowDropSpot(e,channel.id))} onDrop={e=>void dropRackItem(e,rackRowDropSpot(e,channel.id))} onContextMenu={e=>openRackOptions(e,channel.id)} onClick={() => { setAllChannels(false); setSelectedChannel(channel.id); selectedRef.current = channel.id }}><div className="channel-info"><span className="channel-number">{String(index + 1).padStart(2, '0')}</span><RackChannelLabel channel={channel} onSelect={()=>{selectRackChannel(channel.id);if(channel.nativeVst)openExternalLibrary(undefined,channel.id)}} onMenu={e=>openRackOptions(e,channel.id)}/><button title="Preview channel" onClick={e => { e.stopPropagation(); void engine.previewChannel(channel) }}><Play size={12}/></button><button title="Load sample" onClick={e => { e.stopPropagation(); setAllChannels(false); setSelectedChannel(channel.id); selectedRef.current = channel.id; channelFileRef.current?.click() }}><Upload size={12}/></button><button title={channel.muted ? 'Unmute' : 'Mute'} className={channel.muted ? 'muted' : ''} onClick={e => { e.stopPropagation(); updateChannel(channel.id, { muted: !channel.muted }) }}>M</button></div><div className="rack-note-grid">{renderRackNotePreview(channel)}<div className="step-grid" style={{gridTemplateColumns:`repeat(${stepCount},minmax(12px,1fr))`}}>{channel.steps.map((active, step) => <button key={step} aria-label={`${channel.name} step ${step + 1}`} aria-pressed={active} className={`${active ? 'on' : ''} ${currentStep === step ? 'playhead' : ''} ${step % 4 === 0 ? 'bar-start' : ''}`} onClick={e => { e.stopPropagation(); toggleStep(channel.id, step) }} />)}</div></div><RackLevel channel={channel} onChange={patch=>updateChannel(channel.id,patch)}/></div>)}{renderGlobalRackNotes()}<div className="sample-rack-drop" aria-label="Drop sample to add channel" data-sample-over={dropTarget==='rack-new'} onDragOver={e=>allowRackDrop(e,{})} onDrop={e=>void dropRackItem(e,{})}><Plus size={12}/> Drop sample to add channel</div></div><input ref={channelFileRef} hidden type="file" accept="audio/*" onChange={e=>{void assignSample(e.target.files?.[0]);e.target.value=''}}/><div className="rack-footer"><span><span className="status-dot"/> {channels.length} CHANNELS · {stepCount} STEPS</span><span>TIP: CLICK A STEP TO TOGGLE IT · SPACE TO PLAY / PAUSE</span></div></div></div></div>}<div className="reborn-playlist"><div className="panel arrangement" ref={arrangementRef} tabIndex={0} onKeyDown={playlistKeys}>{renderPlaylistHeader()}<div className="arr-tools">{renderPlaylistZoom()}<select aria-label="Active pattern" value={patternId} onChange={e=>switchPattern(e.target.value)}>{patterns.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={()=>createPattern(false)}>+ Pattern</button><button onClick={clearArrangement}>Clear arrangement</button>{renderClipClipboard()}<small>Click ruler to seek · Shift-click ruler to mark loop</small></div><PlaylistEditing tool={playlistTool} onTool={setPlaylistTool} range={loopRange} onRange={chooseLoopRange} loop={loopEnabled} onLoop={toggleLoop} canUseSelection={!!(clipSelection.length||audioSelection.length)} onUseSelection={loopFromSelection} snap={playlistSnap} onSnap={setPlaylistSnap} muted={selectedClipsMuted} onMute={toggleSelectedMute} stretchMode={stretchMode} onStretchMode={setStretchMode} stretchSelected={!!audioSelection.length} onApplyStretchMode={applyStretchMode} autoFitLoops={autoFitLoops} onAutoFitLoops={setAutoFitLoops} hasTempoClips={eligibleTempoClips.length>0} onApplyLoopTempo={applySelectionTempo}/>{renderPlaylistRecorder()}{renderPlaylistRuler()}{renderPlaylistTracks()}<PlaylistAutomation lanes={lanes} onChange={setLanes} zoom={arrZoom} gridWidth={playlistEditWidth} step={song&&bar>=0?bar*16+Math.max(0,currentStep):-1}/><small className="preview-label">16 bars · select SONG to play arrangement</small></div></div><div className="reborn-piano panel">{renderPiano()}</div><div className="reborn-synth panel">{instrumentPanel()}</div>{mixerOpen&&<div className="reborn-mixer"><div className="mixer-dock"><MixerPanel dockMaximize={!floating} engine={engine} {...mixerProps} mix={mix} onChange={setMix} onClose={()=>setMixerOpen(false)}/></div></div>}<div className="reborn-eq panel"><div className="panel-title">INSERT FX · MASTER</div><EQPanel engine={engine} id="master" bands={mix.master?.eq||defaultEQ()} onChange={eq=>setMix(old=>({...old,master:{...(old.master||defaultStrip()),eq}}))}/></div><div className="reborn-master panel"><div className="panel-title"><Activity size={13}/> MASTER</div><div className="master-monitor"><MasterPeak/><div className="master-knob-panel" onDoubleClick={()=>{setMaster(78);engine.setMasterVolume(.78)}}><div className="bd-master-rotary"><div className="master-dial" aria-hidden="true" style={{transform:`rotate(${master*2.7-135}deg)`}}/><RotaryInput aria-label="Master output" title="Drag to rotate · Right-click to automate" min={0} max={100} resetValue={78} value={master} onValue={v=>{setMaster(v);engine.setMasterVolume(v/100)}} automation={ctl("master","output","Master output")}/></div><strong>{master}%</strong></div><MasterPitch value={masterPitch} setValue={setMasterPitch} status={masterPitchStatus}/></div></div></div>:<div className="dock"><div className="center-dock"><div className="panel arrangement" ref={arrangementRef} tabIndex={0} onKeyDown={playlistKeys}>{activePanel==='Vocal Studio'?<VocalTreatment key={projectGeneration.current} clips={playlistAudio} selected={audioSelection.length===1?audioSelection[0]:undefined} tracks={trackLabels}
       locked={recording.phase!=='idle'} playing={playing}
       onSelect={id=>{setClipSelection([]);setAudioSelection(id?[id]:[])}}
       onReplace={(expected,buffer,wave,updateDuration)=>{
        if(recordingPhase.current!=='idle'||!audioClips.includes(expected)||expected.region!=='playlist')return false
        const original=expected.originalVocalBuffer??expected.buffer
        if(!buffer&&!expected.originalVocalBuffer)return false
        if(buffer&&(buffer.length!==original.length||buffer.sampleRate!==original.sampleRate||buffer.numberOfChannels!==original.numberOfChannels))return false
        haltPlayback()
        const rate=expected.playbackRate??1
        const duration=buffer?(updateDuration?applyVocalRegion(wave,original,expected.offset,expected.duration,rate):expected.duration):
         restoreVocalRegion(expected.vocalWave,original,expected.offset,expected.duration,rate)
        setAudioClips(old=>old.map(c=>c===expected?{...c,buffer:buffer??original,duration,originalVocalBuffer:buffer?original:undefined,vocalWave:buffer?wave:undefined}:c))
        showToast(buffer?'Vocal treatment applied to the original Playlist clip.':'Original Playlist audio restored.')
        return true
       }}
       beforeAudition={()=>{if(recordingPhase.current!=='idle')return false;haltPlayback();return true}}
       onPlaylist={()=>setActivePanel('Playlist')}/>:activePanel==='Instruments'?instrumentPanel():activePanel==='Piano Roll'?renderPiano():<>{renderPlaylistHeader()}<div className="arr-tools">{renderPlaylistZoom()}<select aria-label="Active pattern" value={patternId} onChange={e=>switchPattern(e.target.value)}>{patterns.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={()=>createPattern(false)}>+ Pattern</button><button onClick={clearArrangement}>Clear arrangement</button>{renderClipClipboard()}<small>Click ruler to seek · Shift-click ruler to mark loop</small></div><PlaylistEditing tool={playlistTool} onTool={setPlaylistTool} range={loopRange} onRange={chooseLoopRange} loop={loopEnabled} onLoop={toggleLoop} canUseSelection={!!(clipSelection.length||audioSelection.length)} onUseSelection={loopFromSelection} snap={playlistSnap} onSnap={setPlaylistSnap} muted={selectedClipsMuted} onMute={toggleSelectedMute} stretchMode={stretchMode} onStretchMode={setStretchMode} stretchSelected={!!audioSelection.length} onApplyStretchMode={applyStretchMode} autoFitLoops={autoFitLoops} onAutoFitLoops={setAutoFitLoops} hasTempoClips={eligibleTempoClips.length>0} onApplyLoopTempo={applySelectionTempo}/>{renderPlaylistRecorder()}{renderPlaylistRuler()}{renderPlaylistTracks()}<PlaylistAutomation lanes={lanes} onChange={setLanes} zoom={arrZoom} gridWidth={playlistEditWidth} step={song&&bar>=0?bar*16+Math.max(0,currentStep):-1}/><small className="preview-label">16 bars · select SONG to play arrangement</small></>}</div>{rackOpen && <><div className="splitter" onPointerDown={e=>{const y=e.clientY,h=rackHeight;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setRackHeight(Math.max(180,Math.min(480,h+y-ev.clientY)));e.currentTarget.onpointerup=()=>{e.currentTarget.onpointermove=null}}}/><div className="panel rack-panel" tabIndex={0} style={{height:rackHeight}}><div className="panel-title">▤ CHANNEL RACK <span>{stepCount} STEPS</span></div><div className="channel-workspace"><div className="rack-toolbar"><div><span className="section-label">PATTERN</span><input value={patternName} onChange={e => setPatternName(e.target.value)} aria-label="Pattern name"/></div><div className="rack-actions"><label>Steps <select value={stepCount} onChange={e=>resizeSteps(+e.target.value)}>{[...Array.from({length:31},(_,i)=>i+2),48,64].map(n=><option key={n}>{n}</option>)}</select></label><label>Channels <select value={channels.length} onChange={e=>resizeChannels(+e.target.value)}>{Array.from({length:31},(_,i)=><option key={i} value={i+2}>{i+2}</option>)}</select></label><button onClick={()=>setAllChannels(v=>!v)}>{allChannels?"Deselect":"Select all"}</button><button disabled={channels.length>=32} onClick={addChannel}><Plus size={14}/> Add channel</button><button onClick={duplicatePattern}><Copy size={14}/> Duplicate</button><button onClick={clearPattern}><Trash2 size={14}/> Clear</button><button className="primary-btn" onClick={() => saveProject()}><Save size={14}/> Save pattern</button></div></div><div className="step-ruler"><div className="channel-label-cell">CHANNEL / SOUND</div><div className="steps-header" style={{gridTemplateColumns:`repeat(${stepCount},minmax(12px,1fr))`}}>{Array.from({ length: stepCount }, (_, i) => <div key={i} className={i % 4 === 0 ? 'bar-start' : ''}><span>{i + 1}</span></div>)}</div><div className="channel-controls-label">LEVEL / PAN</div></div><div className="channel-list" onDragOver={e=>allowRackDrop(e,rackGapDropSpot(e))} onDragLeave={leaveRackDrop} onDrop={e=>void dropRackItem(e,rackGapDropSpot(e))}>{channels.map((channel, index) => <div className={`channel-row ${allChannels || selectedChannel === channel.id ? 'chosen' : ''}`} key={channel.id} title={rackInstrumentLabel(channel)} data-rack-channel-id={channel.id} data-rack-insert-before={dropTarget==='rack-before:'+channel.id} data-sample-over={dropTarget==='rack-'+channel.id} onDragOver={e=>allowRackDrop(e,rackRowDropSpot(e,channel.id))} onDrop={e=>void dropRackItem(e,rackRowDropSpot(e,channel.id))} onContextMenu={e=>openRackOptions(e,channel.id)} onClick={() => { setAllChannels(false); setSelectedChannel(channel.id); selectedRef.current = channel.id }}><div className="channel-info"><span className="channel-number">{String(index + 1).padStart(2, '0')}</span><RackChannelLabel channel={channel} onSelect={()=>{selectRackChannel(channel.id);if(channel.nativeVst)openExternalLibrary(undefined,channel.id)}} onMenu={e=>openRackOptions(e,channel.id)}/><button title="Preview channel" onClick={e => { e.stopPropagation(); void engine.previewChannel(channel) }}><Play size={12}/></button><button title="Load sample" onClick={e => { e.stopPropagation(); setAllChannels(false); setSelectedChannel(channel.id); selectedRef.current = channel.id; channelFileRef.current?.click() }}><Upload size={12}/></button><button title={channel.muted ? 'Unmute' : 'Mute'} className={channel.muted ? 'muted' : ''} onClick={e => { e.stopPropagation(); updateChannel(channel.id, { muted: !channel.muted }) }}>M</button></div><div className="rack-note-grid">{renderRackNotePreview(channel)}<div className="step-grid" style={{gridTemplateColumns:`repeat(${stepCount},minmax(12px,1fr))`}}>{channel.steps.map((active, step) => <button key={step} aria-label={`${channel.name} step ${step + 1}`} aria-pressed={active} className={`${active ? 'on' : ''} ${currentStep === step ? 'playhead' : ''} ${step % 4 === 0 ? 'bar-start' : ''}`} onClick={e => { e.stopPropagation(); toggleStep(channel.id, step) }} />)}</div></div><RackLevel channel={channel} onChange={patch=>updateChannel(channel.id,patch)}/></div>)}{renderGlobalRackNotes()}<div className="sample-rack-drop" aria-label="Drop sample to add channel" data-sample-over={dropTarget==='rack-new'} onDragOver={e=>allowRackDrop(e,{})} onDrop={e=>void dropRackItem(e,{})}><Plus size={12}/> Drop sample to add channel</div></div><input ref={channelFileRef} hidden type="file" accept="audio/*" onChange={e=>{void assignSample(e.target.files?.[0]);e.target.value=''}}/><div className="rack-footer"><span><span className="status-dot"/> {channels.length} CHANNELS · {stepCount} STEPS</span><span>TIP: CLICK A STEP TO TOGGLE IT · SPACE TO PLAY / PAUSE</span></div></div></div></>}</div>{mixerOpen && !floating && <><div className="vertical-split" role="separator" aria-label="Resize mixer" onPointerDown={e=>{const x=e.clientX,w=mixerWidth;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.onpointermove=ev=>setMixerWidth(Math.max(220,Math.min(620,w+x-ev.clientX)));e.currentTarget.onpointerup=e.currentTarget.onpointercancel=()=>{e.currentTarget.onpointermove=null}}}/><div className="mixer-dock" style={{width:mixerWidth}}><MixerPanel engine={engine} {...mixerProps} mix={mix} onChange={setMix} onClose={()=>setMixerOpen(false)}/></div></>}</div>}
      {legacyVocalOpen&&activePanel==='Vocal Studio'&&<FloatingWindow title="Legacy vocal editor" onClose={()=>setLegacyVocalOpen(false)}>{<VocalStudio key={projectGeneration.current} clipboard={vocalClipboard?.generation===projectGeneration.current?vocalClipboard.clips:[]} onCopy={clips=>setVocalClipboard({generation:projectGeneration.current,clips})} engine={engine} clips={vocalAudio} onChange={replaceVocalAudio} onSendToPlaylist={id=>{setLegacyVocalOpen(false);sendVocalToPlaylist(id)}} onRecordInPlaylist={goToPlaylistRecorder} bpm={bpm} bar={bar} step={currentStep} onPlay={()=>{stop();setSong(true);engine.setArrangement(true,patterns,clips);void start()}} onStop={stop} notify={showToast}/>}</FloatingWindow>}{inspectedClip&&<PlaylistClipInspector key={inspectedClip.id} clip={inspectedClip} tracks={trackLabels} mixerTargets={pluginTargets} bpm={bpm}
       locked={recording.phase!=='idle'} onClose={()=>setInspectedClipId(undefined)}
       onTreat={()=>{setClipSelection([]);setAudioSelection([inspectedClip.id]);setInspectedClipId(undefined);setActivePanel('Vocal Studio')}}
       onChange={patch=>{
        if(recordingPhase.current!=='idle')return
        if(playing&&Object.keys(patch).some(k=>k!=='gain'&&k!=='mixerDestination'))haltPlayback()
        setAudioClips(old=>old.map(c=>c.id===inspectedClip.id&&Object.entries(patch).some(([k,v])=>c[k as keyof AudioClip]!==v)?{...c,...patch}:c))
       }}/>}{floating&&mixerOpen&&<FloatingWindow title="BD MIXER · CONSOLE" onClose={()=>{setFloating(false);setLibraryInsert(null)}}><MixerPanel dockMaximize={false} focusRequest={libraryInsert} engine={engine} {...mixerProps} mix={mix} onChange={setMix} onClose={()=>{setFloating(false);setLibraryInsert(null)}}/></FloatingWindow>}{automationOpen&&<FloatingWindow title="BD AUTOMATION" onClose={()=>setAutomationOpen(false)}><AutomationPanel lanes={lanes} onChange={setLanes} channels={channels} bar={bar} step={currentStep}/></FloatingWindow>}{midiOpen&&<FloatingWindow title="BD MIDI CONTROL" onClose={()=>setMidiOpen(false)}><MidiHardware engine={engine} targetChannelId={pianoId} step={currentStep} playing={playing&&!song} patternId={patternId} onNote={n=>setNotes(old=>[...old.filter(x=>x.channelId!==pianoId||x.pitch!==n.pitch||x.step>=n.step+n.length||x.step+x.length<=n.step),{...n,channelId:pianoId}])}/></FloatingWindow>}{exportOpen&&<FloatingWindow title="BD EXPORT PRO" onClose={()=>setExportOpen(false)}><ExportPanel engine={engine} name={projectName} hasArrangement={clips.length>0||playlistAudio.length>0} stems={Array.from(new Map([...channels,...bank.flatMap(p=>p.channels),...usedPlaylistStrips,...usedMixerStemChannels(customPluginTargets,mix,audioClips.map(c=>c.mixerDestination)),...vocalStrips,{id:"keys",name:"Keys"}].map(c=>[c.id,{id:c.id,name:c.name}])).values())} prepare={()=>{stop();engine.setBpm(bpm);engine.setMasterVolume(master/100)}}/></FloatingWindow>}<div className="float-launch">{['BD Instruments','BD EQ PRO','Piano Roll'].map(name=><button key={name} onClick={()=>setPluginWindows(old=>old.includes(name)?old:[...old,name])}>Float {name}</button>)}</div>{pluginWindows.map(name=><FloatingWindow key={name} title={name} onClose={()=>setPluginWindows(old=>old.filter(x=>x!==name))}>{name==='BD Instruments'?instrumentPanel():name==='BD EQ PRO'?<EQPanel engine={engine} id="master" bands={mix.master?.eq||defaultEQ()} onChange={eq=>setMix(old=>({...old,master:{...(old.master||defaultStrip()),eq}}))}/>:renderPiano()}</FloatingWindow>)}<footer className="statusbar"><div><span className="status-dot"/> BD STUDIO · R14 SIGNATURE SERIES</div><div><span>44.1 kHz · Stereo</span><span>{stepCount} STEP SEQUENCER</span><span>{playing ? 'PLAYING' : 'STOPPED'}</span><span>SIGNATURE AUDIO WORKSPACE</span></div></footer></section></div>
    {toast && <div className="toast"><span className="status-dot"/>{toast}<button onClick={() => setToast('')}><X size={12}/></button></div>}
  </main></AutomationControls.Provider>
}
export default App
