import {liveTreatmentDefaults,renderVocalLiveGraph} from '../src/audio/VocalLiveGraph'
import {defaultTreatment,vocalTreatment,type TreatmentSettings} from '../src/audio/VocalTreatment'
import {AudioEngine} from '../src/audio/AudioEngine'

const fixture=document.getElementById('result')!,rate=16000,N=rate*3
const check=(condition:boolean,msg:string)=>{if(!condition)throw Error(msg)}
const rms=(wave:Float32Array,a:number,b:number)=>{
 let sum=0;for(let i=Math.round(a*rate);i<Math.round(b*rate);i++)sum+=wave[i]*wave[i]
 return Math.sqrt(sum/Math.round((b-a)*rate))
}
const sample=Float32Array.from({length:N},(_,i)=>{
 const t=i/rate,speech=t>.5&&t<1.4?.62:t>1.8&&t<2.8?.17:0
 return speech*Math.sin(2*Math.PI*240*t)+.022*Math.sin(2*Math.PI*1350*t)
})
const runDry=sample.slice()
const baseline:TreatmentSettings={...defaultTreatment,clean:false,noise:0,compress:false,normalize:false,ceiling:0}
const run=(patch:Partial<TreatmentSettings>)=>vocalTreatment({channels:[sample.slice()],start:0,end:N,sampleRate:rate,settings:{...baseline,...patch}})
try{
 const noise=run({noise:88})
 check(noise.stats.noiseProfile,'Noise profile should be estimated from the synthetic quiet regions')
 check(rms(noise.channels[0],.1,.4)<rms(sample,.1,.4)*.36,'Noise should be measurably reduced')
 check(rms(noise.channels[0],.8,1.2)>rms(sample,.8,1.2)*.91,'Voiced region should stay audible')
 const compressed=run({compress:true,threshold:-20,ratio:4})
 check(compressed.stats.reductionDb>6&&rms(compressed.channels[0],.8,1.2)<rms(sample,.8,1.2)*.6,'Compressor must reduce the high phrase')
 const limited=run({compress:true,threshold:-24,ratio:5,normalize:true,target:-2,ceiling:-8})
 check(limited.stats.after<=-7.99&&limited.stats.after>-8.1,'Ceiling and normalization must determine the peak')
 check(sample.every((n,i)=>n===runDry[i]),'Original must remain untouched')
 const render=async(pcm:Float32Array<ArrayBuffer>)=>{
  const b=new AudioBuffer({length:N,sampleRate:rate,numberOfChannels:1});b.copyToChannel(pcm,0)
  const e=new AudioEngine();e.setArrangement(true,[],[]);e.setAudioClips([{buffer:b,id:'same',name:'test',start:0,track:1,vocalSource:1,offset:.12,duration:1.6,gain:1,region:'playlist'}])
  return (await e.renderWav(rate,0,'vocal-1')).getChannelData(0)
 }
 const orig=await render(sample),wet=await render(noise.channels[0])
 check(rms(wet,.05,.22)<rms(orig,.05,.22)*.45,'Actual routed WAV must include the noise reduction')
 const sr=44100
 const source=new AudioBuffer({length:sr,numberOfChannels:1,sampleRate:sr})
 for(let i=0;i<sr;i++)source.getChannelData(0)[i]=.18*Math.sin(i*2*Math.PI*62/sr)+.13*Math.sin(i*2*Math.PI*3200/sr)+.31*Math.sin(i*2*Math.PI*6500/sr)
 const bin=(wave:Float32Array,freq:number)=>{
  let real=0,imag=0,n=0
  for(let i=sr*.2;i<sr*.8;i++){const p=i*2*Math.PI*freq/sr;real+=wave[i]*Math.cos(p);imag+=wave[i]*Math.sin(p);n++}
  return 2*Math.hypot(real,imag)/n
 }
 const neutral={...liveTreatmentDefaults,clean:false,noise:0,compress:false,normalize:false,ceiling:0,highPass:0,presence:0,deess:0}
 const apply=async(patch:Partial<typeof neutral>)=>(await renderVocalLiveGraph(source,undefined,{...neutral,...patch},{dry:.62,profile:.62})).getChannelData(0)
 const fxDry=await apply({}),hp=await apply({highPass:200}),presence=await apply({presence:7}),ess=await apply({deess:14,deessFrequency:6500})
 check(bin(hp,62)<bin(fxDry,62)*.19,'Live graph high-pass should remove the low tone')
 check(bin(presence,3200)>bin(fxDry,3200)*1.9,'Live graph presence gain should raise the focused band')
 check(bin(ess,6500)<bin(fxDry,6500)*.62&&bin(ess,62)>bin(fxDry,62)*.95,'Live graph de-esser should control the high band only')
 const ceiling=await apply({ceiling:-18})
 check(ceiling.every(v=>Number.isFinite(v)&&Math.abs(v)<.12625),'Live graph final sample-peak limiter must enforce the ceiling')
 fixture.textContent='PASS: spectral reduction, voiced retention, compression, normalization, ceiling, original PCM, routed WAV; shared live/print high-pass, presence, de-essing and ceiling';fixture.dataset.status='pass'
}catch(error){fixture.textContent='FAIL: '+error;fixture.dataset.status='fail'}
