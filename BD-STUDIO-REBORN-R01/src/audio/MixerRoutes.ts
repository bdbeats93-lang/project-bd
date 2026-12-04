import type {StripSettings} from './Mixer'

export type MixerRoutes=Record<string,number>
type Strips=Readonly<Record<string,StripSettings>>
type Graph=Record<string,MixerRoutes>
const isId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=180&&id!=='__proto__'&&id!=='prototype'&&id!=='constructor'
const builtIns=['master','keys','vocals','vocal-0','vocal-1','vocal-2','vocal-3']
export function isMixerInsert(id:string,settings?:StripSettings){
 return /^bus-[\w-]{1,120}$/.test(id)&&!!settings&&typeof settings==='object'&&!Array.isArray(settings)
}
export const MAX_MIXER_INSERTS=32
export function customMixerIds(strips:Strips){
 return Object.keys(strips).filter(id=>isMixerInsert(id,strips[id])).slice(0,MAX_MIXER_INSERTS)
}
const routeObject=(spec:unknown):spec is Record<string,unknown>=>!!spec&&typeof spec==='object'&&!Array.isArray(spec)
export function mixerRouteIds(strips:Strips,ids:readonly string[]){
 const candidates=Array.from({length:32},(_,i)=>'playlist-'+i)
 const configured=Object.values(strips).flatMap(strip=>routeObject(strip?.routes)?[strip.routes]:[])
 const explicitPlaylist=candidates.filter(id=>Object.hasOwn(strips,id)||configured.some(spec=>Object.hasOwn(spec,id)))
 return [...new Set([...builtIns,...ids.filter(isId),...explicitPlaylist,...customMixerIds(strips)])].sort()
}
export function defaultMixerRoutes(id:string):MixerRoutes{
 return id==='master'?{}:{[/^vocal-[0-3]$/.test(id)?'vocals':'master']:100}
}
function reachable(graph:Graph,from:string,to:string){
 const seen=new Set<string>(),pending=[from]
 while(pending.length){
  const cur=pending.pop()!
  if(cur===to)return true
  if(seen.has(cur))continue
  seen.add(cur)
  for(const [next,amount] of Object.entries(graph[cur]??{}))if(amount>0)pending.push(next)
 }
 return false
}
/** Resolve saved snapshots against active strip IDs. Default edges are reserved
 * before accepting any explicit edges; bad saved cycles are cut deterministically. */
export function compileMixerRoutes(strips:Strips,ids:readonly string[]):Graph{
 const valid=mixerRouteIds(strips,ids),graph:Graph=Object.create(null)
 const pending:{id:string;spec:unknown}[]=[]
 for(const id of valid){
  const spec=Object.hasOwn(strips,id)?strips[id]?.routes:undefined
  graph[id]=Object.create(null)
  if(id==='master')continue
  if(spec===undefined)Object.assign(graph[id],defaultMixerRoutes(id))
  else pending.push({id,spec})
 }
 for(const {id,spec} of pending){
  if(!routeObject(spec))continue
  for(const dest of valid){
   if(id===dest||!Object.hasOwn(spec,dest))continue
   const raw=spec[dest]
   if(typeof raw!=='number'||!Number.isFinite(raw))continue
   const amount=Math.max(0,Math.min(100,raw))
   if(amount>0&&reachable(graph,dest,id))continue
   graph[id][dest]=amount
  }
 }
 return graph
}
export function routesFor(id:string,strips:Strips,ids:readonly string[]):MixerRoutes{
 return {...compileMixerRoutes(strips,ids)[id]}
}
export function canRoute(source:string,destination:string,strips:Strips,ids:readonly string[]){
 const graph=compileMixerRoutes(strips,ids)
 return source!=='master'&&source!==destination&&!!graph[source]&&!!graph[destination]&&!reachable(graph,destination,source)
}
/** Solo or bounce a receiving subgroup together with its upstream inputs.
 * Filter upstream-only paths that skip the selected subgroup (dry leakage). */
export function auditionMixerRoutes(graph:Graph,focus:readonly string[]):{graph:Graph;audible:Set<string>;inputs:Set<string>}{
 if(!focus.length){const live=new Set(Object.keys(graph));return {graph,audible:live,inputs:live}}
 const roots=new Set(focus.filter(id=>!!graph[id]))
 const ids=Object.keys(graph)
 const before=new Set(ids.filter(id=>[...roots].some(root=>reachable(graph,id,root))))
 const after=new Set(ids.filter(id=>[...roots].some(root=>reachable(graph,root,id))))
 const audible=new Set([...before,...after,'master'])
 const filtered:Graph=Object.create(null)
 for(const id of ids){
  const dests=graph[id]
  filtered[id]=after.has(id)?dests:before.has(id)?Object.fromEntries(Object.entries(dests).filter(([dest])=>before.has(dest))):{}
 }
 return {graph:filtered,audible,inputs:before}
}
