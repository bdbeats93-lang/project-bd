export type AdvancedGenre='Atmospheric Pianos'|'Rage Synth Loops'
type Voice='felt'|'wing'|'glass'|'saw'|'wire'|'pulse'
type Motif=readonly (readonly [at:number, voice:number, length:number, accent:number])[]
export type AdvancedMelody={id:string;name:string;genre:AdvancedGenre;bpm:number;key:string;bars:number;body:Voice;lead:Voice;chords:readonly (readonly number[])[];motifs:readonly Motif[];swing:number;space:number;description:string}
export const advancedMelodies:readonly AdvancedMelody[]=[
 {id:'rain-atlas',name:'Rain Atlas',genre:'Atmospheric Pianos',bpm:138,key:'C minor',bars:8,body:'felt',lead:'wing',swing:.08,space:.46,description:'Felt piano · suspended sevenths · late counter-melody',
  chords:[[36,55,58,62,63],[32,55,57,60,63],[39,53,55,58,62],[34,53,56,60,62],[36,55,58,62,67],[32,55,58,60,65],[41,56,60,63,67],[43,55,59,62,65]],
  motifs:[[[.5,2,.56,.67],[1.75,3,.43,.83],[2.5,1,.62,.65],[3.25,2,.4,.71]],[[0,4,.65,.78],[1.25,2,.32,.54],[2.5,0,.62,.68],[3.5,3,.38,.77]]]},
 {id:'hollow-cinema',name:'Hollow Cinema',genre:'Atmospheric Pianos',bpm:144,key:'F♯ minor',bars:4,body:'wing',lead:'felt',swing:.13,space:.36,description:'Dark grand piano · stretched phrase · open low register',
  chords:[[42,54,57,61,64],[38,54,57,61,66],[45,55,57,61,64],[40,56,59,62,66]],
  motifs:[[[.25,3,1.08,.7],[1.75,2,.36,.48],[2.5,4,.76,.82],[3.5,3,.4,.67]],[[0,2,.87,.61],[1.25,4,.5,.75],[2,3,.84,.83],[3.65,1,.3,.44]]]},
 {id:'after-weather',name:'After the Weather',genre:'Atmospheric Pianos',bpm:126,key:'A minor',bars:8,body:'felt',lead:'glass',swing:.17,space:.58,description:'Soft piano and glass harmonics · wide, unhurried phrase',
  chords:[[45,55,59,60,64],[41,55,57,60,64],[36,55,59,62,64],[43,55,59,62,65],[45,52,55,60,67],[41,55,57,60,69],[38,53,57,60,64],[40,56,59,62,64]],
  motifs:[[[.75,2,.7,.55],[1.75,3,.41,.69],[2.75,4,.85,.66]],[[.25,4,.8,.64],[1.5,2,.48,.53],[2.25,3,.58,.67],[3.25,1,.5,.46]]]},
 {id:'zero-signal',name:'Zero Signal',genre:'Rage Synth Loops',bpm:150,key:'E♭ minor',bars:8,body:'saw',lead:'wire',swing:.045,space:.25,description:'Detuned stereo saw · metallic arp · 8-bar variation',
  chords:[[39,54,58,61,66],[35,54,58,63,66],[42,54,58,61,65],[37,53,56,61,65],[39,54,58,63,70],[35,54,58,61,66],[44,56,59,63,66],[46,53,58,61,65]],
  motifs:[[[0,2,.42,.86],[.75,4,.35,.79],[1.5,3,.35,.78],[2,2,.52,.86],[2.75,4,.3,.75],[3.5,1,.35,.72]],[[0,4,.49,.8],[.5,2,.3,.65],[1.25,3,.4,.84],[2.25,4,.68,.91],[3.25,2,.48,.71]]]},
 {id:'polar-circuit',name:'Polar Circuit',genre:'Rage Synth Loops',bpm:156,key:'F minor',bars:4,body:'pulse',lead:'saw',swing:.1,space:.34,description:'Bright filtered pulse · syncopated lead · darker final turn',
  chords:[[41,56,60,63,67],[37,56,60,65,68],[44,55,60,63,67],[39,55,58,62,65]],
  motifs:[[[.25,3,.56,.78],[1,4,.45,.68],[1.75,2,.46,.88],[2.5,3,.27,.68],[3,4,.62,.8]],[[0,4,.28,.7],[.5,3,.44,.91],[1.25,2,.62,.77],[2.15,4,.52,.89],[3.1,2,.48,.61]]]},
 {id:'neon-relay',name:'Neon Relay',genre:'Rage Synth Loops',bpm:164,key:'C♯ minor',bars:4,body:'wire',lead:'pulse',swing:.075,space:.28,description:'FM pluck · quick rim-lit melodies · clipped rhythmic spaces',
  chords:[[37,52,56,59,63],[33,52,56,59,64],[40,52,56,59,66],[35,54,57,61,66]],
  motifs:[[[0,4,.35,.86],[.5,3,.35,.64],[1.25,1,.41,.82],[2,3,.31,.76],[2.5,4,.38,.85],[3.25,2,.59,.79]],[[.25,4,.31,.81],[1,2,.72,.69],[2.25,1,.41,.86],[2.75,3,.38,.68],[3.5,4,.45,.86]]]}
]
const rate=44100,tau=2*Math.PI
const frequency=(midi:number)=>440*2**((midi-69)/12)
const soft=(x:number)=>Math.tanh(x*1.04)/1.04

export function renderAdvancedMelody(loop:AdvancedMelody):AudioBuffer{
 const beat=60/loop.bpm,len=Math.round(rate*beat*loop.bars*4)
 const left=new Float32Array(len),right=new Float32Array(len)
 let seed=68491
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648}
 const play=(when:number,length:number,note:number,velocity:number,pan:number,voice:Voice)=>{
  const piano=voice==='felt'||voice==='wing'
  const f=frequency(note),held=length*beat,release=piano?.22:voice==='saw'?.125:.18
  const frames=Math.round((held+release)*rate),start=Math.round((when*beat+random()*.007+.008)*rate)
  const l=Math.sqrt((1-pan)*.5),r=Math.sqrt((1+pan)*.5)
  const partials=piano?(voice==='felt'?[1,.34,.19,.09,.047,.022]:[1,.49,.26,.13,.083,.045]):voice==='glass'?[1,.25,.49,.18]:voice==='saw'?[1,.54,.35,.26,.19,.15,.13,.09]:voice==='pulse'?[1,0,.38,0,.18,0,.075]:[1,.22,.46,.27,.09]
  const harmonics=partials.flatMap((weight,j)=>{
   const n=j+1,inharmonic=piano?Math.sqrt(1+.000055*n*n):voice==='wire'?[1,1.998,3.051,4.412,5.67][j]:voice==='glass'?[1,2.008,3.998,6.105][j]:1
   const hz=f*n*inharmonic/(voice==='glass'||voice==='wire'?n:1)
   if(hz>=rate*.46||weight===0)return []
   return (piano||voice==='saw'?[-1,1]:[0]).map(spread=>{
    const detune=Math.pow(2,spread*(piano?1.9:8)/1200),omega=tau*hz*detune/rate
    const phase=voice==='saw'?spread*.36+j*.11:piano?j*.17+spread*.18:j*.28
    const timeDecay=piano?(.65+n*n*(voice==='felt'?.56:.38))/rate:voice==='glass'?(1.5+n*n*.25)/rate:(.6+n*.24)/rate
    const factor=Math.exp(-timeDecay),a=weight*(piano||voice==='saw'?.48:1)*(.72+velocity*.28)
    return {s:Math.sin(phase)*a,c:Math.cos(phase)*a,sd:Math.sin(omega)*factor,cd:Math.cos(omega)*factor,spread}
   })
  })
  let tone=0,smoother=0,hammer=0
  for(let i=0;i<frames;i++){
   const t=i/rate,fade=Math.max(0,1-Math.max(0,t-held)/release),attack=Math.min(1,t/(piano?.007:voice==='saw'?.031:.013))
   const env=attack*fade*fade*velocity*(piano?1:Math.exp(-t*(voice==='wire'?2:.38)))
   let a=0,side=0
   for(const h of harmonics){
    a+=h.s;side+=h.s*h.spread
    const next=h.s*h.cd+h.c*h.sd;h.c=h.c*h.cd-h.s*h.sd;h.s=next
   }
   if(piano&&i<700){const noise=random();hammer+=(noise-hammer)*.19;a+=(noise-hammer)*.11*velocity*Math.exp(-t*260)}
   if(voice==='saw'||voice==='pulse'){smoother+=(a-smoother)*(.18+.21*Math.exp(-t*6));tone=smoother}else tone=a
   const idx=(start+i+len)%len,drift=side*(piano?.075:.28)
   left[idx]+=((tone+drift)*l)*env;right[idx]+=((tone-drift)*r)*env
  }
 }
 const piano=loop.genre==='Atmospheric Pianos'
 for(let b=0;b<loop.bars;b++){
  const chord=loop.chords[b%loop.chords.length],start=b*4
  // Space is intentional: no drums, and only a low, soft harmonic anchor.
  play(start,.96,chord[0],piano?.086:.073,-.03,loop.body)
  chord.slice(1).forEach((note,i)=>{
   const at=start+i*(piano?.042:.032)+(b%2===1&&i===3?.24:0)
   play(at,piano?2.16+i*.18:1.55+i*.19,note,(piano?.115:.102)*(1-i*.11+random()*.10),i%2===0?-.29:.26,loop.body)
  })
  const motif=loop.motifs[(b+(b===loop.bars-1?1:0))%loop.motifs.length]
  motif.forEach(([at,index,hold,dynamic],i)=>{
   const target=chord[index]+(index>1?12:24)
   const drift=at%1===.5||at%1===.75?loop.swing:0
   play(start+at+drift,hold,target,dynamic*(piano?.16:.185),i%2===0?-.11:.14,loop.lead)
   if(!piano&&i===2)play(start+at+drift+.08,hold*.55,target-12,dynamic*.039,-.37,loop.lead)
  })
  if(b%4===2||b===loop.bars-1){play(start+2.88,.63,chord[2]+12,piano?.058:.087,.32,loop.lead);play(start+3.46,.42,chord[3]+12,piano?.045:.069,-.37,loop.lead)}
 }
 // Closed-loop stereo reflection network: wrapped tails become the previous bar's ambience.
 // Fixed filtering on taps prevents brittle high-end buildup; no external samples or IR files.
 const taps=[.026,.041,.067,.093,.132,.179,.231,.313,.421,.587]
 const wetL=new Float32Array(len),wetR=new Float32Array(len)
 for(let t=0;t<taps.length;t++){
  const offset=Math.round(rate*taps[t]),gl=loop.space*.17*Math.pow(.84,t)*(t%2?.54:1),gr=loop.space*.17*Math.pow(.84,t)*(t%2?1:.54)
  let a=0,b=0
  const factor=.24-.009*t
  // Initialize one tap at steady state before wrapping once.
  for(let n=128;n>0;n--){const src=(len-offset-n)%len;a+=(right[src]-a)*factor;b+=(left[src]-b)*factor}
  for(let i=0;i<len;i++){
   const j=(i+len-offset)%len;a+=(right[j]-a)*factor;b+=(left[j]-b)*factor;wetL[i]+=a*gl;wetR[i]+=b*gr
  }
 }
 let peak=0
 for(let i=0;i<len;i++){left[i]=soft(left[i]+wetL[i]);right[i]=soft(right[i]+wetR[i]);peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))}
 const gain=Math.min(2.4,.64/Math.max(1e-8,peak)),edge=Math.round(rate*.006)
 for(let i=0;i<len;i++){const fade=Math.min(1,i/edge,(len-1-i)/edge);left[i]*=gain*fade;right[i]*=gain*fade}
 const buffer=new AudioBuffer({length:len,numberOfChannels:2,sampleRate:rate})
 buffer.copyToChannel(left,0);buffer.copyToChannel(right,1)
 return buffer
}
