import {liveTreatmentDefaults,renderVocalLiveGraph,type LiveTreatmentSettings} from '../src/audio/VocalLiveGraph'
import {noiseReduce} from '../src/audio/VocalTreatment'

const result=document.getElementById('result')!,rate=32000,N=rate*3
const metrics:Record<string,number>={}
const neutral={...liveTreatmentDefaults,clean:false,noise:0,compress:false,normalize:false,ceiling:0,highPass:0,presence:0,deess:0}
const check=(condition:boolean,msg:string)=>{if(!condition)throw Error(msg+' '+JSON.stringify(metrics))}
const sin=(f:number,t:number)=>Math.sin(2*Math.PI*f*t)
function source(signal:(t:number)=>number){
 const buffer=new AudioBuffer({numberOfChannels:1,sampleRate:rate,length:N})
 const data=buffer.getChannelData(0)
 for(let i=0;i<N;i++)data[i]=signal(i/rate)
 return buffer
}
const play=(audio:AudioBuffer,settings:Partial<LiveTreatmentSettings>,profile?:AudioBuffer)=>renderVocalLiveGraph(audio,profile,{...neutral,...settings},{dry:1,profile:1}).then(x=>x.getChannelData(0))
const bin=(x:Float32Array,f:number,a=.75,b=1.5)=>{
 let real=0,imag=0
 const start=Math.floor(rate*a),end=Math.floor(rate*b)
 for(let i=start;i<end;i++){real+=x[i]*Math.cos(2*Math.PI*f*i/rate);imag+=x[i]*sin(f,i/rate)}
 return 2*Math.hypot(real,imag)/(end-start)
}
const dB=(a:number,b:number)=>20*Math.log10(Math.max(1e-8,a)/Math.max(1e-8,b))
try{
 const input=source(t=>.04*sin(50,t)+.025*sin(100,t)+.02*sin(150,t)+.01*sin(200,t)+.09*sin(550,t))
 const bypass=await play(input,{}),hum=await play(input,{dehum:50})
 const orig=input.getChannelData(0)
 metrics.bypass=Math.max(...orig.slice(0,2000).map((x,i)=>Math.abs(x-bypass[i])))
 check(metrics.bypass<1e-7,'Dry bypass must keep PCM.')
 for(const f of [50,100,150,200]){
  metrics['hum'+f]=dB(bin(hum,f),bin(bypass,f))
  check(metrics['hum'+f]<-25,'Must remove 50 Hz hum and harmonics.')
 }
 metrics.humVoice=dB(bin(hum,550),bin(bypass,550))
 check(Math.abs(metrics.humVoice)<.25,'Must keep off-target voice.')
 const input2=source(t=>.04*sin(60,t)+.02*sin(120,t)+.1*sin(600,t))
 const hum60=await play(input2,{dehum:60})
 metrics.hum60=dB(bin(hum60,60),bin(input2.getChannelData(0),60))
 check(metrics.hum60<-30,'Must remove 60 Hz hum.')
 const boomy=source(t=>.29*sin(72,t)+.075*sin(510,t))
 const plosive=await play(boomy,{plosive:21})
 metrics.plosive=dB(bin(plosive,72),.29);metrics.plosiveVoice=dB(bin(plosive,510),.075)
 check(metrics.plosive<-8&&Math.abs(metrics.plosiveVoice)<1.5,'Must remove plosive-band energy selectively.')
 const ring=source(t=>.16*sin(1100,t)+.12*sin(370,t))
 const corrected=await play(ring,{resonance:14,resonanceFrequency:1100})
 metrics.resonance=dB(bin(corrected,1100),.16);metrics.resonanceVoice=dB(bin(corrected,370),.12)
 check(metrics.resonance<-13.8&&Math.abs(metrics.resonanceVoice)<.25,'Must cut targeted resonance.')
 const breath=source(t=>t<1.6?.052*sin(7000,t)+.009*sin(270,t):.23*sin(7000,t)+.069*sin(270,t))
 const breathed=await play(breath,{breath:23})
 metrics.breathQuiet=dB(bin(breathed,7000),.052);metrics.breathBody=dB(bin(breathed,270),.009);metrics.breathLoud=dB(bin(breathed,7000,2,2.7),.23)
 check(metrics.breathQuiet<-5&&Math.abs(metrics.breathBody)<.3&&Math.abs(metrics.breathLoud)<.3,'Must tame weak air without ducking voice body or loud consonants.')
 const tone=source(t=>.72*sin(320,t)),colored=await play(tone,{warmth:100})
 metrics.warmth3rd=bin(colored,960)
 check(metrics.warmth3rd>.025&&bin(colored,320)<.53,'Must add soft saturation harmonics.')
 const hiss=source(t=>.020*sin(1730,t)+(t>.6&&t<2.1?.23*sin(210,t)+.13*sin(420,t):0))
 const processed=source(()=>0),copy=hiss.getChannelData(0).slice()
 check(noiseReduce([copy],rate,0,N,100),'Must learn quiet background.')
 processed.copyToChannel(copy,0)
 const denoised=await play(hiss,{noise:100},processed)
 metrics.noiseDuringVoice=dB(bin(denoised,1730),.020);metrics.noiseVoice=dB(bin(denoised,210),.23)
 check(metrics.noiseDuringVoice<-12&&Math.abs(metrics.noiseVoice)<.3,'Noise print must reduce noise over the voice, not only gaps.')
 check(denoised.length===hiss.length&&denoised.every(Number.isFinite),'Render must retain the exact sample count.')
 result.textContent='PASS: exact bypass, two hum modes, focused plosive and breath reduction, resonance EQ, soft saturation, noise under signal. '+JSON.stringify(metrics)
 result.dataset.status='pass'
}catch(error){result.textContent='FAIL: '+error;result.dataset.status='fail'}
