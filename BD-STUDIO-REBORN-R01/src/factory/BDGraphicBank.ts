import {bdGraphicCenters,normalizeBDGraphic,type BDGraphicSide} from '../audio/BDGraphic'
import type {FXSlot} from '../audio/Mixer'

type Point=readonly [number,number]
type Row=readonly [name:string,description:string,points:readonly Point[],left?:Partial<BDGraphicSide>,right?:Partial<BDGraphicSide>]
const categories:Record<string,readonly Row[]>={
 'Voice':[
  ['Lead Focus','Tighten low-mids and lift lead articulation.',[[200,-2],[250,-3],[315,-2],[2500,1.5],[3150,2.1]],{lowCut:true,lowHz:68}],
  ['Warm Rap Lead','Fill out the chest range while smoothing the top edge.',[[125,1.3],[160,1.6],[400,-2],[6300,-2],[8000,-1.4]],{lowCut:true,lowHz:55}],
  ['Soft R&B Air','Gentle air boost with nasal buildup reduced.',[[800,-1.4],[1000,-2],[10000,1.2],[12500,2.4],[16000,1.7]],{lowCut:true,lowHz:65}],
  ['Smooth Sibilance','Static upper-mid softening; pair with a de-esser for dynamic control.',[[4000,-.8],[5000,-1.5],[6300,-2.8],[8000,-2.1],[10000,-.8]]],
  ['Telephone Doubles','Mid-band filter for telephone-style doubles and ad-libs.',[[800,2],[1250,2.5],[1600,1.5]],{lowCut:true,lowHz:290,highCut:true,highHz:2900}],
  ['Back Row','Push backing vocals behind the lead without killing the tails.',[[250,-1],[315,-2],[2500,-2.1],[3150,-1.7],[10000,-2]],{lowCut:true,lowHz:110}],
 ],
 'Beats':[
  ['808 Foundation','Support the 808 fundamental without feeding subsonic rumble.',[[31.5,1.5],[40,2.2],[50,1.3],[125,-1.7],[160,-2.2]],{lowCut:true,lowHz:22}],
  ['Kick Point','Lift kick weight and click while avoiding cardboard tones.',[[50,2.6],[63,1.6],[250,-2.5],[315,-1.2],[2500,1.8],[3150,1.1]],{lowCut:true,lowHz:28}],
  ['Clap Edge','Bring out clap transient; remove some low-mid cloud.',[[315,-2],[400,-2.2],[2000,1.5],[2500,2.5],[4000,1]],{lowCut:true,lowHz:126}],
  ['Hi-Hat Silk','Smooth metallic hats without muffling their air.',[[6300,-1.8],[8000,-2.5],[10000,-1.5],[16000,1.4]],{lowCut:true,lowHz:170}],
  ['Piano Pocket','Leave room for vocals and bass around a trap piano.',[[125,-1.5],[160,-2.5],[200,-2],[315,-1.3],[1600,-.8],[8000,1.6]],{lowCut:true,lowHz:80}],
  ['Dark Melody','Darken keys and pads gently; keep the melody’s body.',[[500,1.5],[630,1.5],[3150,-1.2],[4000,-1.5],[6300,-2.4]],{highCut:true,highHz:9000}],
 ],
 'Mix bus':[
  ['Small Smile','Gentle weight and sheen, with compensating output trim.',[[50,1],[63,1.3],[500,-.7],[630,-.6],[10000,.8],[12500,1]],{output:-.7}],
  ['Warm Print','A compact, less bright print for busy arrangements.',[[80,.7],[100,1],[315,-.9],[400,-.7],[6300,-.8],[8000,-1.2]],{output:-.5}],
  ['Open Top','Air and subtle height without boosting the sibilance zone.',[[10000,.7],[12500,1.4],[16000,1.7],[20000,1.1],[5000,-.5]],{output:-.5}],
  ['Sub Safety','Remove subsonic energy and rein in an overly large low end.',[[25,-1.5],[31.5,-1.2],[40,-.7],[50,-.4]],{lowCut:true,lowHz:29}],
  ['Low-Mid Edit','Small broad cuts where beat and voice commonly compete.',[[125,-.4],[160,-.9],[200,-1.4],[250,-1.2],[315,-.9],[400,-.4]]],
  ['Master De-Glare','Rebalance a sharp mix without losing bass or air.',[[2000,-.6],[2500,-1.2],[3150,-1.7],[4000,-1.2],[5000,-.6]],{output:-.4}],
 ],
 'Stereo & Utility':[
  ['Left Room Rumble','Cut only the left side rumble when a stereo recording is asymmetric.',[[31.5,-2],[40,-1.5]],{lowCut:true,lowHz:60},{}],
  ['Right Side Tame','Take the edge off a brittle right-side source.',[],{}, {bands:bdGraphicCenters.map(f=>f===6300?-2.8:f===8000?-2.2:0),highCut:true,highHz:14800}],
  ['Stereo Tape Edge','Keep consistent low filtering with deliberately different high cuts.',[[125,1.1],[160,.6]],{lowCut:true,lowHz:40,highCut:true,highHz:10600},{lowCut:true,lowHz:40,highCut:true,highHz:11600}],
  ['Narrow Utility Notch','Target a single 50 Hz buzz using the extra narrow bell.',[],{bell:true,bellHz:50,bellGain:-15,bellQ:14}],
  ['Vocal Resonance Relief','Start with a deep narrow cut for a ringing vocal; retune the bell to taste.',[[500,-1],[630,-.8]],{bell:true,bellHz:660,bellGain:-8,bellQ:8}],
  ['Small Speaker Check','Band-limit both sides temporarily to check midrange translation.',[[1600,.7],[2000,.8]],{lowCut:true,lowHz:260,highCut:true,highHz:4100,output:-1}],
 ],
}
export const bdGraphicBank=Object.entries(categories).flatMap(([category,rows])=>rows.map(([name,description,points,l,r])=>{
 const shape=new Map(points),defaults=normalizeBDGraphic()
 const left={...defaults.left,bands:bdGraphicCenters.map(f=>shape.get(f)??0),...l},right={...defaults.right,...r}
 const slot:FXSlot={kind:'bdGraphic',enabled:true,amount:50,bdGraphic:normalizeBDGraphic({linked:r===undefined,range:6,left,right})}
 return {name,category,description,slot}
}))
