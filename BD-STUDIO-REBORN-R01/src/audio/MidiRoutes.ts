type RouteChannel={id:string;midiReceiveFrom?:string;muted?:boolean}
export function canRouteMidi(channels:readonly RouteChannel[],source:string,destination:string){
 if(source===destination||!channels.some(c=>c.id===destination))return false
 const byId=new Map(channels.map(c=>[c.id,c]))
 if(!byId.has(source))return false
 const seen=new Set([destination])
 for(let id:string|undefined=source;id;id=byId.get(id)?.midiReceiveFrom){
  if(seen.has(id))return false
  seen.add(id)
 }
 return true
}
export function midiReceivers<T extends RouteChannel>(channels:readonly T[],source:string):T[]{
 const seen=new Set([source]),pending=[source],linked:T[]=[]
 for(let i=0;i<pending.length;i++){
  for(const candidate of channels){
   if(candidate.midiReceiveFrom!==pending[i]||seen.has(candidate.id))continue
   seen.add(candidate.id)
   if(!candidate.muted){linked.push(candidate);pending.push(candidate.id)}
  }
 }
 return linked
}
