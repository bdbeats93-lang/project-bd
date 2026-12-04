import {AudioEngine,type AudioClip} from '../src/audio/AudioEngine'
import {defaultStrip} from '../src/audio/Mixer'
const assert=(condition:unknown,message:string)=>{if(!condition)throw Error(message)}
const rate=44100,bus='bus-return-test'
const result=document.querySelector<HTMLPreElement>('#result')!
const engine=new AudioEngine()
const sample=new AudioBuffer({length:rate*3,sampleRate:rate,numberOfChannels:1})
for(let i=0;i<sample.length;i++)sample.getChannelData(0)[i]=.15*Math.sin(440*i*2*Math.PI/rate)
const clip:AudioClip={buffer:sample,duration:3,track:3,start:0,id:'tone',name:'test tone',gain:1,offset:0,region:'playlist'}
const custom={...defaultStrip(),busName:'Test return'}
const peak=async(stem?:string)=>(await engine.renderWav(rate,0,stem)).getChannelData(0).subarray(.22*rate,.36*rate).reduce((p,x)=>Math.max(p,Math.abs(x)),0)
const set=(mixerDestination?:string,other:Partial<AudioClip>={})=>engine.setAudioClips([{...clip,mixerDestination,...other}])
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
async function run(){
 engine.setBpm(120);engine.setMasterVolume(1);engine.setArrangement(true,[],[])
 engine.setMix({[bus]:custom});set()
 const defaultSignal=await peak('playlist-3')
 assert(defaultSignal>.1,'Old default Playlist strip')
 set(bus)
 assert(await peak('playlist-3')<.001,'Explicit destination removes old source path without moving clip')
 assert(Math.abs(await peak(bus)-defaultSignal)<.005,'Custom Mixer stem contains routed clip')
 engine.setMix({[bus]:{...custom,level:25}})
 assert(Math.abs(await peak()-defaultSignal*.25)<.005,'Custom destination fader affects rendered mix')
 set('playlist-1');assert(await peak('playlist-1')>.1,'Explicit empty Playlist strip can receive audio')
 set('master');assert(await peak()>.1&&await peak('playlist-3')<.001,'Direct Master is audible but excluded from other stems')
 set();engine.setMix({vocals:{...defaultStrip(),level:50}})
 set(undefined,{vocalSource:0})
 assert(Math.abs(await peak('vocals')-defaultSignal*.5)<.005,'Automatic vocal keeps its original subgroup')
 set('removed-invalid-custom')
 assert(Math.abs(await peak('playlist-3')-defaultSignal)<.005,'Unavailable destinations fall back safely')
 engine.setMix({[bus]:{...custom,mute:true}});set()
 await engine.initialize();engine.startSequencer(0)
 await wait(340);assert(engine.channelPeak('master')>.4,'Default routing is audible in live playback')
 set(bus);await wait(250);assert(engine.channelPeak('master')<.08,'Move an already-playing clip to muted insert')
 set('master');await wait(250);assert(engine.channelPeak('master')>.4,'Live route to master resumes the same playing clip')
 engine.setMix({[bus]:{...custom,solo:true}});await wait(250)
 assert(engine.channelPeak('master')<.08,'Direct Master clip does not leak into another strip solo')
}
document.querySelector('#start')!.addEventListener('click',()=>void run().then(()=>{
 result.textContent='PASS Default/explicit destinations, custom bus fader, WAV/stems, fallback, and active route switching.'
 result.dataset.status='passed'
}).catch(error=>{result.textContent=String(error);result.dataset.status='failed'}).finally(()=>engine.dispose()))
