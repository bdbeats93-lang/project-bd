import {trapBank} from '../src/audio/TrapBank'
import {voice} from '../src/audio/Instruments'
import {decodeExternalSound,externalLibrarySounds} from '../src/audio/ExternalBank'
import {appendVocalChain,vocalChains} from '../src/VocalChainPresets'
import {followProjectTempo,restoreLibraryLoopTempo,syncLibraryLoop} from '../src/audio/LoopTempo'
import {pitchedSampleBuffer,playPitchedSample,preparePitchedSample} from '../src/audio/PitchedSample'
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
const bin=(wave:Float32Array,hz:number,from:number,to:number)=>{
 let sin=0,cos=0
 const start=Math.floor(from*rate),end=Math.floor(to*rate)
 for(let i=start;i<end;i++){const a=i/rate*2*Math.PI*hz;sin+=wave[i]*Math.sin(a);cos+=wave[i]*Math.cos(a)}
 return 2*Math.hypot(sin,cos)/(end-start)
}
async function renderVocalCleanup(slot:FXSlot|null,signal:(i:number)=>number){
 const engine=new AudioEngine(),buffer=new AudioBuffer({length:rate*2,numberOfChannels:1,sampleRate:rate})
 buffer.copyToChannel(Float32Array.from({length:buffer.length},(_,i)=>signal(i/rate)),0)
 engine.setArrangement(true,[],[])
 engine.setAudioClips([{buffer,id:'cleanup-fixture',name:'test',start:0,track:0,offset:0,duration:buffer.duration,gain:1}])
 if(slot)engine.setMix({'vocal-0':{...defaultStrip(),slots:[slot]}})
 return (await engine.renderWav(rate,0)).getChannelData(0)
}
const hard={kind:'tune',enabled:true,amount:100,tune:{retune:0,flex:0,vibrato:0,humanize:0}} as const
const tests:Record<string,()=>Promise<void>>={
 'SILENCE reduces low-level noise between phrases without ducking louder syllables':async()=>{
  const noise=(t:number)=>.004*Math.sin(t*2*Math.PI*900)+.003*Math.sin(t*2*Math.PI*1771)
  const signal=(t:number)=>noise(t)+(t>.62&&t<1.15?.27*Math.sin(t*2*Math.PI*350):0)
  const slot={kind:'noiseGate',enabled:true,amount:50,vocalCleanup:{threshold:-35,range:28,ratio:4,attack:3,release:60}} as const
  const dry=await renderVocalCleanup({...slot,enabled:false},signal),wet=await renderVocalCleanup(slot,signal)
  const quiet=rms(wet,.36,.53)/rms(dry,.36,.53),voice=bin(wet,350,.76,.98)/bin(dry,350,.76,.98)
  assert(quiet<.08&&voice>.96,'Expected >22 dB reduction in gaps and <0.35 dB during voice: '+quiet+' / '+voice)
 },
 'SIBILANCE dynamically attenuates the focused band and preserves body':async()=>{
  const signal=(t:number)=>.21*Math.sin(t*2*Math.PI*440)+(t>.35&&t<.95?.27:.009)*Math.sin(t*2*Math.PI*6500)
  const slot={kind:'deesser',enabled:true,amount:50,vocalCleanup:{threshold:-27,range:12,ratio:7,frequency:6500,width:1.9}} as const
  const dry=await renderVocalCleanup({...slot,enabled:false},signal),wet=await renderVocalCleanup(slot,signal)
  const hiss=bin(wet,6500,.51,.79)/bin(dry,6500,.51,.79),body=bin(wet,440,.51,.79)/bin(dry,440,.51,.79)
  const quiet=bin(wet,6500,1.42,1.67)/bin(dry,6500,1.42,1.67)
  assert(hiss<.4&&body>.96&&quiet>.92,'Expected dynamic sibilance cut, retained body and unchanged quiet band: '+hiss+' / '+body+' / '+quiet)
 },
 'HALO stereo doubler renders its left and right taps with actual independent delays':async()=>{
  const renderImpulse=async(width:number,enabled=true,amount=100)=>{
   const engine=new AudioEngine(),b=new AudioBuffer({length:rate/4,numberOfChannels:1,sampleRate:rate})
   b.getChannelData(0)[2205]=.5
   engine.setArrangement(true,[],[])
   engine.setAudioClips([{buffer:b,id:'double',name:'test',start:0,track:0,offset:0,duration:b.duration,gain:1}])
   engine.setMix({'vocal-0':{...defaultStrip(),slots:[{kind:'vocalDouble',enabled,amount,vocalDouble:{first:14,second:31,width,tone:7000}}]}})
   return engine.renderWav(rate,0,'vocal-0')
  }
  const peakFrame=(w:Float32Array)=>w.reduce((best,n,i)=>Math.abs(n)>Math.abs(w[best])?i:best,0)
  const dry=await renderImpulse(100,false),wide=await renderImpulse(100),center=await renderImpulse(0)
  const d=peakFrame(dry.getChannelData(0)),l=peakFrame(wide.getChannelData(0)),r=peakFrame(wide.getChannelData(1))
  assert(Math.abs((l-d)/rate-.014)<.0015&&Math.abs((r-d)/rate-.031)<.0015,'Expected left/right peaks 14/31 ms after bypass')
  assert(rms(wide.getChannelData(0),l/rate-.001,l/rate+.005)>.0005&&rms(wide.getChannelData(1),l/rate-.001,l/rate+.005)<.00001,'The early left tap should not be present on the hard-panned right')
  const x=center.getChannelData(0),y=center.getChannelData(1)
  assert(x.every((n,i)=>Math.abs(n-y[i])<.00001),'Zero stereo width should give matched left/right waveforms')
 },
 'HALO Playlist automation renders blend, both delays, width and tone into the real WAV path':async()=>{
  const keys=['amount','first','second','width','tone'] as const
  type Key=typeof keys[number]
  const target={amount:84,first:38,second:49,width:19,tone:2800}
  const baseline={amount:27,first:14,second:25,width:86,tone:8800}
  const render=async(key:Key,method:'baseline'|'manual'|'lane')=>{
   const engine=new AudioEngine(),b=new AudioBuffer({length:Math.floor(rate*.7),numberOfChannels:1,sampleRate:rate})
   const data=b.getChannelData(0)
   data[Math.floor(rate*.1)]=.5
   for(let i=Math.floor(rate*.21);i<Math.floor(rate*.55);i++)data[i]=.15*Math.sin(i/rate*2*Math.PI*320)+.16*Math.sin(i/rate*2*Math.PI*5900)
   engine.setBpm(120)
   engine.setArrangement(true,[],[])
   engine.setAudioClips([{buffer:b,id:'double-pan',name:'test',start:2,track:0,offset:0,duration:b.duration,gain:1}])
   const set={...baseline,...(method==='manual'?{[key]:target[key]}:{})}
   engine.setMix({'vocal-0':{...defaultStrip(),slots:[{kind:'vocalDouble',enabled:true,amount:set.amount,vocalDouble:{first:set.first,second:set.second,width:set.width,tone:set.tone}}]}})
   if(method==='lane')engine.setAutomation([{target:'vocal-0',parameter:`slot:0:vocalDouble:${key}`,points:[{step:0,value:target[key]}]}])
   return engine.renderWav(rate,0,'vocal-0')
  }
  for(const key of keys){
   const [base,manual,lane]=await Promise.all([render(key,'baseline'),render(key,'manual'),render(key,'lane')])
   let delta=0,also=0
   for(let c=0;c<2;c++){
    const a=base.getChannelData(c),m=manual.getChannelData(c),l=lane.getChannelData(c)
    for(let i=rate;i<2*rate;i++){delta+=(m[i]-a[i])**2;also+=(l[i]-m[i])**2}
   }
   assert(delta>.000001&&also<delta*.0001,`HALO ${key}: expected automated waveform to match manually edited setting and differ from baseline: ${delta}/${also}`)
  }
 },
 'Vocal preset chains retain manually set slots and will not partially overwrite a full mixer':async()=>{
  const first:FXSlot={kind:'filter',enabled:false,amount:38}
  const chain=vocalChains[2],slots=appendVocalChain([first,null],chain)
  assert(slots?.[0]===first&&slots?.[3]?.kind==='vocalDouble'&&slots?.[5]?.kind==='reverb','Existing filter must be unchanged and preset order kept')
  assert(appendVocalChain(Array.from({length:8},()=>first),chain)===null,'Must not write a partial chain')
 },
 'Trap Atlas synthesizes eight audible, distinct patches and a true sub octave':async()=>{
  const results=[]
  for(const patch of trapBank.filter(p=>!p.subforge&&!p.collection)){
   const ctx=new OfflineAudioContext(2,rate*2,rate)
   voice(ctx,ctx.destination,{...patch.settings,presetId:patch.id},60,.68,90,0)
   const output=await ctx.startRendering(),left=output.getChannelData(0),right=output.getChannelData(1)
   assert(rms(left,.08,.56)>.01,patch.name+' should be audible')
   results.push([rms(left,.08,.23),rms(left,.27,.54),rms(left,.82,1)].map(n=>n.toFixed(5)).join('/'))
   if(patch.id==='glass-sub')assert(Math.abs(frequency(left,.21,.56)-130.8128)<.4,'Sub uses an actual low octave')
   if(patch.group==='Pads')assert(left.some((n,i)=>Math.abs(n-right[i])>.015),'Pad should have stereo differences')
  }
  assert(new Set(results).size===8,'All eight patches must render distinct signals')
 },
 'NIGHTFALL has 36 playable voices with genuinely distinct spectra or dynamics':async()=>{
  const bank=trapBank.filter(p=>p.collection==='NIGHTFALL')
  assert(bank.length===36&&new Set(bank.map(p=>p.id)).size===36&&new Set(bank.map(p=>p.group)).size===7,'36 unique presets across seven families expected')
  const result:{name:string;signal:Float32Array;power:number}[]=[]
  for(const patch of bank){
   const ctx=new OfflineAudioContext(2,rate*2,rate)
   for(const at of [0,.9]){
    const pitch=(patch.transpose?45:60)+(at>0?7:0)
    voice(ctx,ctx.destination,{...patch.settings,presetId:patch.id},pitch,.82,80,at)
   }
   const rendered=await ctx.startRendering(),left=rendered.getChannelData(0),right=rendered.getChannelData(1)
   assert(rms(left,.03,.77)>.009&&rms(left,.96,1.66)>.009,patch.name+' must play both pitches')
   assert(left.every(n=>Number.isFinite(n)&&Math.abs(n)<.65)&&right.every(n=>Number.isFinite(n)&&Math.abs(n)<.65),patch.name+' must have finite samples and headroom')
   if(patch.group==='Pads')assert(left.some((n,i)=>Math.abs(n-right[i])>.015),patch.name+' should have audible stereo width')
   const signal=Float32Array.from({length:Math.floor(rate*1.72/13)},(_,i)=>left[i*13])
   const power=Math.sqrt(signal.reduce((sum,n)=>sum+n*n,0))
   for(const other of result){
    const normalizedCorrelation=Math.abs(signal.reduce((sum,n,i)=>sum+n*other.signal[i],0))/(power*other.power)
    assert(normalizedCorrelation<.996,patch.name+' is too similar to '+other.name)
   }
   result.push({name:patch.name,signal,power})
  }
 },
 'SUBFORGE bass macros change true pitch, tremolo and filtered output tails':async()=>{
  const floor=trapBank.find(p=>p.id==='midnight-floor')!
  const renderBass=async(override:Partial<Parameters<typeof voice>[2]>,duration=.78)=>{
   const ctx=new OfflineAudioContext(2,rate*2,rate)
   voice(ctx,ctx.destination,{...floor.settings,presetId:floor.id,attack:.001,decay:.01,sustain:1,release:.012,drive:0,...override},60,duration,90,0)
   return (await ctx.startRendering()).getChannelData(0)
  }
  const clean=await renderBass({}),octave=await renderBass({bassTune:12})
  assert(Math.abs(frequency(clean,.21,.56)-130.8128)<.4&&Math.abs(frequency(octave,.21,.56)-261.6256)<.8,'Pitch must transpose the actual audio')
  const gated=await renderBass({bassGate:1}),vibrato=await renderBass({bassVibrato:50})
  assert(rms(gated,.141,.161)<rms(gated,.043,.063)*.32,'Gate should rhythmically close between peaks')
  const frequencies=Array.from({length:11},(_,i)=>frequency(vibrato,.2+i*.031,.232+i*.031))
  assert(Math.max(...frequencies)-Math.min(...frequencies)>4,'Vibrato should shift pitch over time')
  const dry=await renderBass({},.07),echo=await renderBass({bassEcho:.65},.07),room=await renderBass({bassRoom:.65},.07)
  assert(rms(dry,.22,.262)<.00001&&rms(echo,.22,.262)>.002,'Echo must make a real delayed repeat')
  assert(rms(room,.10,.177)>.0005,'Room must retain energy beyond the dry clip')
 },
 'SUBFORGE Rack parameter overrides survive voice normalization':async()=>{
  const {channelTrapVoice}=await import('../src/audio/TrapBank')
  const settings=channelTrapVoice('copper-punch',{bassTune:7,bassEcho:.27,bassGate:.31,bassRoom:.23,bassVibrato:18,bassResonance:1.9})
  assert(settings?.bassEcho===.27&&settings.bassVibrato===18&&settings.bassTune===7&&settings.bassResonance===1.9,'Saved Rack voice should restore bass macros')
  assert(trapBank.filter(p=>p.subforge&&!p.collection).length===4,'Four pluggable SUBFORGE voices expected')
 },
 'Piano note volume and pan are independent of velocity and apply in Song WAV stems':async()=>{
  const mono=new AudioBuffer({length:rate,numberOfChannels:1,sampleRate:rate})
  mono.getChannelData(0).set(Float32Array.from({length:rate},(_,i)=>.3*Math.sin(i*2*Math.PI*180/rate)))
  const channels=[
   {id:'sample-note',name:'Sample',sample:mono,volume:100,muted:false,steps:Array(16).fill(false)},
   {id:'synth-note',name:'Synth',instrumentPresetId:'ember-felt',volume:100,muted:false,steps:Array(16).fill(false)}
  ]
  const render=async(id:string,volume?:number,pan?:number,velocity=80)=>{
   const engine=new AudioEngine()
   const notes=[{pitch:60,step:0,length:8,velocity,volume,pan,...(id==='keys'?{}:{channelId:id})}]
   engine.setArrangement(true,[{id:'piano-expr',notes,channels}],[{track:0,bar:0,pattern:'piano-expr'}])
   const wav=await engine.renderWav(rate,0,id)
   return [rms(wav.getChannelData(0),.09,.45),rms(wav.getChannelData(1),.09,.45)]
  }
  for(const id of ['sample-note','synth-note','keys']){
   const base=await render(id),center=await render(id,100,0),cut=await render(id,50,0)
   assert(base[0]>.008&&Math.abs(center[0]-base[0])<.00001&&Math.abs(center[1]-base[1])<.00001,id+' must preserve old center/default volume')
   assert(Math.abs(cut[0]/base[0]-.5)<.055,id+' note volume should actually halve its waveform RMS')
   const left=await render(id,100,-100),right=await render(id,100,100)
   assert(left[0]>.01&&left[1]<.00001&&right[1]>.01&&right[0]<.00001,id+' per-note hard pan should isolate the opposite stereo channel')
   const quiet=await render(id,100,0,40),silent=await render(id,0,0)
   assert(Math.abs(quiet[0]/base[0]-.5)<.055&&silent[0]<.00001,id+' must retain velocity and zero volume')
  }
 },
 'Two Rack synth presets layer in same pattern and route to separate WAV stems':async()=>{
  const engine=new AudioEngine()
  const patterns=[{id:'piano-bass',notes:[{pitch:60,step:0,length:6,velocity:90,channelId:'atlas-piano'},{pitch:48,step:0,length:6,velocity:90,channelId:'atlas-bass'}],channels:[
   {id:'atlas-piano',name:'Ember Felt',instrumentPresetId:'ember-felt',volume:88,muted:false,steps:Array(16).fill(false)},
   {id:'atlas-bass',name:'Glass Sub',instrumentPresetId:'glass-sub',volume:88,muted:false,steps:Array(16).fill(false)},
  ]}]
  engine.setArrangement(true,patterns,[{track:0,bar:0,pattern:'piano-bass'}])
  const mix=await engine.renderWav(rate,0),bass=await engine.renderWav(rate,0,'atlas-bass'),piano=await engine.renderWav(rate,0,'atlas-piano')
  const m=mix.getChannelData(0),a=piano.getChannelData(0),b=bass.getChannelData(0)
  assert(bin(m,261.63,.18,.58)>.015&&bin(m,65.41,.18,.58)>.015,'Both rack patches must be heard simultaneously')
  assert(bin(a,261.63,.18,.58)>bin(a,65.41,.18,.58)*6&&bin(b,65.41,.18,.58)>bin(b,261.63,.18,.58)*6,'Each rack patch must render to its own mixer stem')
 },
 'A Rack envelope override and automation affect only their own rendered stems':async()=>{
  const piano={id:'atlas-piano',name:'Piano',instrumentPresetId:'ember-felt',volume:88,muted:false,steps:Array(16).fill(false)}
  const pad={...piano,id:'atlas-pad',name:'Pad',instrumentPresetId:'cyan-haze'}
  const engine=new AudioEngine()
  const reload=(attack:number)=>{
   const pattern={id:'fixture',channels:[{...piano,instrumentVoice:{attack}},pad],notes:[
    {pitch:60,step:0,length:8,velocity:85,channelId:piano.id},{pitch:63,step:0,length:8,velocity:85,channelId:pad.id},
   ]}
   engine.setArrangement(true,[pattern],[{track:0,bar:0,pattern:'fixture'}])
  }
  const exportStem=async(id:string)=>(await engine.renderWav(rate,0,id)).getChannelData(0)
  reload(.005)
  const before=await exportStem(piano.id),padBefore=await exportStem(pad.id)
  reload(.7)
  const after=await exportStem(piano.id)
  assert(rms(after,.026,.067)<rms(before,.026,.067)*.35,'Saved long attack changes the exported onset')
  engine.setAutomation([{target:piano.id,parameter:'voice:attack',points:[{step:0,value:.005}]}])
  const automated=await exportStem(piano.id),padAfter=await exportStem(pad.id)
  assert(rms(automated,.026,.067)>rms(after,.026,.067)*2.5,'Automated attack must change the Piano stem')
  for(const [start,end] of [[.026,.067],[.12,.25],[.4,.65]]){
   const diff=Math.abs(rms(padAfter,start,end)-rms(padBefore,start,end))
   assert(diff<.001,'Piano changes must not affect the Pad stem, RMS delta '+diff)
  }
 },
 'Rack graph step velocity scales hits in Pattern and Song rendering':async()=>{
  const sample=new AudioBuffer({length:4000,sampleRate:rate,numberOfChannels:1})
  sample.getChannelData(0).fill(.25)
  const engine=new AudioEngine()
  engine.setBpm(120)
  const peak=async(song:boolean,velocity:number)=>{
   const channel={id:'graph',name:'Graph fixture',volume:100,muted:false,sample,steps:[true,true],stepVelocity:[100,velocity]}
   engine.setChannels([channel])
   engine.setArrangement(song,[{id:'p',channels:[channel],notes:[]}],[{track:0,bar:0,pattern:'p'}])
   const rendered=(await engine.renderWav(rate,0)).getChannelData(0)
   return rendered.subarray(Math.round(.145*rate),Math.round(.205*rate)).reduce((max,n)=>Math.max(max,Math.abs(n)),0)
  }
  for(const song of [false,true]){
   const full=await peak(song,100),soft=await peak(song,25)
   assert(full>.02&&Math.abs(soft/full-.25)<.018,'Velocity must change actual gain: '+full+' vs '+soft)
  }
 },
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
 'Pattern fractional move, scaled repeat placement, trim and mute affect the actual song WAV':async()=>{
  const e=new AudioEngine(),b=new AudioBuffer({length:Math.round(rate*.4),numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length:b.length},(_,i)=>.3*Math.sin(i*2*Math.PI*440/rate)))
  const drums={id:'pitched',name:'Test PCM',sample:b,volume:90,muted:false,steps:Array(16).fill(false) as boolean[]}
  const p={id:'p1',channels:[drums],notes:[{pitch:60,step:0,length:1,velocity:85,channelId:'pitched'},{pitch:72,step:4,length:2,velocity:85,channelId:'pitched'}]}
  e.setBpm(120)
  // 0.3 beats of fractional displacement. Source beat 1 is trimmed to timeline start and played at half speed in the arrangement (note pitch unchanged).
  e.setArrangement(true,[p],[{id:'moved',bar:0,track:0,pattern:p.id,startBeat:.3,trimBeats:1,lengthBeats:3,stretchRate:.5}])
  const x=(await e.renderWav(rate,0)).getChannelData(0)
  assert(rms(x,0,.09)<.00001&&rms(x,.19,.28)>.015&&Math.abs(frequency(x,.19,.28)-880)<3,'Expected actual 880 Hz sample only after the fractional onset; the lower pre-trim note must be absent')
  e.setArrangement(true,[p],[{id:'muted',bar:0,track:0,pattern:p.id,startBeat:.3,muted:true}])
  assert(rms((await e.renderWav(rate,0)).getChannelData(0),.19,.28)<.00001,'The muted pattern must be silent')
 },
 'Library tempo lock keeps beats and source crop unchanged when project BPM changes':async()=>{
  const buffer=new AudioBuffer({length:rate*4,numberOfChannels:1,sampleRate:rate})
  buffer.getChannelData(0).set(Float32Array.from({length:rate*4},(_,i)=>.3*Math.sin(i*2*Math.PI*440/rate)))
  const original={id:'locked',name:'test',start:2.5,track:1,offset:.4,duration:2.4,sourceBpm:100,region:'playlist',gain:1,buffer} as const
  const fitted=syncLibraryLoop(original,120)
  const moved=followProjectTempo(fitted,150)
  assert(fitted.syncTempoBpm===120&&fitted.preservePitch===true&&Math.abs(fitted.duration*120/60-4)<1e-9,'Fit at original musical length')
  assert(moved.syncTempoBpm===150&&moved.start===2.5&&moved.offset===.4&&moved.buffer===buffer&&Math.abs(moved.duration*150/60-4)<1e-9,'Tempo change must keep beat placement, length, and source crop')
  const e=new AudioEngine();e.setBpm(150);e.setArrangement(true,[],[]);e.setAudioClips([moved])
  const x=(await e.renderWav(rate,0)).getChannelData(0)
  assert(rms(x,.75,.9)<.00001&&rms(x,1.3,1.65)>.03&&Math.abs(frequency(x,1.3,1.65)-440)<2,'Synced WAV must remain in tune and enter at its new beat time')
  const reset=restoreLibraryLoopTempo(moved)
  assert(reset.syncTempoBpm===undefined&&reset.playbackRate===1&&Math.abs(reset.duration-2.4)<1e-9&&followProjectTempo(reset,90)===reset,'Original tempo permanently detaches the BPM lock')
  const noTempo={...original,sourceBpm:undefined}
  assert(syncLibraryLoop(noTempo,120)===noTempo,'Do not guess tempo for one-shots or imported files')
 },
 'Keep Pitch preserves actual pitch while stretching and shortening a Playlist clip':async()=>{
  const e=new AudioEngine(),buffer=new AudioBuffer({length:rate*2,numberOfChannels:1,sampleRate:rate})
  buffer.getChannelData(0).set(Float32Array.from({length:rate*2},(_,i)=>.3*Math.sin(i*2*Math.PI*440/rate)))
  const c={id:'pitch-test',name:'reference sine',buffer,start:1,track:1,offset:.12,duration:1.55,playbackRate:.5,gain:1,region:'playlist',preservePitch:true} as const
  e.setBpm(120)
  e.setArrangement(true,[],[])
  e.setAudioClips([c])
  const keep=(await e.renderWav(rate,0)).getChannelData(0)
  assert(Math.abs(frequency(keep,.9,1.8)-440)<2&&rms(keep,.38,.45)<.00001&&rms(keep,1.5,1.85)>.04,'Expected audible 440 Hz in the lengthened clip only')
  e.setAudioClips([{...c,duration:.64,playbackRate:1.8}])
  const fast=(await e.renderWav(rate,.3)).getChannelData(0)
  assert(Math.abs(frequency(fast,.75,1.02)-440)<2&&rms(fast,1.3,1.4)<.00001,'Expected 440 Hz then silence after the shortened clip')
  e.setAudioClips([{...c,preservePitch:false}])
  const rateLinked=(await e.renderWav(rate,0)).getChannelData(0)
  assert(Math.abs(frequency(rateLinked,.9,1.8)-220)<1,'Speed + Pitch must still reproduce 220 Hz')
 },
 'Keep Pitch retains multiple tones and stereo phase in stretched audio':async()=>{
  const e=new AudioEngine(),buffer=new AudioBuffer({length:rate,numberOfChannels:2,sampleRate:rate})
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
  for(let i=0;i<rate;i++){left[i]=.21*Math.sin(i*2*Math.PI*330/rate)+.16*Math.sin(i*2*Math.PI*660/rate);right[i]=-left[i]}
  e.setBpm(120);e.setArrangement(true,[],[])
  e.setAudioClips([{id:'stereo',name:'test',buffer,start:0,track:0,offset:0,duration:1.6,playbackRate:.625,gain:1,region:'playlist',preservePitch:true}])
  const b=await e.renderWav(rate,0),x=b.getChannelData(0),y=b.getChannelData(1)
  const power=(hz:number)=>{let ix=0,iy=0;for(let i=22050;i<44100;i++){ix+=x[i]*Math.cos(i*2*Math.PI*hz/rate);iy+=x[i]*Math.sin(i*2*Math.PI*hz/rate)}return Math.hypot(ix,iy)}
  const one=power(330),two=power(660)
  assert(one>200&&two>120&&power(206)<one*.25,'Expected both original spectral peaks, not the resampled fundamental')
  let residual=0;for(let i=22050;i<44100;i++)residual+=(x[i]+y[i])**2
  assert(residual/22050<.0000001,'L/R should retain precise phase opposition')
 },
 'Stretched Playlist audio keeps timeline placement, uses the selected rate and can be muted':async()=>{
  const e=new AudioEngine(),b=new AudioBuffer({length:rate,numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length:rate},(_,i)=>.25*Math.sin(i*2*Math.PI*440/rate)))
  const c={id:'stretched',name:'test',buffer:b,start:2.5,track:1,offset:.1,duration:1.55,playbackRate:.5,gain:1,region:'playlist'} as const
  e.setBpm(120);e.setArrangement(true,[],[]);e.setAudioClips([c])
  const x=(await e.renderWav(rate,0)).getChannelData(0)
  assert(rms(x,.9,1.15)<.00001&&rms(x,2.4,2.6)>.025&&Math.abs(frequency(x,2.4,2.6)-220)<.3,'Expected sustained slowed PCM at the correct onset')
  e.setAudioClips([{...c,muted:true}])
  assert(rms((await e.renderWav(rate,0)).getChannelData(0),2.4,2.6)<.00001,'The muted sample must be silent')
 },
 'Fractional Playlist Snap position is honored in the rendered waveform':async()=>{
  const e=new AudioEngine(),b=new AudioBuffer({length:rate/2,numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length:rate/2},(_,i)=>.3*Math.sin(i*2*Math.PI*523.25/rate)))
  e.setBpm(120)
  e.setArrangement(true,[],[])
  e.setAudioClips([{buffer:b,id:'fractional',name:'test',start:5.5,track:2,offset:0,duration:.4,gain:1,region:'playlist'}])
  const x=(await e.renderWav(rate,0)).getChannelData(0)
  assert(rms(x,2.52,2.70)<.00001&&rms(x,2.79,2.98)>.035&&Math.abs(frequency(x,2.8,2.96)-523.25)<.2,'Expected real audio at 2.75 seconds (5½ beats at 120 BPM)')
 },
 'Imported samples transpose chromatically and render simultaneous chord tones':async()=>{
  const ctx=new OfflineAudioContext(1,rate*2,rate),b=ctx.createBuffer(1,rate,rate)
  b.copyToChannel(Float32Array.from({length:rate},(_,i)=>.3*Math.sin(i/rate*2*Math.PI*261.625565)),0)
  const ch={name:'Imported sample',volume:100,muted:false,sample:b,sampleRootPitch:60}
  playPitchedSample(ctx,ctx.destination,b,ch,72,.25,90,.05)
  playPitchedSample(ctx,ctx.destination,b,ch,60,.4,90,.5)
  playPitchedSample(ctx,ctx.destination,b,ch,67,.4,90,.5)
  const d=(await ctx.startRendering()).getChannelData(0)
  assert(Math.abs(frequency(d,.11,.25)-523.25)<1,'Expected octave-shifted sample near 523 Hz')
  assert(bin(d,261.625565,.56,.77)>.16&&bin(d,392,.56,.77)>.16,'Both chord tones should be heard simultaneously')
  assert(rms(d,.32,.45)<.00001,'The note should stop after its Piano Roll length')
 },
 'Source trim, optional hold and mute affect actual sample PCM':async()=>{
  const ctx=new OfflineAudioContext(1,rate*2,rate),b=ctx.createBuffer(1,rate,rate)
  b.copyToChannel(Float32Array.from({length:rate},(_,i)=>.27*Math.sin(i/rate*2*Math.PI*(i<rate*.25?410:810))),0)
  const ch={name:'Trim sample',volume:100,muted:false,sampleRootPitch:60,sampleStart:.25,sampleEnd:.39}
  playPitchedSample(ctx,ctx.destination,b,ch,60,.4,90,0)
  playPitchedSample(ctx,ctx.destination,b,{...ch,sampleLoop:true},60,.39,90,.5)
  playPitchedSample(ctx,ctx.destination,b,{...ch,muted:true},60,.4,90,1.1)
  const d=(await ctx.startRendering()).getChannelData(0)
  assert(Math.abs(frequency(d,.025,.115)-810)<1,'Source crop should skip the initial 410 Hz segment')
  assert(rms(d,.2,.39)<.00001&&rms(d,.74,.84)>.08,'Only looped sample may sustain beyond the trimmed source')
  assert(rms(d,1.15,1.45)<.00001,'Muted channel must not emit PCM')
 },
 'Factory drums use their original synthesized PCM in pitched note playback':async()=>{
  const ch={name:'Kick',volume:100,muted:false}
  await preparePitchedSample(ch)
  const b=pitchedSampleBuffer(ch)
  assert(!!b&&b===await factorySample('Kick'),'Expected the materialized factory Kick source')
  const ctx=new OfflineAudioContext(1,rate,rate)
  playPitchedSample(ctx,ctx.destination,b!,ch,67,.2,80,.15)
  const d=(await ctx.startRendering()).getChannelData(0)
  assert(rms(d,.165,.22)>.03&&rms(d,.42,.55)<.00001,'Pitched factory hit should sound, then stop')
 },
 'Curated downloads decode with correct loop lengths and usable headroom':async()=>{
  const ctx=new OfflineAudioContext(2,1,44100)
  assert(externalLibrarySounds.filter(entry=>entry.bpm).length===8&&externalLibrarySounds.filter(entry=>!entry.bpm).length===12,'Expected eight recorded/curated loops and twelve one-shots, including Studio Vault')
  for(const entry of externalLibrarySounds){
   const b=await decodeExternalSound(entry,async file=>ctx.decodeAudioData(await file.arrayBuffer()))
   if(entry.bpm&&entry.bars)assert(Math.abs(b.duration-entry.bars*4*60/entry.bpm)<=1/b.sampleRate,entry.name+' beats do not match')
   const x=b.getChannelData(0);let peak=0;for(let i=0;i<x.length;i++){assert(Number.isFinite(x[i]),entry.name+' invalid PCM');peak=Math.max(peak,Math.abs(x[i]))}
   assert(peak>.02&&peak<1.005,entry.name+' silence or clipped')
  }
 },
 'Factory sounds can be materialized as audible PCM':async()=>{
  assert(await factorySample('Kik')===await factorySample('Kick'),'Kik must retain the kick voice')
  assert(await factorySample('Hit')===await factorySample('Hi-Hat'),'Hit must retain the hi-hat voice')
  for(const name of ['Kick','Snare','Clap','Hi-Hat','808','Kik','Hit']){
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
 'Audio clip inspection effects and pan change the actual WAV without changing source PCM':async()=>{
  const buffer=new AudioBuffer({length:rate,numberOfChannels:2,sampleRate:rate})
  for(let i=0;i<rate;i++){
   buffer.getChannelData(0)[i]=.06+.13*Math.sin(2*Math.PI*180*i/rate)
   buffer.getChannelData(1)[i]=.03+.23*Math.sin(2*Math.PI*390*i/rate)
  }
  const render=async(sampleEffects?:import('../src/audio/ClipEffects').ClipSampleEffects,pan?:number)=>{
   const engine=new AudioEngine()
   engine.setArrangement(true,[],[])
   engine.setAudioClips([{buffer,id:'inspect-fx',name:'test',start:0,track:0,offset:0,duration:1,gain:1,region:'playlist',sampleEffects,pan}])
   return engine.renderWav(rate,0,'playlist-0')
  }
  const dry=await render(),swap=await render({swapStereo:true}),pol=await render({reversePolarity:true})
  const left=dry.getChannelData(0),right=dry.getChannelData(1),sl=swap.getChannelData(0),p=pol.getChannelData(0)
  assert(bin(sl,390,.15,.7)>bin(sl,180,.15,.7)*18&&bin(left,180,.15,.7)>bin(left,390,.15,.7)*18,'Stereo channel swap should exchange the original frequencies')
  assert(Math.abs(p[8000]+left[8000])<.001&&Math.abs(left[8000])>.01,'Polarity reverse should invert the source samples')
  const dc=await render({removeDC:true}),normal=await render({normalize:true}),hard=await render(undefined,-100)
  const mean=(w:Float32Array)=>w.slice(rate/10,rate*9/10).reduce((sum,v)=>sum+v,0)/(rate*.8)
  assert(Math.abs(mean(dc.getChannelData(0)))<.001&&mean(left)>.01,'DC removal should remove mean offset in the stem')
  assert(rms(normal.getChannelData(1),.2,.7)>rms(right,.2,.7)*2.5,'Normalization should raise a quiet source')
  assert(rms(hard.getChannelData(0),.2,.7)>.05&&rms(hard.getChannelData(1),.2,.7)<.00001,'Hard left pan should be audible only on the left')
  assert(Math.abs(buffer.getChannelData(0)[0]-.06)<1e-6&&Math.abs(buffer.getChannelData(1)[0]-.03)<1e-6,'Editing must not modify the source PCM')
 },
 'Playlist master and insert automation change actual WAV amplitude':async()=>{
  const length=rate*4,b=new AudioBuffer({length,numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length},(_,i)=>.2*Math.sin(i*2*Math.PI*330/rate)))
  const e=new AudioEngine()
  e.setBpm(120);e.setArrangement(true,[],[])
  e.setAudioClips([{buffer:b,id:'autotest',name:'test',start:0,track:0,offset:0,duration:4,gain:1,region:'playlist'}])
  e.setMix({'playlist-0':{...defaultStrip(),slots:[{kind:'gain',enabled:true,amount:50}]}})
  // The master fades up during bar 1, then the insert fades down during bar 2.
  e.setAutomation([{target:'master',parameter:'output',points:[{step:0,value:15},{step:12,value:100}]},{target:'playlist-0',parameter:'slot:0:gain:amount',points:[{step:16,value:80},{step:30,value:0}]}])
  const x=(await e.renderWav(rate,0)).getChannelData(0)
  assert(rms(x,1.45,1.7)>rms(x,.17,.4)*2,'Master automation did not move gain')
  assert(rms(x,3.55,3.8)<rms(x,2.1,2.3)*.35,'Insert automation did not move gain')
 },
 'Vocal sent to Playlist retains its source vocal insert and does not play twice':async()=>{
  const b=new AudioBuffer({length:rate,numberOfChannels:1,sampleRate:rate})
  b.getChannelData(0).set(Float32Array.from({length:rate},(_,i)=>.2*Math.sin(i*2*Math.PI*440/rate)))
  const e=new AudioEngine(),c={buffer:b,id:'vocal-routed',name:'test',start:0,track:0,offset:0,duration:.85,gain:1}
  e.setArrangement(true,[],[])
  e.setMix({'vocal-0':{...defaultStrip(),slots:[{kind:'gain',enabled:true,amount:20}]}})
  e.setAudioClips([c]);const before=rms((await e.renderWav(rate,0)).getChannelData(0),.35,.65)
  e.setAudioClips([{...c,track:4,region:'playlist',vocalSource:0}])
  const after=rms((await e.renderWav(rate,0)).getChannelData(0),.35,.65)
  const vocalStem=rms((await e.renderWav(rate,0,'vocals')).getChannelData(0),.35,.65)
  const laneStem=rms((await e.renderWav(rate,0,'playlist-4')).getChannelData(0),.35,.65)
  assert(before>.015&&Math.abs(before-after)<.00001&&Math.abs(after-vocalStem)<.00001&&laneStem<.00001,'The transferred voice must play on its original route only')
 },
 'MIDI routes pitched notes and velocity-sensitive steps to the receiving stem':async()=>{
  const engine=new AudioEngine(),b=new AudioBuffer({length:Math.round(rate*.2),sampleRate:rate,numberOfChannels:1})
  b.getChannelData(0).set(Float32Array.from({length:b.length},(_,i)=>.18*Math.sin(i/rate*440*2*Math.PI)))
  const common={name:'Route fixture',volume:100,muted:false,sample:b,steps:Array<boolean>(16).fill(false)}
  const source={...common,id:'A',steps:[true,...Array<boolean>(15).fill(false)],stepVelocity:[45]}
  const notes=[{pitch:62,step:4,length:2,velocity:68,channelId:'A'}]
  engine.setBpm(120)
  for(const song of [false,true])for(const routed of [false,true]){
   const channels=[source,{...common,id:'B',midiReceiveFrom:routed?'A':undefined},{...common,id:'C',midiReceiveFrom:'B'}]
   engine.setChannels(channels);engine.setNotes(notes)
   engine.setArrangement(song,[{id:'p',channels,notes}],[{track:0,bar:0,pattern:'p'}])
   const pcm=(await engine.renderWav(rate,0,'C')).getChannelData(0)
   assert((rms(pcm,.025,.095)>.01)===routed && (rms(pcm,.53,.61)>.01)===routed,
    'Receiver must reproduce both input types only when connected · mode '+(song?'Song':'Pattern'))
  }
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
