import {resolveNoteGlides,type NotePitchPlan} from './NoteGlide'
import type {Note} from '../PianoRoll'
import type {DrumChannel} from './AudioEngine'

export type PatternClip={track:number;bar:number;pattern:string;id?:string;startBeat?:number;lengthBeats?:number;trimBeats?:number;stretchRate?:number;muted?:boolean}
export type TimelinePattern={id:string;channels:DrumChannel[];notes:Note[]}
export type PatternEvent={beat:number;pattern:string;channels:DrumChannel[];sourceChannel?:DrumChannel;sourceStep?:number;note?:Note;durationBeats?:number;pitchPlan?:NotePitchPlan;sourceNoteStep?:number;sourceStepsPerBeat?:number}
const epsilon=1e-8
const finite=(v:number|undefined,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?v:fallback

export function patternSteps(pattern:Pick<TimelinePattern,'channels'|'notes'>){
 return Math.ceil(Math.max(2,pattern.channels[0]?.steps.length||16,...pattern.notes.map(n=>finite(n.step+n.length,0))))
}
export function patternClipTiming(clip:PatternClip,p:Pick<TimelinePattern,'channels'|'notes'>){
 const sourceLength=patternSteps(p)/4
 const start=Math.max(0,finite(clip.startBeat,finite(clip.bar,0)*4))
 const trim=Math.max(0,Math.min(sourceLength,finite(clip.trimBeats,0)))
 const rate=Math.max(.125,Math.min(8,finite(clip.stretchRate,1)))
 const length=Math.max(0,Math.min((sourceLength-trim)/rate,finite(clip.lengthBeats,(sourceLength-trim)/rate)))
 return {start,trim,rate,length,end:start+length,sourceEnd:trim+length*rate}
}
export const arrangementStep=(beat:number)=>Math.floor(beat*4+epsilon)

export function createPatternTimeline(patterns:TimelinePattern[],clips:PatternClip[]){
 const byPattern=new Map(patterns.map(p=>[p.id,p])),events=new Map<number,PatternEvent[]>()
 const append=(event:PatternEvent)=>{
  const at=arrangementStep(event.beat),bucket=events.get(at)
  if(bucket)bucket.push(event)
  else events.set(at,[event])
 }
 let lastBeat=0
 const notePlans=new Map<TimelinePattern,ReturnType<typeof resolveNoteGlides>>()
 for(const clip of clips){
  const p=byPattern.get(clip.pattern)
  if(!p)continue
  const {start,trim,rate,end,sourceEnd}=patternClipTiming(clip,p)
  lastBeat=Math.max(lastBeat,end)
  if(clip.muted||end<=start)continue
  const channels=new Map(p.channels.map(c=>[c.id,c]))
  for(const channel of p.channels){
   if(channel.muted)continue
   channel.steps.forEach((on,step)=>{
    const source=step/4
    if(on&&source>=trim-epsilon&&source<sourceEnd-epsilon)append({beat:Math.max(start,start+(source-trim)/rate),pattern:p.id,channels:p.channels,sourceChannel:channel,sourceStep:step})
   })
  }
  let plans=notePlans.get(p);if(!plans){plans=resolveNoteGlides(p.notes);notePlans.set(p,plans)}
  for(const n of p.notes){
   if(n.muted||n.glide==='slide')continue
   const c=n.channelId?channels.get(n.channelId):undefined
   if(n.channelId&&(!c||c.muted))continue
   const noteStart=Math.max(n.step/4,trim),noteEnd=Math.min((n.step+n.length)/4,sourceEnd)
   if(noteEnd-noteStart<=epsilon)continue
   const t=start+(noteStart-trim)/rate
   append({beat:t,pattern:p.id,channels:p.channels,sourceChannel:c,note:n,durationBeats:(noteEnd-noteStart)/rate,pitchPlan:plans.get(n),sourceNoteStep:noteStart*4,sourceStepsPerBeat:rate*4})
  }
 }
 return {events,bars:Math.max(1,Math.ceil(lastBeat/4-epsilon))}
}
