import {infernoPackDefinitions} from '../audio/InfernoPack'
import {fxNames,type FXKind,type FXSlot} from '../audio/Mixer'
import {vocalBanks} from './VocalBanks'
import {toneBanks} from './ToneBanks'
import {spaceBanks} from './SpaceBanks'
import {infernoEqBanks} from './InfernoEqBanks'
import {infernoSpatialBank} from './InfernoSpatialBank'
export type EffectPreset={name:string;category:string;description:string;slot:FXSlot}
const packBanks=Object.fromEntries(Object.entries(infernoPackDefinitions).map(([kind,def])=>[kind,def.presets.map(preset=>({
 name:preset.name,category:def.group,description:def.description,slot:{kind:kind as FXKind,enabled:true,amount:50,infernoPack:preset.values},
}))])) as unknown as Record<import('../audio/InfernoPack').InfernoPackKind,readonly EffectPreset[]>
export const effectBanks:Record<FXKind,readonly EffectPreset[]>={...vocalBanks,...toneBanks,...spaceBanks,...packBanks,...infernoEqBanks,infernoSpatial:infernoSpatialBank}
export const factoryEffects=Object.keys(fxNames) as FXKind[]
