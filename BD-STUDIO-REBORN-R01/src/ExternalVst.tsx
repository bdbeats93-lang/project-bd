import {useState} from 'react'
import type {AudioClip} from './audio/AudioEngine'

export type PluginSelection={id:string;name:string}
export type VstProjectBinding={version:1;pluginFile:string;presetName:string;presetBase64:string;rackChannelId?:string}
export type VstEditorState={open:boolean;visible:boolean;retained:boolean;presetName:string}
type LiveMidi=[128|144,number,number,number]
export type InstalledPlugin={id:string;name:string;scope:string}
type PluginFailure={error:string}
type RenderRequest={audio:Uint8Array<ArrayBuffer>;channels:number;sampleRate:number}
type DesktopVst={
 openEditor?:(id:string)=>Promise<{ok:true}|PluginFailure>
 editorState?:(id:string)=>Promise<VstEditorState|null>
 loadPreset?:(id:string)=>Promise<{ok:true;name:string}|PluginFailure|null>
 startLive?:(id:string)=>Promise<{ok:true}|PluginFailure>
 liveBlock?:(id:string,events:LiveMidi[],reset:boolean)=>Promise<{audio:Uint8Array}|PluginFailure>
 stopLive?:(id:string)=>Promise<void>
 projectState?:(id:string)=>Promise<VstProjectBinding|PluginFailure>
 restoreProject?:(binding:VstProjectBinding)=>Promise<PluginSelection|PluginFailure|null>
 scanInstalled?:()=>Promise<InstalledPlugin[]>
 choose:(kind?:'effect'|'instrument',candidateId?:string)=>Promise<PluginSelection|PluginFailure|null>
 renderInstrument?:(id:string,request:{notes:{pitch:number;step:number;length:number;velocity:number}[];bpm:number;tail:number})=>Promise<{audio:Uint8Array;sampleRate:number}|PluginFailure>
 render:(id:string,request:RenderRequest)=>Promise<{audio:Uint8Array}|PluginFailure>
}

declare global {
 interface Window { bdVst?: DesktopVst }
}

async function applyEffect(desktop:DesktopVst,plugin:PluginSelection,clip:AudioClip) {
 const source=clip.buffer
 const {sampleRate,numberOfChannels:channels}=source
 const start=Math.round(clip.offset*sampleRate)
 const frames=Math.min(source.length-start,Math.ceil(clip.duration*(clip.playbackRate??1)*sampleRate))
 const bytes=frames*channels*4
 if((channels!==1&&channels!==2)||frames<1||bytes>64*1024*1024||frames/sampleRate>180) {
  throw new Error('Choose a mono or stereo clip under 180 seconds and 64 MiB.')
 }
 const audio=new Uint8Array(bytes)
 const floats=new Float32Array(audio.buffer)
 for(let channel=0;channel<channels;channel++)floats.set(source.getChannelData(channel).subarray(start,start+frames),channel*frames)
 const result=await desktop.render(plugin.id,{audio,channels,sampleRate})
 if('error' in result)throw new Error(result.error)
 if(result.audio.byteLength!==bytes)throw new Error('The desktop VST3 returned invalid audio.')
 audio.set(result.audio)
 if(!floats.every(Number.isFinite))throw new Error('The desktop VST3 returned invalid samples.')
 const buffer=new AudioBuffer({length:frames,numberOfChannels:channels,sampleRate})
 for(let channel=0;channel<channels;channel++)buffer.copyToChannel(floats.subarray(channel*frames,(channel+1)*frames),channel)
 return buffer
}

export function ExternalVst({clip,onRendered,notify}:{clip?:AudioClip;onRendered:(clip:AudioClip,buffer:AudioBuffer,pluginName:string)=>void;notify:(message:string)=>void}) {
 const desktop=window.bdVst
 const [plugin,setPlugin]=useState<PluginSelection|null>(null)
 const [busy,setBusy]=useState(false)
 if(!desktop)return null
 const choose=async()=>{
  setBusy(true)
  try {
   const result=await desktop.choose()
   if(!result)return
   if('error' in result){notify(result.error);return}
   setPlugin(result)
  } catch {notify('The desktop VST3 plug-in picker could not open.')}
  finally {setBusy(false)}
 }
 const apply=async()=>{
  if(!clip||!plugin)return
  setBusy(true)
  try {onRendered(clip,await applyEffect(desktop,plugin,clip),plugin.name)}
  catch(error) {notify(error instanceof Error?error.message:'Could not render the VST3 effect.')}
  finally {setBusy(false)}
 }
 return <div className="arr-tools" aria-label="External VST3 effects">
  <small>VST3 · OFFLINE CLIP FX</small>
  <button type="button" disabled={busy} onClick={()=>void choose()} title={plugin?.name}>{plugin?'Change VST3 effect':'Choose VST3 effect'}</button>
  {plugin&&<small>{plugin.name}</small>}
  <button type="button" disabled={busy||!clip||!plugin} onClick={()=>void apply()} title="Render an alternate take in this position and mute, but keep, the original">{busy?'VST3 working…':'Render as new take'}</button>
  <small>{clip?`Selected: ${clip.name}`:'Select one audio clip'}</small>
 </div>
}
