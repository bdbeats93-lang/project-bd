import type {AudioClip} from './AudioEngine'

export const validLoopBpm=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=40&&value<=300
const sourceSpan=(clip:AudioClip)=>Math.min(Math.max(0,clip.buffer.duration-clip.offset),clip.duration*(clip.playbackRate??1))

/** Re-anchor the same edited source fragment to the loop's original beat grid. */
export function syncLibraryLoop(clip:AudioClip,bpm:number):AudioClip{
 if(!validLoopBpm(clip.sourceBpm)||!validLoopBpm(bpm))return clip
 const playbackRate=bpm/clip.sourceBpm
 return {...clip,playbackRate,duration:sourceSpan(clip)/playbackRate,syncTempoBpm:bpm,preservePitch:true}
}

/** Detach and restore original speed. Keep the edit's raw trim and musical start. */
export function restoreLibraryLoopTempo(clip:AudioClip):AudioClip{
 if(!validLoopBpm(clip.sourceBpm))return clip
 return {...clip,duration:sourceSpan(clip),playbackRate:1,preservePitch:false,syncTempoBpm:undefined}
}

/** Retain the edited length in beats, not in seconds, when the project BPM changes. */
export function followProjectTempo(clip:AudioClip,bpm:number):AudioClip{
 if(!validLoopBpm(clip.sourceBpm)||!validLoopBpm(clip.syncTempoBpm)||!validLoopBpm(bpm)||clip.syncTempoBpm===bpm)return clip
 const factor=bpm/clip.syncTempoBpm,playbackRate=(clip.playbackRate??1)*factor
 if(playbackRate<.125||playbackRate>8)return {...clip,syncTempoBpm:undefined}
 return {...clip,playbackRate,duration:sourceSpan(clip)/playbackRate,syncTempoBpm:bpm}
}
