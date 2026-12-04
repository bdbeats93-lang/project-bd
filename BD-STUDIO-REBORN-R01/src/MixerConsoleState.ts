import {customMixerIds} from './audio/MixerRoutes'
import type {StripSettings} from './audio/Mixer'
import type {Lane} from './audio/Automation'
export type MixerChannelLabel={id:string;name:string}
export const insertLabel=(index:number)=>index===0?'Master':'Insert '+String(index).padStart(2,'0')
export function normalizeMixerOrder(value:unknown){
 if(!Array.isArray(value))return []
 return [...new Set(value.filter((id):id is string=>typeof id==='string'&&id.length>0&&id.length<=180&&id!=='master'&&id.trim()===id))].slice(0,160)
}
export function displayedMixerStrips(channels:readonly MixerChannelLabel[],mix:Readonly<Record<string,StripSettings>>,order:readonly string[],neutral:boolean,autoNames:Readonly<Record<string,string>>){
 const base=new Map(channels.map(c=>[c.id,c]))
 for(const id of customMixerIds(mix))if(!base.has(id))base.set(id,{id,name:''})
 base.delete('master')
 const ordered=[...new Set([...order,...base.keys()])].filter(id=>base.has(id))
 return [{id:'master',name:'MASTER'},...ordered.map((id,i)=>({
  id,name:(typeof mix[id]?.busName==='string'?mix[id].busName!.trim().slice(0,40):'')|| (neutral?autoNames[id]:base.get(id)?.name)?.trim().slice(0,40)||insertLabel(i+1)
 }))]
}
export function swapSlotAutomation(lanes:Lane[],target:string,left:number,right:number){
 return lanes.map(l=>{
  if(l.target!==target)return l
  const match=/^slot:([0-9]+):(.+)$/.exec(l.parameter)
  if(!match)return l
  const index=Number(match[1]),next=index===left?right:index===right?left:index
  return next===index?l:{...l,parameter:'slot:'+next+':'+match[2]}
 })
}
