import type {EQBand,FXSlot} from '../audio/Mixer'
import {normalizeInfernoEq} from '../audio/InfernoEq'

type Preset={name:string;category:string;description:string;slot:FXSlot}
type Band=[type:EQBand['type'],frequency:number,gain?:number,q?:number]
type EmberRow=[name:string,description:string,...bands:Band[]]
type CinderRow=[name:string,description:string,centerGains:Record<number,number>]
const ember=(category:string,rows:EmberRow[]):Preset[]=>rows.map(([name,description,...spec])=>({
 name,category,description,slot:{kind:'infernoEq',amount:50,enabled:true,infernoBands:normalizeInfernoEq('infernoEq').map((base,i)=>{
  const facts=spec[i]
  return facts?{...base,type:facts[0],frequency:facts[1],gain:facts[2]??0,q:facts[3]??1}:{...base,enabled:false}
 })}
}))
const cinder=(category:string,rows:CinderRow[]):Preset[]=>rows.map(([name,description,centerGains])=>({
 name,category,description,slot:{kind:'infernoGraphic',amount:50,enabled:true,infernoBands:normalizeInfernoEq('infernoGraphic').map(base=>({...base,gain:centerGains[base.frequency]??0}))}
}))
export const infernoEqBanks={
 infernoEq:[
  ...ember('Voice',[
   ['Lead De-Mud','Roll off rumble and ease the cloudy low mids.',['highpass',72,0,.7],['peaking',240,-3.5,1.3],['highshelf',7600,2]],
   ['Rap Presence','Hold proximity warmth while adding a defined edge.',['highpass',55,0,.8],['peaking',410,-2,1.15],['peaking',3300,3,1.1]],
   ['Bright Mic Control','Subtract some upper-mid bite without darkening the whole take.',['peaking',3200,-2.5,1.65],['peaking',6500,-4,2.1],['highshelf',11200,-1.5]],
   ['Breathy Doubles','Remove low energy and soften support-vocal consonants.',['highpass',135,0,.7],['peaking',900,-2,1.2],['highshelf',6200,-3]],
   ['Warm Spoken Voice','Add a small body lift and tame midrange congestion.',['highpass',66,0,.8],['peaking',165,2,1],['peaking',530,-3,1.4]],
   ['Ad-Lib Radio','Make a narrow-band layer for intentionally filtered vocals.',['highpass',345,0,.7],['lowpass',3500,0,.75],['peaking',1150,5,1.35]],
  ]),
  ...ember('Drums & Bass',[
   ['Kick Foundation','Warm up the fundamental while trimming low-mid boxiness.',['lowshelf',63,3],['peaking',275,-4,1.25],['peaking',2550,1.5,.9]],
   ['808 Separation','Focus the low end and leave space around the snare body.',['highpass',27,0,.72],['peaking',148,-2.5,1.4],['lowpass',11500,0,.7]],
   ['Snap Snare','Pull out papery mids while lifting snare impact and edge.',['peaking',190,2,1.15],['peaking',640,-3,1.25],['peaking',4100,2,1.15]],
   ['Hat Air Tamer','Smooth harsh hat accents while keeping a little air.',['highpass',450,0,.68],['peaking',7800,-3.5,1.7],['highshelf',13500,1]],
   ['Tight Drum Bus','Remove subsonic energy and pull back cardboard color.',['highpass',30,0,.74],['peaking',390,-2.5,1.25],['highshelf',8600,1.5]],
   ['Mid Bass Speaker Lift','Bring harmonics forward on small speakers.',['lowshelf',130,-1.5],['peaking',720,3.5,1.05],['peaking',1700,1.5,1.15]],
  ]),
  ...ember('Instruments',[
   ['Felt Piano Room','Trim the lowest notes and highlight piano detail.',['highpass',45,0,.7],['peaking',290,-2.5,1.2],['peaking',2400,2,1.25]],
   ['Acoustic Pick','Bring pick definition forward without adding brittle air.',['highpass',92,0,.7],['peaking',340,-2,1.35],['peaking',3500,2.5,1.25]],
   ['Soft Pad Backdrop','Clear the bass and keep a pad behind the lead.',['highpass',185,0,.75],['peaking',2100,-2.5,1.2],['highshelf',7200,-3]],
   ['Synth Top Softener','Smooth upper resonant brightness while retaining tone below it.',['peaking',4700,-2.5,2],['highshelf',10100,-2]],
   ['String Chest','Keep low-mid wood and reduce bow haze.',['lowshelf',145,1.5],['peaking',370,-2,1.45],['peaking',5700,-1.5,2]],
   ['Vocal Space Keys','Carve a slot for a central lead vocal.',['peaking',2900,-4,1.2],['peaking',5100,-1.5,1.7],['lowshelf',160,-1]],
  ]),
  ...ember('Mix & FX',[
   ['Gentle Master Air','Add broad upper lift with conservative low-mid cleanup.',['peaking',270,-.8,1.2],['highshelf',10400,1.2]],
   ['Tail Clean-Up','Clean lows and top fizz on a reverb or delay return.',['highpass',220,0,.72],['lowpass',6100,0,.72]],
   ['Electrical Hum Notch 50','A very narrow cut around 50 Hz and its 100 Hz harmonic.',['notch',50,0,13],['notch',100,0,10]],
   ['Resonance Search','A narrow, elevated bell for locating a touchy resonance; monitor quietly.',['peaking',1160,5,9]],
   ['Lo-Fi Interlude','Keep a focused midrange and softened treble for scene changes.',['highpass',165,0,.7],['lowpass',4700,0,.7],['peaking',1200,2.5,.9]],
   ['Low Floor Control','Gently reduce sub energy without stripping upper bass.',['lowshelf',78,-2],['highpass',24,0,.72]],
  ]),
 ],
 infernoGraphic:[
  ...cinder('Voice',[
   ['Vocal Plainspoken','Clean rumble and point a spoken voice forward.',{40:-4,63:-2,250:-2,1600:2,2500:2}],
   ['Open Lead','A little warmth, less boxiness and natural air.',{100:1,250:-2,400:-1.5,6300:1,10000:1.5}],
   ['Double Layer','Take the edge off stacked doubles.',{63:-5,100:-3,630:1,2500:-2,4000:-2,10000:-2}],
   ['Clear Rap','Lift articulation without an exaggerated shelf.',{63:-2,160:-1,400:-2,1600:1,2500:3,4000:1}],
   ['Dark Harmonic Lead','Soften a harsh lead and preserve the mid body.',{160:1.5,400:1,2500:-1,6300:-3,10000:-2}],
   ['Narrow Ad-Lib','Leave a telephone-like band around the vocal midrange.',{25:-10,40:-9,63:-8,100:-7,160:-5,250:-4,630:2,1000:3,1600:2,6300:-5,10000:-7,16000:-8}],
  ]),
  ...cinder('Drums & Bass',[
   ['Wide Kick Body','More low punch and less boxiness.',{40:1,63:3,100:2,250:-3,400:-2,2500:1}],
   ['Heavy 808','Low shelf-like emphasis without big high-end changes.',{25:-3,40:3,63:3.5,100:1.5,160:-1,250:-2}],
   ['Tighter 808','Less sub tail and more small-speaker definition.',{25:-4,40:-2,100:2,160:1.5,400:-1,630:2}],
   ['Breakbeat Detail','Crack and space without overwhelming the low-end pocket.',{63:1.5,160:-1,400:-2,2500:1,4000:2,10000:1}],
   ['Hat Soft Focus','Reduce sheen and shape the upper octave.',{100:-4,160:-3,400:-1,4000:1,6300:-1,10000:-3,16000:-3}],
   ['Snare Weight','A modest body lift and sharper stick attack.',{63:-2,160:1,250:2,630:-2,2500:2,4000:1.5}],
  ]),
  ...cinder('Instruments',[
   ['Muted Piano Color','Mellower top; clearer low mids.',{40:-2,100:1,250:-1.5,400:-1,4000:-2,10000:-3}],
   ['Glass Keys','Add definition around light keys and bells.',{100:-3,250:-1,1000:1,2500:2,6300:1,10000:1}],
   ['Folk Body','Bring a guitar-like source into a soft foreground.',{40:-3,160:2,250:1,630:-2,1600:1,4000:-1}],
   ['Background Strings','Keep brightness and low mids out of the way.',{63:-2,160:-1,400:-2,630:-1,4000:-1,6300:-2}],
   ['Pad Open-Air','Fill broad mids and leave some space down low.',{40:-4,63:-3,160:-1,630:1,1000:2,10000:2,16000:1}],
   ['Pluck Edge','Lift the sharp transient without a hard blanket boost.',{100:-3,250:-1,1600:1,2500:2,4000:2,6300:-1}],
  ]),
  ...cinder('Mix & FX',[
   ['Smile with Restraint','Small shallow contour for an otherwise balanced bus.',{40:1,63:1,100:1,630:-1,1000:-1,10000:1,16000:1}],
   ['Warm Mix Output','Lean gently away from a bright bus balance.',{63:1,100:1,250:-.5,400:-.5,6300:-1,10000:-1.5,16000:-1.5}],
   ['Bright Reference Check','Gentle monitored high boost for auditioning mix balance.',{160:-1,400:-1,2500:1,4000:1,6300:1.5,10000:2}],
   ['Dark Delay Send','Keep filtered echoes behind the source.',{40:-6,100:-3,250:-1,1000:1,4000:-2,6300:-4,10000:-6,16000:-7}],
   ['Pocket Reverb','Thin the low end of a shared room or tail.',{25:-9,40:-7,63:-5,100:-3,160:-2,630:1,6300:-1,10000:-2}],
   ['Cinematic Telephone','Broad deliberate bandwidth restriction for transitions.',{25:-10,40:-10,63:-8,100:-7,160:-4,400:1,1000:3,1600:2,4000:-2,6300:-5,10000:-8,16000:-10}],
  ]),
 ],
}
