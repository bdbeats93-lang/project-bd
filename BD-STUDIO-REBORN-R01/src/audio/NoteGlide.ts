import type {Note} from '../PianoRoll'
export type NoteGlideMode='slide'|'portamento'
type Ramp={start:number;end:number;from:number;to:number}
export type NotePitchPlan={base:number;initial:number;ramps:Ramp[]}
export type NotePitchEnvelope={initial:number;ramps:{at:number;end:number;cents:number}[]}
const epsilon=1e-8
const pitchAt=(plan:NotePitchPlan,step:number)=>{
 let pitch=plan.initial
 for(const ramp of plan.ramps){
  if(step<ramp.start)return pitch
  if(step<ramp.end)return ramp.from+(ramp.to-ramp.from)*(step-ramp.start)/(ramp.end-ramp.start)
  pitch=ramp.to
 }
 return pitch
}

export function resolveNoteGlides(notes:readonly Note[]){
 const plans=new Map<Note,NotePitchPlan>(),byChannel=new Map<string|undefined,Note[]>()
 for(const note of notes){
  if(!note||note.muted||!Number.isFinite(note.pitch)||!Number.isFinite(note.step)||!Number.isFinite(note.length)||note.length<=0)continue
  if(note.glide!=='slide'&&(note.velocity<=0||note.volume===0))continue
  const list=byChannel.get(note.channelId)??[]
  list.push(note);byChannel.set(note.channelId,list)
 }
 for(const channelNotes of byChannel.values()){
  if(!channelNotes.some(n=>n.glide==='slide'||n.glide==='portamento'))continue
  const order=channelNotes.sort((a,b)=>a.step-b.step||a.pitch-b.pitch)
  const sources:Note[]=[]
  for(const event of order){
   let source:Note|undefined
   if(event.glide)for(let i=sources.length-1;i>=0;i--){
    const n=sources[i],remaining=n.step+n.length-event.step
    if(n.step<event.step-epsilon&&(event.glide==='slide'?remaining>epsilon:remaining>=-epsilon)){source=n;break}
   }
   if(event.glide==='slide'){
    if(!source)continue
    const plan=plans.get(source)!,from=pitchAt(plan,event.step)
    plan.ramps=plan.ramps.flatMap(r=>r.start>=event.step?[]:r.end>event.step?[{...r,end:event.step,to:from}]:[r])
    plan.ramps.push({start:event.step,end:event.step+event.length,from,to:event.pitch})
    continue
   }
   const initial=event.glide==='portamento'&&source?pitchAt(plans.get(source)!,event.step):event.pitch
   const plan:NotePitchPlan={base:event.pitch,initial,ramps:[]}
   if(initial!==event.pitch)plan.ramps.push({start:event.step,end:event.step+Math.min(.75,event.length/2),from:initial,to:event.pitch})
   plans.set(event,plan)
   sources.push(event)
  }
 }
 return plans
}

export function notePitchWindow(plan:NotePitchPlan|undefined,start:number,end:number,secondsPerStep:number):NotePitchEnvelope|undefined{
 if(!plan||!plan.ramps.length||end<=start)return
 const initial=(pitchAt(plan,start)-plan.base)*100
 const ramps=plan.ramps.flatMap(r=>{
  if(r.end<=start||r.start>=end)return []
  const a=Math.max(start,r.start),b=Math.min(end,r.end)
  return [{at:(a-start)*secondsPerStep,end:(b-start)*secondsPerStep,cents:(pitchAt(plan,b)-plan.base)*100}]
 })
 return initial||ramps.length?{initial,ramps}:undefined
}

export function applyNotePitchEnvelope(param:AudioParam,envelope:NotePitchEnvelope|undefined,time:number){
 if(!envelope)return
 const base=param.value
 let current=envelope.initial
 param.setValueAtTime(base+current,time)
 for(const ramp of envelope.ramps){
  if(ramp.end<=ramp.at)continue
  param.setValueAtTime(base+current,time+ramp.at)
  param.linearRampToValueAtTime(base+ramp.cents,time+ramp.end)
  current=ramp.cents
 }
}
