import {advancedMelodies,renderAdvancedMelody,type AdvancedMelody} from './AdvancedMelodies'
import {wav} from './ProjectIO'

type Hit='kick'|'rim'|'clap'|'hat'|'sub'|'perc'
type Voice='vinyl'|'bell'|'electric'
type Shot={id:string;name:string;hit:Hit}
type Melody={id:string;name:string;genre:'Rap'|'Trap'|'R&B';bpm:number;key:string;bars:number;root:number;voice:Voice;chords:readonly (readonly number[])[];motif:readonly (readonly [number,number,number])[]}
export type BankSound=Shot|Melody|AdvancedMelody
export const soundBank:readonly BankSound[]=[
 {id:'tape-kick',name:'Tape Kick',hit:'kick'},
 {id:'glass-rim',name:'Glass Rim',hit:'rim'},
 {id:'velvet-clap',name:'Velvet Clap',hit:'clap'},
 {id:'chrome-hat',name:'Chrome Hat',hit:'hat'},
 {id:'pressure-808',name:'Pressure 808',hit:'sub'},
 {id:'wood-perc',name:'Wood Perc',hit:'perc'},
 {id:'night-block',name:'Night Block',genre:'Rap',bpm:92,key:'D minor',bars:4,root:50,voice:'vinyl',chords:[[0,3,7,10],[-2,2,5,8],[-4,0,3,7],[-5,-1,2,5]],motif:[[.5,2,.28],[1.5,3,.32],[2.25,1,.45],[3.25,2,.3]]},
 {id:'concrete-dawn',name:'Concrete Dawn',genre:'Rap',bpm:86,key:'E minor',bars:4,root:52,voice:'vinyl',chords:[[0,3,7,10],[3,7,10,14],[5,8,12,15],[7,11,14,17]],motif:[[0,3,.24],[.75,2,.42],[1.75,1,.35],[2.5,2,.22],[3,3,.36]]},
 {id:'neon-pressure',name:'Neon Pressure',genre:'Trap',bpm:144,key:'F♯ minor',bars:4,root:54,voice:'bell',chords:[[0,3,7,10],[-2,2,5,8],[-4,0,3,7],[-2,2,5,8]],motif:[[0,0,.7],[.75,2,.45],[1.5,3,.5],[2.5,1,.45],[3.25,2,.38]]},
 {id:'eclipse-bells',name:'Eclipse Bells',genre:'Trap',bpm:152,key:'C♯ minor',bars:4,root:49,voice:'bell',chords:[[0,3,7,10],[3,7,10,14],[-4,0,3,7],[-5,-1,2,5]],motif:[[0,3,.55],[.5,2,.3],[1.25,0,.65],[2.25,1,.32],[2.75,2,.3],[3.5,3,.32]]},
 {id:'velvet-hour',name:'Velvet Hour',genre:'R&B',bpm:78,key:'A minor',bars:4,root:57,voice:'electric',chords:[[-12,-5,-2,0,3],[-8,-5,-1,2,4],[-7,-4,0,3,5],[-5,-1,2,5,7]],motif:[[1,3,.72],[2,4,.65],[3.1,2,.55]]},
 {id:'slow-waves',name:'Slow Waves',genre:'R&B',bpm:72,key:'G♯ minor',bars:4,root:56,voice:'electric',chords:[[-12,-5,-2,3,7],[-4,0,3,7,10],[-2,2,5,7,10],[-5,-1,2,5,7]],motif:[[.4,4,.65],[1.35,3,.45],[2.15,2,.7],[3.2,3,.55]]},
 ...advancedMelodies
]

const rate=44100
const tau=2*Math.PI
const freq=(midi:number)=>440*2**((midi-69)/12)
const clamp=(sample:number)=>Math.max(-1,Math.min(1,sample))
function hitPcm(hit:Hit){
 const duration={kick:.34,rim:.18,clap:.27,hat:.23,sub:.9,perc:.27}[hit]
 const pcm=new Float32Array(Math.round(rate*duration))
 let phase=0,slow=0,fast=0,seed=218748103
 for(let i=0;i<pcm.length;i++){
  const t=i/rate; seed=(Math.imul(seed,1664525)+1013904223)|0
  const noise=seed/2147483648
  slow+=(noise-slow)*.16;fast+=(noise-fast)*.64
  const kickHz=47+126*Math.exp(-t*36),subHz=44+47*Math.exp(-t*20)
  phase+=tau*(hit==='sub'?subHz:kickHz)/rate
  const shot=hit==='kick'?.78*Math.tanh(1.6*Math.sin(phase))*Math.exp(-t*15)+(noise-slow)*.12*Math.exp(-t*340)
   :hit==='sub'?.63*Math.tanh(1.8*Math.sin(phase)+.17*Math.sin(phase*2))*Math.exp(-t*4.5)
   :hit==='rim'?.4*Math.sin(t*tau*920)*Math.exp(-t*56)+.24*Math.sin(t*tau*2015)*Math.exp(-t*71)+.29*(noise-slow)*Math.exp(-t*68)
   :hit==='clap'?.68*(fast-slow)*([0,.011,.021].reduce((sum,at)=>sum+(t>=at?Math.exp(-(t-at)*105):0),0)*.62+Math.exp(-t*21)*.45)
   :hit==='hat'?(noise-fast+.08*Math.sin(t*tau*9780))*.72*Math.exp(-t*38)
   :(.39*Math.sin(t*tau*(520-340*t))+.23*Math.sin(t*tau*(786-250*t)))*Math.exp(-t*24)
  pcm[i]=clamp(shot*Math.min(1,t/.002,(duration-t)/.012))
 }
 return bufferFrom([pcm])
}

// Separate helper keeps AudioBuffer construction usable in both browser preview and tests.
function bufferFrom(channels:Float32Array<ArrayBuffer>[]){
 const buffer=new AudioBuffer({length:channels[0].length,numberOfChannels:channels.length,sampleRate:rate})
 channels.forEach((pcm,c)=>buffer.copyToChannel(pcm,c))
 return buffer
}
function melodyPcm(m:Melody){
 const sec=60/m.bpm,len=Math.round(rate*sec*m.bars*4)
 const left=new Float32Array(len),right=new Float32Array(len)
 const play=(beat:number,duration:number,note:number,level:number,pan:number)=>{
  const at=Math.round(beat*sec*rate),length=Math.round((duration*sec+.12)*rate),tone=freq(note)
  const l=Math.sqrt((1-pan)*.5),r=Math.sqrt((1+pan)*.5),attack=m.voice==='vinyl'?.018:.007
  for(let i=0;i<length&&at+i<len;i++){
   const t=i/rate,p=t*tau*tone
   const power=Math.min(1,t/attack,Math.max(0,(length-i)/(rate*.085)))
   const carrier=m.voice==='bell'
    ?.52*Math.sin(p+.9*Math.exp(-t*7)*Math.sin(2.003*p))+.19*Math.sin(3.008*p)*Math.exp(-t*11)
    :m.voice==='electric'
    ?.62*Math.sin(p+.19*Math.sin(p*.999))+(.16*Math.sin(p*2)+.13*Math.sin(p*5))*Math.exp(-t*8)
    :.57*Math.sin(p)+.21*Math.sin(p*2-.45)+.11*Math.sin(p*3)*Math.exp(-t*2)
   const movement=m.voice==='vinyl'?.88+.12*Math.sin(t*tau*4.6):.95+.05*Math.sin(t*tau*5.2)
   const sample=carrier*power*movement*level*Math.exp(-t*(m.voice==='bell'?1.68:.45))
   left[at+i]+=sample*l;right[at+i]+=sample*r
  }
 }
 for(let bar=0;bar<m.bars;bar++){
  const chord=m.chords[bar%m.chords.length],start=bar*4
  chord.forEach((degree,i)=>play(start+i*(m.voice==='electric'?.047:.036)+(m.voice==='bell'?.012:0),m.voice==='bell'?1.22:2.5,m.root+degree,.09,i%2===0?-.3:.3))
  m.motif.forEach(([offset,n,length],i)=>{
    const swing=m.voice==='bell'?0:offset%1===.5?.046:0
    const note=m.root+chord[n%chord.length]+12
    play(start+offset+swing,length,note,.26,i%2===0?-.19:.19)
    if(m.voice==='bell'&&offset+.75<4)play(start+offset+.75,length*.65,note,.06,i%2===0?.68:-.68)
  })
 }
 const fade=Math.round(rate*.015)
 for(let i=0;i<len;i++){
  const f=Math.min(1,i/fade,(len-1-i)/fade)
  left[i]=clamp(left[i]*f);right[i]=clamp(right[i]*f)
 }
 return bufferFrom([left,right])
}

const byId=new Map(soundBank.map(s=>[s.id,s]))
const buffers=new Map<string,AudioBuffer>()
export function soundBankBuffer(id:string){
 const cached=buffers.get(id)
 if(cached)return cached
 const sound=byId.get(id)
 if(!sound)throw Error('Unknown library sound')
 const buffer='hit'in sound?hitPcm(sound.hit):'lead'in sound?renderAdvancedMelody(sound):melodyPcm(sound)
 buffers.set(id,buffer)
 return buffer
}
export function soundBankWav(id:string){
 return wav(soundBankBuffer(id),16)
}
