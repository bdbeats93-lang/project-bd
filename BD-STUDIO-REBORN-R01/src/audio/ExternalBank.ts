import type {ExternalLibrarySound} from '../BrowserCollection'
import {curatedSamples,loadCuratedSample} from './CuratedSamples'
const path='sound-library/'
const downloaded=new Map<string,Promise<File>>()
function mp3(file:string,name:string){
 let pending=downloaded.get(file)
 if(!pending){
  pending=(async()=>{
   const response=await fetch(import.meta.env.BASE_URL+path+file,{credentials:'same-origin'})
   if(!response.ok)throw new Error('Sample could not be loaded.')
   const audio=await response.arrayBuffer()
   if(audio.byteLength<2000)throw new Error('Sample download is incomplete.')
   return new File([audio],name+'.mp3',{type:'audio/mpeg'})
  })().catch(error=>{downloaded.delete(file);throw error})
  downloaded.set(file,pending)
 }
 return pending
}
function loop(id:string,name:string,group:string,file:string,bpm:number,key:string,description:string):ExternalLibrarySound{
 return {id,name,group,bpm,key,bars:4,description,loadFile:()=>mp3(file,name)}
}
export const externalLibrarySounds:readonly ExternalLibrarySound[]=[
 loop('bd-afterimage-keys','Afterimage Keys','Atmospheric Pianos','grand-piano/afterimage-keys.mp3',132,'D♯ minor','BD Studio original · sampled grand · Alexander Holm CC BY 3.0'),
 loop('bd-rain-on-chrome','Rain on Chrome','Atmospheric Pianos','grand-piano/rain-on-chrome.mp3',146,'E minor','BD Studio original · sampled grand · Alexander Holm CC BY 3.0'),
 loop('at20v-hoover','AT20V Hoover Riff','Found Synth Loops · CC0','audio-tools-at20v/hoover-riff.mp3',140,'D minor','Audio Tools · CC0 1.0'),
 loop('at20v-ringbells','AT20V Ring Bells','Found Synth Loops · CC0','audio-tools-at20v/ring-bells.mp3',100,'C minor','Audio Tools · CC0 1.0'),
 loop('at20v-glasspad','AT20V Glass Pad','Found Synth Loops · CC0','audio-tools-at20v/glass-pad.mp3',70,'A minor','Audio Tools · CC0 1.0'),
 ...curatedSamples.map(s=>({id:s.id,name:s.name,group:'Octal One-Shots · CC0',key:s.rootNote??undefined,description:`${s.category} · Octal Music · CC0 1.0`,loadFile:()=>loadCuratedSample(s.id)}))
]
const index=new Map(externalLibrarySounds.map(entry=>[entry.id,entry]))
export const externalSound=(id?:string)=>id?index.get(id):undefined

export async function decodeExternalSound(entry:ExternalLibrarySound,decode:(file:File)=>Promise<AudioBuffer>){
 const input=await decode(await entry.loadFile())
 if(!entry.bpm||!entry.bars)return input
 const length=Math.round(entry.bars*4*60/entry.bpm*input.sampleRate)
 // Remove only codec padding; never disguise bad loop metadata as a correct recording.
 if(Math.abs(length-input.length)>input.sampleRate*.065)throw new Error('Loop duration did not match its BPM and bar count.')
 if(length===input.length)return input
 const output=new AudioBuffer({length,sampleRate:input.sampleRate,numberOfChannels:input.numberOfChannels})
 for(let c=0;c<input.numberOfChannels;c++)output.copyToChannel(input.getChannelData(c).subarray(0,length),c)
 return output
}
