// Run with npm run dev, then open /tests/signature-audio.html in a Web Audio browser.
import {createLiveTune} from '../src/audio/LiveTune'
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
async function render(slot:FXSlot|null,frequency=1000,duration=.8){
 const ctx=new OfflineAudioContext(2,rate*2,rate)
 const source=ctx.createOscillator(),input=ctx.createGain(),bus=new MixerBus(ctx,ctx.destination)
 source.frequency.value=frequency;input.gain.value=.45
 bus.apply({...defaultStrip(),slots:[slot]},false,120)
 source.connect(input).connect(bus.input);source.start();source.stop(duration)
 return (await ctx.startRendering()).getChannelData(0)
}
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
 'INFERNO detects and targets a sharp monophonic A4':async()=>{
  // Feed the streaming callback deterministic PCM; this does not need a microphone.
  const source=Float32Array.from({length:2048},(_,i)=>.3*Math.sin(i*2*Math.PI*450/rate))
  const node={onaudioprocess:null} as unknown as ScriptProcessorNode
  const ctx={sampleRate:rate,currentTime:0,createScriptProcessor:()=>node} as unknown as BaseAudioContext
  const out=[new Float32Array(2048),new Float32Array(2048)]
  const tune=createLiveTune(ctx)
  tune.update({key:0,minor:false,amount:100,speed:70})
  node.onaudioprocess!({
   inputBuffer:{numberOfChannels:1,getChannelData:()=>source},
   outputBuffer:{getChannelData:(n:number)=>out[n]}
  } as unknown as AudioProcessingEvent)
  const pitch=tune.readout()
  assert(!!pitch&&pitch.target===69&&pitch.correction<-.30&&pitch.correction>-.47,'Expected A4 with approximately -39 cents of correction')
  assert(out[0].some((v,i)=>i>1000&&Number.isFinite(v)&&Math.abs(v-source[i])>.05),'Expected processed PCM instead of dry input')
 },
 'INFERNO deliberately passes through in offline WAV graph':async()=>{
  const [original,offline]=await Promise.all([render(null),render({kind:'tune',enabled:true,amount:100,key:6,minor:true})])
  const before=rms(original,.45,.65),after=rms(offline,.45,.65)
  assert(Math.abs(before-after)<.000001,'Offline correction slot must leave rendered tone unchanged')
 }
}
for(const [name,run] of Object.entries(tests)){
 try{await run();lines.push('PASS '+name)}catch(error){failures++;lines.push('FAIL '+name+' — '+String(error))}
 results.textContent=lines.join('\n')
}
results.textContent+='\n'+(Object.keys(tests).length-failures)+' / '+Object.keys(tests).length+' passed'
document.documentElement.dataset.result=failures?'fail':'pass'
