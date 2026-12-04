import {AudioEngine} from '../src/audio/AudioEngine'
import {defaultStrip,type FXSlot} from '../src/audio/Mixer'
import {normalizeInfernoEq} from '../src/audio/InfernoEq'
import {infernoEqBanks} from '../src/factory/InfernoEqBanks'

const rate=44100,hz=[63,250,1000,4000,8000]
const source=new AudioBuffer({sampleRate:rate,length:rate,numberOfChannels:1})
source.getChannelData(0).set(Float32Array.from({length:rate},(_,i)=>hz.reduce((sum,f)=>sum+.04*Math.sin(i/rate*2*Math.PI*f),0)))
const measure=(wave:Float32Array,f:number)=>{
 let sin=0,cos=0
 const start=Math.floor(1.3*rate),end=Math.floor(1.8*rate)
 for(let i=start;i<end;i++){sin+=wave[i]*Math.sin(i/rate*2*Math.PI*f);cos+=wave[i]*Math.cos(i/rate*2*Math.PI*f)}
 return Math.hypot(sin,cos)
}
const render=async(slot?:FXSlot,param?:string,value=0)=>{
 const engine=new AudioEngine()
 engine.setBpm(120)
 engine.setArrangement(true,[],[])
 engine.setAudioClips([{buffer:source,id:'eq-audio',name:'test',start:2,track:0,offset:0,duration:1,gain:1,region:'playlist'}])
 if(slot)engine.setMix({'playlist-0':{...defaultStrip(),slots:[slot]}})
 if(slot&&param)engine.setAutomation([{target:'playlist-0',parameter:`slot:0:${slot.kind}:${param}`,points:[{step:0,value}]}])
 return (await engine.renderWav(rate,0)).getChannelData(0)
}
const assert=(condition:unknown,reason:string)=>{if(!condition)throw Error(reason)}
const output=document.querySelector('#result')!
try{
 const dry=await render()
 const rect={kind:'infernoEq',amount:50,enabled:true} as const
 const ember=normalizeInfernoEq('infernoEq')
 ember[0]={type:'highpass',frequency:200,gain:0,q:.7,enabled:true}
 ember[4]={type:'peaking',frequency:1000,gain:8,q:2.5,enabled:true}
 const bass=normalizeInfernoEq('infernoGraphic')
 bass[2].gain=7;bass[12].gain=-8
 const cinder={kind:'infernoGraphic',amount:50,enabled:true,infernoBands:bass} as const
 const flatEmber=await render(rect),flatCinder=await render({...cinder,infernoBands:undefined})
 const hot=await render({...rect,infernoBands:ember}),graphic=await render(cinder)
 const db=(wave:Float32Array,f:number)=>20*Math.log10(measure(wave,f)/measure(dry,f))
 assert(hz.every(f=>Math.abs(db(flatEmber,f))<.08&&Math.abs(db(flatCinder,f))<.08),'Unity defaults')
 assert(db(hot,63)<-18&&db(hot,1000)>7.5,'Ember high-pass and peak should be frequency selective')
 assert(db(graphic,63)>6.5&&db(graphic,8000)<-2&&Math.abs(db(graphic,1000))<.35,'Cinder fixed bands should selectively lift lows and cut highs')
 const muted=await render({...rect,enabled:false,infernoBands:ember})
 assert(hz.every(f=>Math.abs(db(muted,f))<.08),'Bypass should leave audio unmodified')
 const sweep=await render({...rect,infernoBands:ember},'band-4-gain',-8)
 assert(db(sweep,1000)<-7.5,'Ember gain automation drives actual WAV output')
 const shift=await render({...rect,infernoBands:ember},'band-4-frequency',4000)
 assert(db(shift,4000)>7.5&&Math.abs(db(shift,1000))<.6,'Ember frequency automation moves the real bell')
 const flat=await render(cinder,'band-2-gain',0)
 assert(Math.abs(db(flat,63))<.08,'Cinder gain automation flattens the selected fixed band')
 assert(Object.values(infernoEqBanks).every(bank=>bank.length===24&&new Set(bank.map(p=>JSON.stringify(p.slot.infernoBands))).size===24),'24 unique preset configurations per plugin')
 output.textContent=`PASS unity, high-pass (${db(hot,63).toFixed(1)} dB), Ember bell (+${db(hot,1000).toFixed(1)} dB), Cinder 63 Hz (+${db(graphic,63).toFixed(1)} dB), bypass, both automation paths and 48 factory presets`
 output.setAttribute('data-result','pass')
}catch(error){output.textContent='FAIL '+String(error);output.setAttribute('data-result','fail')}
