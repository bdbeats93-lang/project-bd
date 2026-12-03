import type {ExternalLibrarySound} from '../BrowserCollection'
import {curatedSamples,loadCuratedSample} from './CuratedSamples'
const path='sound-library/'
const downloaded=new Map<string,Promise<File>>()
function externalFile(file:string,name:string){
 let pending=downloaded.get(file)
 if(!pending){
  pending=(async()=>{
   const response=await fetch(import.meta.env.BASE_URL+path+file,{credentials:'same-origin'})
   if(!response.ok)throw new Error('Sample could not be loaded.')
   const audio=await response.arrayBuffer()
   if(audio.byteLength<2000)throw new Error('Sample download is incomplete.')
   const wave=file.endsWith('.wav')
   return new File([audio],name+(wave?'.wav':'.mp3'),{type:wave?'audio/wav':'audio/mpeg'})
  })().catch(error=>{downloaded.delete(file);throw error})
  downloaded.set(file,pending)
 }
 return pending
}
function loop(id:string,name:string,group:string,file:string,bpm:number,key:string,description:string,bars=4):ExternalLibrarySound{
 return {id,name,group,bpm,key,bars,description,loadFile:()=>externalFile(file,name)}
}
export const externalLibrarySounds:readonly ExternalLibrarySound[]=[
 loop('vault-mercury-rain','Mercury Rain','Studio Vault · Melodies','studio-vault/mercury-rain.mp3',142,'E minor','Recorded grand · dark atmospheric trap · CC BY 3.0',8),
 loop('vault-copper-hour','Copper Hour','Studio Vault · Melodies','studio-vault/copper-hour.mp3',96,'C♯ minor','Recorded grand · swung neo-soul voicings · CC BY 3.0'),
 loop('vault-ion-crush','Ion Crush','Studio Vault · Melodies','studio-vault/ion-crush.mp3',158,'F minor','Wide detuned lead and filtered synth layers · original BD Studio synthesis',8),
 ...[['impact-kick','Impact Kick','Tight attack and tuned low end'],['slate-clap','Slate Clap','Layered clap and snare crack'],['titanium-hat','Titanium Hat','Short bright hat, filtered and reinforced']].map(([id,name,description])=>({id:'vault-'+id,name,group:'Studio Vault · Drums',description:description+' · based on Octal Music CC0',loadFile:()=>externalFile('studio-vault/'+id+'.wav',name)})),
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
