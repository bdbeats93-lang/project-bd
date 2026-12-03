export type Clip={id?:string;track:number;bar:number;pattern:string;startBeat?:number;lengthBeats?:number;trimBeats?:number;muted?:boolean;stretchRate?:number};
export const clipKey=(c:{track:number;bar:number;id?:string})=>c.id??`${c.track}:${c.bar}`;
export const patternStart=(clip:Clip)=>clip.startBeat??clip.bar*4;
export const patternRate=(clip:Clip)=>clip.stretchRate??1;
export const patternLength=(clip:Clip,sourceBeats:number)=>clip.lengthBeats??Math.max(1/64,(sourceBeats-(clip.trimBeats??0))/patternRate(clip));
export const placePattern=(clip:Clip,startBeat:number,track=clip.track):Clip=>({...clip,id:clip.id??crypto.randomUUID(),track,bar:Math.floor(startBeat/4),startBeat});
export const PLAYLIST_LENGTH=64;
export const RATE_MIN=.125,RATE_MAX=8;
export function stackClips<T>(items:readonly T[],startOf:(item:T)=>number,endOf:(item:T)=>number){
 const ends:number[]=[];
 return items.slice().sort((a,b)=>startOf(a)-startOf(b)).map(clip=>{
  const start=startOf(clip),last=endOf(clip);
  const empty=ends.findIndex(end=>end<=start+1e-8),layer=empty<0?ends.length:empty;
  ends[layer]=last;
  return {clip,start,last,layer};
 });
}
export function audioSourceWindow(timelineSeconds:number,playbackRate=1){
 return timelineSeconds*playbackRate;
}
