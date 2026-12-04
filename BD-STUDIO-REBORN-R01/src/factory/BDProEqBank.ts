import {normalizeBDProEq,type BDProEqSettings,type BDProEqSide} from '../audio/BDProEQ'
import type {EffectPreset} from './EffectBanks'

const colors=['Neutral focus','Soft shaping','Presence detail','Deep cleanup']
const recipes:readonly [string,string,number,number,number,number][]=[
 ['Lead vocal','Vocal',75,280,3100,9200],['Rap lead','Vocal',90,470,2350,7100],['Soft harmonies','Vocal',106,358,2900,11200],
 ['Drum bus','Drums',35,215,3900,10800],['Synth / keys','Instruments',49,405,2600,12500],['Mix bus','Master',25,255,1700,13200],
]
export const bdProEqBank:EffectPreset[]=recipes.flatMap(([label,category,hp,box,focus,air])=>colors.map((variant,i)=>{
 const side:BDProEqSide=normalizeBDProEq().left
 Object.assign(side.bands[0],{type:'highpass',frequency:hp*(1+i*.12),q:.71})
 Object.assign(side.bands[3],{frequency:box*(1+i*.05),gain:[-.7,-1.7,-2.8,-4.2][i],q:[.9,1.3,1.5,2.1][i]})
 Object.assign(side.bands[6],{frequency:focus,gain:[.5,.9,1.7,.3][i],q:.9})
 Object.assign(side.bands[8],{type:'highshelf',frequency:air,gain:[.25,1.2,2.25,-1.25][i]})
 const bdProEq:BDProEqSettings={left:side,right:{...side,bands:side.bands.map(b=>({...b}))},trim:[0,-.3,-1.2,.25][i]}
 return {name:`${label} · ${variant}`,category,description:'Linked stereo EQ with tailored lows, midrange and sheen.',slot:{kind:'bdProEq',enabled:true,amount:50,bdProEq}}
}))
