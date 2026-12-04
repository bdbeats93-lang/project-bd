import masterPitchUrl from './MasterPitchProcessor.js?url&no-inline'

export const MASTER_PITCH_LATENCY=2048
export type MasterPitchStatus='idle'|'loading'|'ready'|'unavailable'
export const masterSemitones=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?Math.max(-12,Math.min(12,Math.round(value))):0
const registrations=new WeakMap<BaseAudioContext,Promise<void>>()
export async function createMasterPitch(ctx:BaseAudioContext,amount:number){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw Error('Master Pitch needs AudioWorklet support')
 let registration=registrations.get(ctx)
 if(!registration){registration=ctx.audioWorklet.addModule(masterPitchUrl);registrations.set(ctx,registration)}
 await registration
 return new AudioWorkletNode(ctx,'bd-master-pitch',{
  numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',
  parameterData:{semitones:masterSemitones(amount)}
 })
}
