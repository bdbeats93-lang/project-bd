// With npm run dev: open /tests/rack-stage.html in a Web Audio browser.
import {AudioEngine,type DrumChannel} from '../src/audio/AudioEngine'
import {defaultStrip} from '../src/audio/Mixer'
const results=document.querySelector<HTMLPreElement>('#results')!
const assert=(condition:boolean,message:string)=>{if(!condition)throw Error(message)}
async function test(){
 const rate=44100,e=new AudioEngine(),sample=new AudioBuffer({length:13000,sampleRate:rate,numberOfChannels:1})
 for(let i=0;i<sample.length;i++)sample.getChannelData(0)[i]=.18*Math.sin(i/rate*440*2*Math.PI)
 e.setBpm(120)
 async function render(song:boolean,volume:number,pan?:number,auto=false,mixerPan=0){
  const channel:DrumChannel={name:'Rack Tests',volume,pan,muted:false,sample,id:'rack-test',steps:[true,...Array(15).fill(false)]}
  e.setChannels([channel]);e.setArrangement(song,[{id:'p',channels:[channel],notes:[]}],[{track:0,bar:0,pattern:'p'}])
  e.setMix({'rack-test':{...defaultStrip(),pan:mixerPan}})
  e.setAutomation(auto?[{target:'rack-test',parameter:'rack:pan',points:[{step:0,value:100}]},{target:'rack-test',parameter:'rack:volume',points:[{step:0,value:25}]}]:[])
  const wav=await e.renderWav(rate,0)
  return [0,1].map(n=>Math.max(...Array.from(wav.getChannelData(n).slice(7056,11025),Math.abs)))
 }
 const center=await render(false,100),left=await render(false,100,-100),half=await render(false,50,-100)
 const songLeft=await render(true,100,-100),automated=await render(true,100,-100,true)
 const oppositeMixer=await render(true,100,-100,false,100)
 assert(center[0]>.05&&Math.abs(center[0]-center[1])<.001,'Old projects default to centered Rack pan')
 assert(left[0]>.05&&left[1]<.002,'Rack pan places Pattern audio to the left')
 assert(Math.abs(half[0]/left[0]-.5)<.004,'Rack volume halves the signal')
 assert(songLeft[0]>.05&&songLeft[1]<.002,'Rack pan affects Playlist and offline Song render')
 assert(automated[0]<.002&&Math.abs(automated[1]/songLeft[0]-.25)<.004,'Rack Song automation controls gain and stereo placement')
 assert(oppositeMixer[0]<.002&&oppositeMixer[1]>.05,'Mixer pan remains an independent stage after the Rack')
 results.textContent='PASS Rack volume and stereo pan, old project default, independent Mixer pan, and Song automation.'
 results.dataset.status='passed'
}
void test().catch(error=>{results.textContent='FAIL '+String(error);results.dataset.status='failed'})
