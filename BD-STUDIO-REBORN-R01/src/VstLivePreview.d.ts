import type {AudioEngine,DrumChannel} from './audio/AudioEngine'
import type {PluginSelection,VstProjectBinding} from './ExternalVst'
export function syncVstStatus(element:HTMLElement|null):void
export function savedVstBinding():VstProjectBinding|null
export function setVstProjectBinding(engine:AudioEngine,value:unknown):void
export function forgetVstProjectBinding(engine:AudioEngine):void
export function collectVstProjectBinding():Promise<VstProjectBinding|undefined>
export function beginVstLive(engine:AudioEngine,selection:PluginSelection,channel?:DrumChannel):Promise<void>
export function auditionVstLive(engine:AudioEngine,note:number):boolean
export function scheduleVstLive(engine:AudioEngine,note:number,duration:number,velocity:number,time:number):boolean
export function scheduleRackVst(engine:AudioEngine,channelId:string,note:number,duration:number,velocity:number,time:number,target:AudioNode):boolean
export function stopVstTransport(engine:AudioEngine):void
export function stopVstLive(engine:AudioEngine):void

