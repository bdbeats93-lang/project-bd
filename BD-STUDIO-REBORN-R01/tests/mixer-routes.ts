import {AudioEngine,type DrumChannel} from '../src/audio/AudioEngine'
import {defaultStrip,type StripSettings} from '../src/audio/Mixer'
import {canRoute,compileMixerRoutes,customMixerIds,routesFor} from '../src/audio/MixerRoutes'
const assert=(condition:unknown,message:string)=>{if(!condition)throw Error(message)}
const equal=(actual:number,expected:number,at:string)=>assert(Math.abs(actual-expected)<.012,`${at}: ${actual} ≠ ${expected}`)
const rate=44100,bus='bus-test'
const strip=(s:Partial<StripSettings>={}):StripSettings=>({...defaultStrip(),...s})
const named=(s:Partial<StripSettings>={})=>strip({busName:'Test group',...s})
const res=document.querySelector<HTMLPreElement>('#result')!
const sound=(hz:number,length=rate)=>{const a=new AudioBuffer({length,sampleRate:rate,numberOfChannels:1});const d=a.getChannelData(0);for(let i=0;i<length;i++)d[i]=hz===0?.12:.15*Math.sin(i/rate*2*Math.PI*hz);return a}
const note=(id:string,hz:number,active=true):DrumChannel=>({id,name:id,muted:false,volume:100,steps:[active,...Array(15).fill(false)],sample:sound(hz)})
const peak=(a:AudioBuffer)=>a.getChannelData(0).slice(7056,11025).reduce((p,x)=>Math.max(p,Math.abs(x)),0)
async function run(){
 const ids=['a','b','playlist-8',bus]
 assert(!canRoute('vocals','vocal-0',{},ids),'Default vocal→vocal group prevents cycle')
 assert(!canRoute('master','a',{},ids),'Cannot send from master')
 assert(customMixerIds(Object.fromEntries(Array.from({length:34},(_,i)=>['bus-'+i,named()]))).length===32,'Imported inserts respect the 32-bus cap')
 const invalid=compileMixerRoutes({a:strip({routes:{[bus]:140,x:80,a:30,'playlist-8':NaN}}),[bus]:named({routes:{a:51,master:100}})},ids)
 assert(invalid.a[bus]===100&&invalid.a.x===undefined&&invalid.a.a===undefined&&invalid.a['playlist-8']===undefined&&!invalid[bus].a,'Clamp and cut cycles, self, unknown, and non-finite targets')
 const playlist=compileMixerRoutes({a:strip({routes:{'playlist-18':100,'playlist-32':100}})},['a'])
 assert(playlist.a['playlist-18']===100&&!playlist.a['playlist-32'],'An explicitly referenced empty legal Playlist bus remains routable')
 assert(Object.keys(routesFor('a',{a:strip({routes:{}})},ids)).length===0,'Explicit empty routes do not restore default')
 const e=new AudioEngine()
 e.setBpm(120);e.setMasterVolume(1)
 const a=note('a',440),b=note('b',550,false)
 e.setChannels([a,b])
 async function render(mix:Record<string,StripSettings>,stem?:string){
  e.setMix(mix)
  return peak(await e.renderWav(rate,0,stem))
 }
 const dry=await render({})
 assert(dry>.08,'Default route audible')
 equal(await render({a:strip({routes:{}})}),0,'Disconnect')
 equal(await render({a:strip({routes:{[bus]:50}}),[bus]:named()}),dry*.5,'Half send')
 equal(await render({a:strip({routes:{[bus]:100}}),[bus]:named({level:35})}),dry*.35,'Custom insert fader')
 equal(await render({a:strip({routes:{[bus]:100},level:25}),[bus]:named()}),dry*.25,'Post-fader send')
 // Native dynamics nodes add their own look-ahead; use steady DC so phase
 // differences from the longer serial path don't affect this gain-sum assertion.
 e.setChannels([note('a',0),b])
 const steady=await render({})
 equal(await render({a:strip({routes:{master:100,[bus]:100}}),[bus]:named()}),2*steady,'Parallel paths when specifically requested')
 e.setChannels([a,b])
 equal(await render({a:strip({routes:{[bus]:100}}),[bus]:named({mute:true})}),0,'Mute receiving group')
 equal(await render({a:strip({routes:{[bus]:100},mute:true}),[bus]:named()}),0,'Mute source strip')
 equal(await render({a:strip({routes:{[bus]:100},solo:true}),[bus]:named()}),dry,'Solo source retains downstream bus')
 equal(await render({a:strip({routes:{master:100,[bus]:50}}),[bus]:named({solo:true})}),dry*.5,'Solo group includes upstream, not skipped dry path')
 equal(await render({a:strip({routes:{master:100,[bus]:50}}),[bus]:named()},bus),dry*.5,'Group stem includes upstream through group only')
 equal(await render({a:strip({routes:{[bus]:50}}),[bus]:named()},'a'),dry*.5,'Source stem retains downstream bus')
 const bActive=note('b',550,true);e.setChannels([a,bActive])
 equal(await render({a:strip({routes:{b:100},solo:true})}),dry,'Source solo suppresses unrelated direct audio on downstream strip')
 e.setChannels([a,b])
 const v=new AudioEngine();v.setMasterVolume(1);v.setBpm(120)
 v.setArrangement(true,[],[])
 v.setAudioClips([{id:'clip',buffer:sound(440),start:0,track:0,gain:1,offset:0,duration:1,name:'Vocal test'}])
 const vocal=peak(await v.renderWav(rate,0))
 assert(vocal>.08,'Default vocal lane is audible')
 v.setMix({vocals:strip({level:40})})
 equal(peak(await v.renderWav(rate,0)),vocal*.4,'Default vocal lane traverses VOCALS exactly once')
 equal(peak(await v.renderWav(rate,0,'vocals')),vocal*.4,'Vocal group stem')
 e.setMix({a:strip({routes:{[bus]:100}}),[bus]:named()})
 await e.previewChannel({...a,sample:sound(440,rate*3)})
 const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
 await wait(240);const live=e.channelPeak('master');assert(live>.4,'Live route reaches master')
 e.setMix({a:strip({routes:{[bus]:100}}),[bus]:named({mute:true})})
 await wait(280);assert(e.channelPeak('master')<.08,'Live active sound stops on group mute')
 e.setMix({a:strip({routes:{master:100}})})
 await wait(280);assert(e.channelPeak('master')>.4,'Live reroute restores audio without retrigger')
 e.setMix({a:strip({routes:{[bus]:100}})})
 await wait(280);assert(e.channelPeak('master')<.08,'Deleting an insert disconnects its live incoming sends')
 e.dispose()
 res.textContent='PASS routing defaults, DAG validation, sends, mute/solo, stems, and live rewire'
 res.dataset.status='passed'
}
document.querySelector('#start')!.addEventListener('click',()=>void run().catch(error=>{res.textContent=String(error);res.dataset.status='failed'}))
