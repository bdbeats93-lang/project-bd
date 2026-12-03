// Run with npm run dev, then open /tests/signature-audio.html in a Web Audio browser.
import {prepareInferno} from '../src/audio/LiveTune'
import {AudioEngine} from '../src/audio/AudioEngine'
import {factorySample} from '../src/audio/FactorySamples'
import {MixerBus, defaultEQ, defaultStrip, type FXSlot} from '../src/audio/Mixer'
const results=document.querySelector<HTMLPreElement>('#results')!
const lines:string[]=[]
let failures=0
function assert(condition:boolean,reason:string){if(!condition)throw new Error(reason)}
const rate=44100
const rms=(wave:Float32Array,from:number,to:number)=>{
 const n=Math.floor((to-from)*rate),start=Math.floor(from*rate)
 let sum=0;for(let i=0;i<n;i++)sum+=wave[start+i]**2
 return Math.sqrt(sum/n)
}
async function render(slot:FXSlot|null,frequency=1000,duration=.8,legacyDrive?:number){
 const ctx=new OfflineAudioContext(2,rate*2,rate)
 if(slot?.kind==='tune')await prepareInferno(ctx)
 const source=ctx.createOscillator(),input=ctx.createGain(),bus=new MixerBus(ctx,ctx.destination)
 source.frequency.value=frequency;input.gain.value=.45
 bus.apply({...defaultStrip(),slots:[slot]},false,120)
 source.connect(input)
 if(legacyDrive===undefined)input.connect(bus.input)
 else{
  // Original pre-R14 drive curve, wired directly to the mixer's input.
  const shaper=ctx.createWaveShaper(),k=1+legacyDrive*.15
  shaper.curve=Float32Array.from({length:1024},(_,i)=>Math.tanh(k*(2*i/1023-1))/Math.tanh(k))
  input.connect(shaper).connect(bus.input)
 }
 source.start();source.stop(duration)
 return (await ctx.startRendering()).getChannelData(0)
}
const frequency=(x:Float32Array,from:number,to:number)=>{
 const crossings:number[]=[]
 for(let i=Math.ceil(from*rate);i<to*rate;i++)if(x[i]>0&&x[i-1]<=0)crossings.push(i-x[i]/(x[i]-x[i-1]))
 return (crossings.length-1)*rate/(crossings.at(-1)!-crossings[0])
}
const hard={kind:'tune',enabled:true,amount:100,tune:{retune:0,flex:0,vibrato:0,humanize:0}} as const
const tests:Record<string,()=>Promise<void>>={
 'TITAN makeup gain changes actual rendered signal':async()=>{
  const base={kind:'compressor',enabled:true,amount:50,ratio:1} as const
  const [clean,boost]=await Promise.all([render(base),render({...base,makeup:6})])
  const multiplier=rms(boost,.45,.65)/rms(clean,.45,.65)
  assert(multiplier>1.92&&multiplier<2.06,'Expected approximately +6 dB')
 },
 'TITAN ratio suppresses hot input with heavy threshold':async()=>{
  const base={kind:'compressor',enabled:true,amount:50,threshold:-36,attack:2,knee:0} as const
  const [clean,compressed]=await Promise.all([render({...base,ratio:1}),render({...base,ratio:12})])
  assert(rms(compressed,.45,.65)<rms(clean,.45,.65)*.63,'Expected at least 4 dB of steady-state attenuation')
 },
 'CHRONOS eighth-note echoes repeat at 120 BPM':async()=>{
  const wave=await render({kind:'delay',enabled:true,amount:100,division:.5,feedback:55},1000,.04)
  assert(rms(wave,.1,.2)<.002,'100% wet must not emit immediate signal')
  assert(rms(wave,.255,.28)>.05&&rms(wave,.51,.53)>.02,'Expected echoes at 250 ms and 500 ms')
 },
 'ETERNITY decay control changes the actual late audio tail':async()=>{
  const base={kind:'reverb',enabled:true,amount:100,preDelay:40,damping:12000} as const
  const [short,long]=await Promise.all([render({...base,decay:.15},600,.04),render({...base,decay:1.6},600,.04)])
  assert(rms(short,.35,.55)<.00001&&rms(long,.35,.55)>.0001,'Expected a tail only with the longer impulse')
 },
 'SPECTRUM applies an insert-specific parametric cut':async()=>{
  const bands=defaultEQ();bands[2].gain=-15
  const [bypass,cut]=await Promise.all([render({kind:'eq',enabled:false,amount:50,bands}),render({kind:'eq',enabled:true,amount:50,bands})])
  assert(rms(cut,.45,.65)<rms(bypass,.45,.65)*.24,'Expected 15 dB cut at 1 kHz')
 },
 'INFERNO actually retunes a sharp A4 to 440 Hz':async()=>{
  for(const [input,target] of [[450,440],[214,220],[110,110]]){
   const wave=await render(hard,input,1.3)
   const f=frequency(wave,.42,1.13)
   assert(Math.abs(f-target)<1.9,'Expected '+target+'Hz; rendered '+f.toFixed(2)+'Hz')
   assert(rms(wave,.5,1.1)>.15,'Must retain a strong, audible signal')
  }
 },
 'INFERNO respects custom targets and a fine tuning offset':async()=>{
  const wave=await render({...hard,tune:{...hard.tune,scale:'custom',notes:1<<8,fine:20}},220,1.4)
  const expected=220*2**(-.8/12),f=frequency(wave,.48,1.25)
  assert(Math.abs(f-expected)<1.3,'Expected '+expected.toFixed(2)+'Hz; rendered '+f.toFixed(2)+'Hz')
 },
 'INFERNO Humanize relaxes correction on sustained notes':async()=>{
  const tuned=await render({...hard,tune:{...hard.tune,humanize:100}},450,1.7)
  const early=frequency(tuned,.1,.25),late=frequency(tuned,.95,1.55)
  assert(late>447&&late>early+3,'Expected humanized pitch nearer original: '+early+' vs '+late)
 },
 'INFERNO Flex preserves small tuning variations':async()=>{
  const wave=await render({...hard,tune:{...hard.tune,flex:20}},443,1.35)
  const f=frequency(wave,.42,1.14)
  assert(Math.abs(f-443)<.2,'Expected 443 Hz to stay inside the Flex tolerance; got '+f)
 },
 'INFERNO vibrato mode preserves some natural pitch variation':async()=>{
  const modulation=async(vibrato:number)=>{
   const ctx=new OfflineAudioContext(2,rate*2,rate);await prepareInferno(ctx)
   const source=ctx.createOscillator(),lfo=ctx.createOscillator(),depth=ctx.createGain(),amp=ctx.createGain(),bus=new MixerBus(ctx,ctx.destination)
   bus.apply({...defaultStrip(),slots:[{...hard,tune:{...hard.tune,retune:5,vibrato}}]},false,120)
   source.frequency.value=445;lfo.frequency.value=5;depth.gain.value=5;amp.gain.value=.35
   lfo.connect(depth).connect(source.frequency);source.connect(amp).connect(bus.input);source.start();lfo.start()
   const x=(await ctx.startRendering()).getChannelData(0)
   const local=Array.from({length:28},(_,i)=>frequency(x,.6+i*.035,.625+i*.035))
   return Math.max(...local)-Math.min(...local)
  }
  const natural=await modulation(100),tight=await modulation(0)
  assert(natural>tight+1.5,'Expected greater variation, got '+natural+' vs '+tight)
 },
 'INFERNO bypass and empty note mask retain the dry pitch':async()=>{
  for(const slot of [{...hard,enabled:false},{...hard,amount:0},{...hard,tune:{...hard.tune,scale:'custom',notes:0}}] as FXSlot[]){
   const wave=await render(slot,450,1.3),f=frequency(wave,.45,1.15)
   assert(Math.abs(f-450)<.15,'Expected dry 450 Hz')
  }
 },
  'VOLCANO legacy projects retain the original saturation':async()=>{
  const base={kind:'drive',enabled:true,amount:50} as const
  const legacy=await render(null,1000,.8,50),explicit=await render(base)
  assert(Math.abs(rms(legacy,.4,.6)-rms(explicit,.4,.6))<.0004,'Unconfigured VOLCANO should match the pre-R14 drive curve')
 },
 'VOLCANO blends dry signal and its Punch mode differs from Classic':async()=>{
  const base={kind:'drive',enabled:true,amount:80} as const
  const [off,dry,classic,punch]=await Promise.all([
   render(null),render({...base,beatDrive:{mode:'grit',mix:0,tone:900,output:0}}),render(base),
   render({...base,beatDrive:{mode:'punch',mix:100,tone:20000,output:0}})
  ])
  assert(Math.abs(rms(off,.4,.6)-rms(dry,.4,.6))<.0004,'Zero blend should be dry')
  assert(rms(classic,.4,.6)>rms(punch,.4,.6)*1.5,'MODE should change the audio')
 },
 'VOLCANO tone and output are applied to the rendered audio':async()=>{
  const base={kind:'drive',enabled:true,amount:65} as const
  const [bright,dark,quieter]=await Promise.all([
   render({...base,beatDrive:{mode:'grit',mix:100,tone:20000,output:0}},3000),
   render({...base,beatDrive:{mode:'grit',mix:100,tone:400,output:0}},3000),
   render({...base,beatDrive:{mode:'grit',mix:100,tone:20000,output:-6}},3000)
  ])
  assert(rms(dark,.4,.6)<rms(bright,.4,.6)*.12,'Tone should remove high frequency content')
  const ratio=rms(quieter,.4,.6)/rms(bright,.4,.6)
  assert(ratio>.48&&ratio<.53,'Expected -6 dB output adjustment')
 },
 'Factory sounds can be materialized as audible PCM':async()=>{
  for(const name of ['Kick','Snare','Clap','Hi-Hat','808']){
   const b=await factorySample(name),x=b.getChannelData(0)
   assert(b.sampleRate===rate&&b.duration>.05&&x.every(Number.isFinite)&&rms(x,.005,.05)>.003,name+' was silent or unusable')
  }
 },
 'Playlist audio is scheduled at its bar and isolated to its own stem':async()=>{
  const e=new AudioEngine(),b=new AudioBuffer({length:rate/2,numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length:rate/2},(_,i)=>.3*Math.sin(i*2*Math.PI*440/rate)))
  e.setBpm(120)
  e.setArrangement(true,[],[])
  e.setAudioClips([{buffer:b,id:'playlist-a',name:'test',start:4,track:6,offset:0,duration:.4,gain:1,region:'playlist'}])
  const [mix,lane,vocal]=await Promise.all([e.renderWav(rate,0),e.renderWav(rate,0,'playlist-6'),e.renderWav(rate,0,'vocals')])
  for(const result of [mix,lane]){
   const x=result.getChannelData(0)
   assert(rms(x,1.3,1.6)<.00001&&rms(x,2.1,2.3)>.02&&Math.abs(frequency(x,2.1,2.3)-440)<.2,'Expected 440 Hz only in the second bar')
  }
  assert(rms(vocal.getChannelData(0),2.1,2.3)<.00001,'Vocal stem must not include the Playlist sample')
 },
 'INFERNO is rendered by the actual project WAV export path':async()=>{
  const buffer=new AudioBuffer({length:rate*2,numberOfChannels:1,sampleRate:rate})
  buffer.getChannelData(0).set(Float32Array.from({length:rate*2},(_,i)=>.3*Math.sin(i*2*Math.PI*450/rate)))
  const engine=new AudioEngine()
  engine.setArrangement(true,[],[])
  engine.setAudioClips([{buffer,id:'vocal-fixture',name:'test',start:0,track:0,offset:0,duration:1.55,gain:1}])
  engine.setMix({'vocal-0':{...defaultStrip(),slots:[hard]}})
  const rendered=await engine.renderWav(rate,.15)
  const f=frequency(rendered.getChannelData(0),.45,1.2)
  assert(Math.abs(f-440)<1.5,'Expected exported pitch 440Hz, got '+f.toFixed(2))
 }

}
for(const [name,run] of Object.entries(tests)){
 try{await run();lines.push('PASS '+name)}catch(error){failures++;lines.push('FAIL '+name+' — '+String(error))}
 results.textContent=lines.join('\n')
}
results.textContent+='\n'+(Object.keys(tests).length-failures)+' / '+Object.keys(tests).length+' passed'
document.documentElement.dataset.result=failures?'fail':'pass'
