import {fxNames,type FXKind,type FXSlot} from '../audio/Mixer'
import {vocalBanks} from './VocalBanks'
import {toneBanks} from './ToneBanks'
import {spaceBanks} from './SpaceBanks'
export type EffectPreset={name:string;category:string;description:string;slot:FXSlot}
export const effectBanks:Record<FXKind,readonly EffectPreset[]>={...vocalBanks,...toneBanks,...spaceBanks}
export const factoryEffects=Object.keys(fxNames) as FXKind[]
