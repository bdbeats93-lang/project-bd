import type {VoiceSettings} from './Instruments'

type Layer={wave:OscillatorType|'main';ratio:number;level:number;detune?:number;pan?:number;decay?:number;drop?:number}
type PatchSettings=Omit<VoiceSettings,'presetId'>
export type TrapPatch={id:string;name:string;group:'Pianos & Keys'|'Pads'|'Melodic Synths'|'808 & Sub';description:string;settings:PatchSettings;transpose?:number;layers:Layer[]}

export const trapBank:TrapPatch[]=[
 {id:'ember-felt',name:'Ember Felt',group:'Pianos & Keys',description:'Soft felt-style attack with warm, falling overtones.',settings:{instrument:'BD KEYS',wave:'triangle',attack:.006,decay:.48,sustain:.16,release:.32,cutoff:4900,drive:.025},layers:[{wave:'main',ratio:1,level:.72},{wave:'sine',ratio:2,level:.23,decay:.37},{wave:'sine',ratio:3.006,level:.13,decay:.19},{wave:'sine',ratio:5.041,level:.08,decay:.09}]},
 {id:'midnight-tines',name:'Midnight Tines',group:'Pianos & Keys',description:'Round electric-key body with a metallic strike.',settings:{instrument:'BD KEYS',wave:'sine',attack:.004,decay:.55,sustain:.23,release:.42,cutoff:6600,drive:.055},layers:[{wave:'main',ratio:1,level:.76},{wave:'sine',ratio:2,level:.13,decay:.6},{wave:'sine',ratio:3.001,level:.21,decay:.22},{wave:'sine',ratio:7.014,level:.12,decay:.13}]},
 {id:'cyan-haze',name:'Cyan Haze',group:'Pads',description:'Slow, dark stereo atmosphere with soft movement.',settings:{instrument:'BD SYNTH',wave:'triangle',attack:.23,decay:.79,sustain:.72,release:.85,cutoff:3200,drive:.029},layers:[{wave:'main',ratio:1,level:.34},{wave:'triangle',ratio:1,level:.29,detune:-12,pan:-.78},{wave:'triangle',ratio:1,level:.27,detune:15,pan:.78},{wave:'sine',ratio:2,level:.075,detune:5}]},
 {id:'velvet-air',name:'Velvet Air',group:'Pads',description:'Wide, airy octave layers for soft melodic chords.',settings:{instrument:'BD SYNTH',wave:'sine',attack:.38,decay:.85,sustain:.8,release:1.04,cutoff:4700,drive:.025},layers:[{wave:'main',ratio:1,level:.41},{wave:'sine',ratio:2,level:.25,detune:-8,pan:-.85},{wave:'triangle',ratio:2,level:.21,detune:11,pan:.85},{wave:'sine',ratio:3,level:.065}]},
 {id:'neon-solo',name:'Neon Solo',group:'Melodic Synths',description:'Detuned saw lead with a focused center.',settings:{instrument:'BD SYNTH',wave:'sawtooth',attack:.012,decay:.28,sustain:.6,release:.17,cutoff:5100,drive:.065},layers:[{wave:'main',ratio:1,level:.52},{wave:'sawtooth',ratio:1,level:.16,detune:-8,pan:-.48},{wave:'sawtooth',ratio:1,level:.16,detune:8,pan:.48},{wave:'triangle',ratio:2,level:.13}]},
 {id:'smoke-pluck',name:'Smoke Pluck',group:'Melodic Synths',description:'Short, dark keys with a bell-like leading edge.',settings:{instrument:'BD SYNTH',wave:'square',attack:.003,decay:.35,sustain:.105,release:.19,cutoff:2750,drive:.022},layers:[{wave:'main',ratio:1,level:.30},{wave:'sine',ratio:1,level:.57},{wave:'sine',ratio:2.007,level:.20,decay:.15},{wave:'triangle',ratio:3.03,level:.095,decay:.08}]},
 {id:'pressure-808',name:'Pressure 808',group:'808 & Sub',description:'Punchy pitch drop, with harmonics that translate on small speakers.',settings:{instrument:'BD 808 LAB',wave:'sine',attack:.004,decay:.73,sustain:.44,release:.23,cutoff:1850,drive:.19},transpose:-12,layers:[{wave:'sine',ratio:1,level:.71,drop:.059},{wave:'sine',ratio:2,level:.16,drop:.043},{wave:'sine',ratio:3,level:.084,drop:.033,decay:.33}]},
 {id:'glass-sub',name:'Glass Sub',group:'808 & Sub',description:'Clean, sustained low end with a subtle audible octave.',settings:{instrument:'BD 808 LAB',wave:'sine',attack:.017,decay:.55,sustain:.72,release:.28,cutoff:950,drive:.032},transpose:-12,layers:[{wave:'sine',ratio:1,level:.79},{wave:'sine',ratio:2,level:.12}]},
]
export const findTrapPatch=(id:unknown)=>typeof id==='string'?trapBank.find(p=>p.id===id):undefined

export const voiceKnobs=[
 ['attack',.001,1,.001],['decay',.01,2,.01],['sustain',0,1,.01],
 ['release',.01,2,.01],['cutoff',100,18000,100],['drive',0,1,.01],
] as const
export type VoiceKnob=typeof voiceKnobs[number][0]
export type TrapVoiceOverrides=Partial<Pick<VoiceSettings,VoiceKnob|'wave'>>
export function trapVoiceOverrides(raw:unknown):TrapVoiceOverrides {
 if(typeof raw!=='object'||!raw)return {}
 const source=raw as Record<string,unknown>,result:TrapVoiceOverrides={}
 for(const [key,min,max] of voiceKnobs){
  const value=source[key]
  if(typeof value==='number'&&Number.isFinite(value))result[key]=Math.max(min,Math.min(max,value))
 }
 const wave=source.wave
 if(wave==='sine'||wave==='triangle'||wave==='square'||wave==='sawtooth')result.wave=wave
 return result
}
export function channelTrapVoice(id:unknown,overrides:unknown):VoiceSettings|undefined {
 const patch=findTrapPatch(id)
 if(patch)return {...patch.settings,...trapVoiceOverrides(overrides),presetId:patch.id}
}

export function trapSources(ctx:BaseAudioContext,input:AudioNode,patch:TrapPatch,settings:VoiceSettings,pitch:number,time:number){
 const fundamental=440*2**((pitch+(patch.transpose??0)-69)/12)
 const nodes:AudioNode[]=[]
 const tonal:AudioScheduledSourceNode[]=patch.layers.filter(l=>fundamental*l.ratio<ctx.sampleRate*.43).map(l=>{
  const osc=ctx.createOscillator(),gain=ctx.createGain(),frequency=fundamental*l.ratio
  osc.type=l.wave==='main'?settings.wave:l.wave
  osc.detune.value=l.detune??0
  if(l.drop){osc.frequency.setValueAtTime(frequency*1.53,time);osc.frequency.exponentialRampToValueAtTime(frequency,time+l.drop)}
  else osc.frequency.value=frequency
  gain.gain.setValueAtTime(l.level,time)
  if(l.decay)gain.gain.exponentialRampToValueAtTime(.0001,time+l.decay)
  osc.connect(gain);nodes.push(gain)
  if(l.pan){const pan=ctx.createStereoPanner();pan.pan.value=l.pan;gain.connect(pan).connect(input);nodes.push(pan)}
  else gain.connect(input)
  return osc
 })
 return {sources:tonal,nodes}
}
