import {fxNames,type FXKind} from './audio/Mixer'

const type='application/x-bd-studio-native-fx'
let active:{token:string;kind:FXKind}|null=null

export function startMixerPluginDrag(data:DataTransfer,kind:FXKind){
 const token=crypto.randomUUID()
 active={token,kind}
 document.documentElement.dataset.bdNativeFxDrag='true'
 data.effectAllowed='copy'
 data.setData(type,token)
}
export function endMixerPluginDrag(){active=null;delete document.documentElement.dataset.bdNativeFxDrag}
// Browsers protect drag data until drop, so check the in-app session and type on hover.
export function isMixerPluginDrag(data:DataTransfer){
 return active!==null&&data.types.includes(type)
}
export function readMixerPluginDrag(data:DataTransfer):FXKind|null{
 if(!isMixerPluginDrag(data)||!active||data.getData(type)!==active.token)return null
 const {kind}=active
 return Object.hasOwn(fxNames,kind)?kind:null
}
