type ClipAddress={region?:'playlist';track:number;vocalSource?:number;mixerDestination?:string}
export function defaultClipMixerDestination(clip:ClipAddress){
 const vocal=clip.region!=='playlist'?clip.track:clip.vocalSource
 return Number.isInteger(vocal)&&vocal!>=0&&vocal!<4?'vocal-'+vocal:'playlist-'+clip.track
}
export function storedClipMixerDestination(value:unknown){
 return typeof value==='string'&&value.length<=180&&value.trim()===value&&value.length>0&&
  !/[\x00-\x1f\x7f]/.test(value)&&value!=='__proto__'&&value!=='constructor'&&value!=='prototype'?value:undefined
}
export function playlistMixerDestination(value:unknown):value is string{
 return typeof value==='string'&&/^playlist-(?:[0-9]|[12][0-9]|3[01])$/.test(value)
}
export function effectiveClipMixerDestination(clip:ClipAddress,known:ReadonlySet<string>){
 const dest=clip.region==='playlist'?storedClipMixerDestination(clip.mixerDestination):undefined
 return dest&&known.has(dest)?dest:defaultClipMixerDestination(clip)
}
