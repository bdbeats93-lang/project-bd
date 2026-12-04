import {customMixerIds} from './audio/MixerRoutes'
import {defaultStrip,type StripSettings} from './audio/Mixer'
import type {Lane} from './audio/Automation'
export type MixerChannelLabel={id:string;name:string}
export const insertLabel=(index:number)=>index===0?'Master':'Insert '+String(index).padStart(2,'0')
const newProjectMixerSources=['kick','clap','snare','hat','vocals','vocal-0','vocal-1','vocal-2','vocal-3','keys']
const spareMixerBuses=Array.from({length:30-newProjectMixerSources.length},(_,i)=>'bus-default-'+(newProjectMixerSources.length+i+1))
const spareMixerBusIds=new Set(spareMixerBuses)
export const blankMixerOrder=()=>[...newProjectMixerSources,...spareMixerBuses]
export const blankMixerMix=():Record<string,StripSettings>=>Object.fromEntries(spareMixerBuses.map(id=>[id,defaultStrip()]))
/** Dormant default inserts are ready to use, but should not generate silent stem files. */
export function usedMixerStemChannels(channels:readonly MixerChannelLabel[],mix:Readonly<Record<string,StripSettings>>,direct:readonly (string|undefined)[]){
 const sources=new Set(direct)
 for(const strip of Object.values(mix))for(const [id,amount] of Object.entries(strip?.routes??{}))if(amount>0)sources.add(id)
 return channels.filter(c=>!spareMixerBusIds.has(c.id)||sources.has(c.id))
}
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
