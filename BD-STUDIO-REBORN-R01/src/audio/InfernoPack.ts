import {createTonePack,tonePackDefinitions} from './InfernoTonePack'
import {createMotionPack,motionPackDefinitions} from './InfernoMotionPack'
import type {PackDefinition} from './InfernoPackTypes'
export const infernoPackDefinitions:Readonly<Record<string,PackDefinition>>={...motionPackDefinitions,...tonePackDefinitions}
export type InfernoPackKind=keyof typeof motionPackDefinitions|keyof typeof tonePackDefinitions
export const infernoPackNames=Object.fromEntries(Object.entries(infernoPackDefinitions).map(([id,d])=>[id,d.name])) as Record<InfernoPackKind,string>
export function isInfernoPackKind(kind:string):kind is InfernoPackKind{return Object.hasOwn(infernoPackDefinitions,kind)}
export function packValues(kind:InfernoPackKind,input:Readonly<Record<string,number>>|undefined){
 return Object.fromEntries(infernoPackDefinitions[kind].controls.map(c=>{
  const raw=input?.[c.key];return [c.key,typeof raw==='number'&&Number.isFinite(raw)?Math.min(c.max,Math.max(c.min,raw)):c.initial]
 }))
}
export const createInfernoPack=(ctx:BaseAudioContext,kind:InfernoPackKind)=>createMotionPack(ctx,kind)??createTonePack(ctx,kind)
