export type BeatMode='classic'|'punch'|'grit'
export type BeatDriveOptions={mode:BeatMode;mix:number;tone:number;output:number}
export const defaultBeatDrive:BeatDriveOptions={mode:'classic',mix:100,tone:20000,output:0}
const limit=(n:number,min:number,max:number)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):min

export function beatShape(input:number,drive:number,mode:BeatMode){
 const x=limit(input,-1,1),t=limit(drive,0,100)/100
 if(mode==='punch'){
  const threshold=1-.65*t
  return Math.abs(x)<=threshold?x:Math.sign(x)*(threshold+Math.tanh((Math.abs(x)-threshold)*7)/7)
 }
 if(mode==='grit'){
  const stages=Math.round(2048*2**(-7*t)),shaped=(1+t)*x/(1+t*Math.abs(x))
  return Math.round(shaped*stages)/stages
 }
 const k=1+15*t
 return Math.tanh(k*x)/Math.tanh(k)
}

export function createBeatDrive(ctx:BaseAudioContext){
 const input=ctx.createGain(),out=ctx.createGain()
 const shaped=ctx.createWaveShaper(),filter=ctx.createBiquadFilter(),dry=ctx.createGain(),wet=ctx.createGain(),dark=ctx.createGain(),bright=ctx.createGain()
 filter.type='lowpass';filter.Q.value=Math.SQRT1_2
 input.connect(dry).connect(out)
 input.connect(shaped).connect(bright).connect(wet).connect(out)
 shaped.connect(filter).connect(dark).connect(wet)
 let signature=''
 return {input,out,automation:{wet:wet.gain,dry:dry.gain,output:out.gain,frequency:filter.frequency,filtered:dark.gain,unfiltered:bright.gain},nodes:[input,out,shaped,filter,dry,wet,dark,bright],update:(drive:number,settings=defaultBeatDrive)=>{
  const mode=['classic','punch','grit'].includes(settings.mode)?settings.mode:'classic'
  const next=mode+'/'+drive
  if(signature!==next){shaped.curve=Float32Array.from({length:1024},(_,i)=>beatShape(2*i/1023-1,drive,mode));signature=next}
  const blend=limit(settings.mix,0,100)/100,tone=limit(settings.tone,200,20000)
  dry.gain.value=1-blend;wet.gain.value=blend
  filter.frequency.value=Math.min(tone,ctx.sampleRate*.48)
  dark.gain.value=tone<20000?1:0;bright.gain.value=tone<20000?0:1
  out.gain.value=10**(limit(settings.output,-18,12)/20)
 }}
}
