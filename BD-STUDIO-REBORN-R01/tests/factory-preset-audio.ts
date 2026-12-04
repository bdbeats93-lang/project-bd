import {effectBanks,factoryEffects} from '../src/factory/EffectBanks'
import {eqProBank} from '../src/factory/EqProBank'
import {MixerBus,defaultStrip,type FXSlot,type EQBand} from '../src/audio/Mixer'
import {prepareInferno} from '../src/audio/LiveTune'
import {prepareVocalCleanup,isVocalCleanup} from '../src/audio/VocalCleanup'
const status=document.querySelector<HTMLPreElement>('#results')!
const log:string[]=[]
let failures=0
const check=(condition:unknown,message:string)=>{if(!condition)throw Error(message)}
const rate=44100
async function render(slot?:FXSlot,bands?:EQBand[]){
 const ctx=new OfflineAudioContext(2,rate*2,rate)
 if(slot?.kind==='tune')await prepareInferno(ctx)
 if(slot&&isVocalCleanup(slot.kind))await prepareVocalCleanup(ctx)
 const bus=new MixerBus(ctx,ctx.destination),source=ctx.createBufferSource(),expanded=slot?.kind.startsWith('inferno')===true,buffer=ctx.createBuffer(expanded?2:1,rate*2,rate)
 const frames=buffer.getChannelData(0),phase=(hz:number,t:number)=>Math.sin(2*Math.PI*hz*t)
 for(let i=0;i<frames.length;i++){
  const t=i/rate
  frames[i]=t<.24?.002*phase(370,t)+.004*phase(930,t):
    t<.97?.24*phase(272.4,t):t<1.38?.15*phase(96,t)+.24*phase(6300,t)+.18*phase(1320,t):0
 }
 if(expanded){
  const right=buffer.getChannelData(1)
  for(let i=0;i<frames.length;i++){
   const t=i/rate,side=t>.3&&t<1.38?.095*phase(61,t)+.065*phase(660,t):0
   right[i]=frames[i]*.72-side;frames[i]+=side
  }
 }
 source.buffer=buffer
 bus.apply({...defaultStrip(),slots:slot?[slot]:undefined,eq:bands},false,124)
 source.connect(bus.input);source.start()
 const audio=await ctx.startRendering()
 return [audio.getChannelData(0),audio.getChannelData(1)] as const
}
function difference(a:readonly Float32Array[],b:readonly Float32Array[]){
 let energy=0,base=0
 for(let c=0;c<2;c++)for(let i=0;i<a[c].length;i++){
  const n=a[c][i],m=b[c][i]
  if(!Number.isFinite(n))throw Error('Non-finite PCM')
  base+=m*m;energy+=(n-m)**2
 }
 return Math.sqrt(energy/Math.max(1e-12,base))
}
const checkXY=(x:unknown,path:string)=>{
 if(typeof x==='number')check(Number.isFinite(x),path+' is not finite')
 if(x&&typeof x==='object')for(const [k,v] of Object.entries(x))checkXY(v,path+'.'+k)
}
async function run(){
 const dry=await render()
 for(const kind of factoryEffects){
  try{
   const bank=effectBanks[kind]
   const expanded=kind.startsWith('inferno')
   check(expanded?bank.length>=2:bank.length===24,kind+' count')
   check(new Set(bank.map(p=>p.name.toLowerCase())).size===bank.length,kind+' names')
   check(new Set(bank.map(p=>JSON.stringify(p.slot))).size===bank.length,kind+' settings')
   if(!expanded)check(new Set(bank.map(p=>p.category)).size>=3,kind+' categories')
   for(const p of bank){
    check(p.name&&p.category&&p.description,p.name+' missing display data')
    check(p.slot.kind===kind&&p.slot.enabled&&p.slot.amount>=0&&p.slot.amount<=100,p.name+' invalid root')
    checkXY(p.slot,kind+' '+p.name)
    if(kind==='eq')check(p.slot.bands?.length===5, p.name+' is missing 5-band EQ state')
   }
   const a=await render(bank[expanded?0:2].slot),b=await render(bank[expanded?bank.length-1:20].slot)
   const baseline=expanded?await render({...bank[0].slot,enabled:false}):dry
   const d=[difference(a,baseline),difference(b,baseline),difference(a,b)]
   check(Math.max(d[0],d[1])>.001&&d[2]>.0001,kind+' inaudible or duplicate rendered settings '+d.join('/'))
   log.push('PASS '+kind+' · '+bank.length+' settings, rendered contrast '+d[2].toFixed(4))
  }catch(e){failures++;log.push('FAIL '+kind+' · '+String(e))}
 }
 try{
  check(eqProBank.length===24&&new Set(eqProBank.map(p=>JSON.stringify(p.bands))).size===24,'Standalone EQ count/duplicates')
  check(eqProBank.every(p=>p.bands.length===5&&p.bands.every(b=>b.frequency>=20&&b.frequency<=20000&&b.q>=.1&&b.q<=18&&Math.abs(b.gain)<=18)),'Standalone EQ range')
  const a=await render(undefined,eqProBank[1].bands),b=await render(undefined,eqProBank[13].bands)
  check(difference(a,b)>.005&&Math.max(difference(a,dry),difference(b,dry))>.01,'Standalone EQ renders too similar')
  log.push('PASS BD EQ PRO · 24 independent curves and audible render contrast')
 }catch(e){failures++;log.push('FAIL BD EQ PRO · '+String(e))}
 status.textContent=log.join('\n')+'\n'+(log.length-failures)+' / '+log.length+' banks passed'
 document.documentElement.dataset.result=failures?'fail':'pass'
}
void run().catch(e=>{status.textContent=String(e);document.documentElement.dataset.result='fail'})
