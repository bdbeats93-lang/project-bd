/** Intersect a source clip with a half-open musical range, retaining seconds-based source offsets. */
export function loopClipSegment(clip:{start:number;duration:number;offset:number},startBeat:number,endBeat:number,secondsPerBeat:number) {
 const start=Math.max(startBeat,clip.start);
 const end=Math.min(endBeat,clip.start+clip.duration/secondsPerBeat);
 if(end<=start)return null;
 return {offset:clip.offset+(start-clip.start)*secondsPerBeat,duration:(end-start)*secondsPerBeat,delay:(start-startBeat)*secondsPerBeat};
}
