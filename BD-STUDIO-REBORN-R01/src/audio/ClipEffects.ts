export type ClipSampleEffects={normalize?:boolean;removeDC?:boolean;reversePolarity?:boolean;swapStereo?:boolean}
export const clipPan=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?Math.max(-100,Math.min(100,value)):0
const effectsBySource=new WeakMap<AudioBuffer,Map<number,AudioBuffer>>()

/** Always process from the unchanged source. Avoid baking settings into the stored project audio. */
export function clipEffectBuffer(buffer:AudioBuffer,options?:ClipSampleEffects){
 const flags=(options?.removeDC===true?1:0)|(options?.normalize===true?2:0)|(options?.reversePolarity===true?4:0)|(options?.swapStereo===true&&buffer.numberOfChannels>=2?8:0)
 if(!flags)return buffer
 const variants=effectsBySource.get(buffer)??new Map<number,AudioBuffer>()
 const cached=variants.get(flags);if(cached)return cached
 const channels=buffer.numberOfChannels,frames=buffer.length
 const result=new AudioBuffer({numberOfChannels:channels,length:frames,sampleRate:buffer.sampleRate})
 let peak=0
 for(let ch=0;ch<channels;ch++){
  const src=buffer.getChannelData(flags&8&&ch<2?1-ch:ch),dst=result.getChannelData(ch)
  let dc=0
  if(flags&1){for(let i=0;i<frames;i++)dc+=src[i];dc/=frames}
  for(let i=0;i<frames;i++){
   const value=(src[i]-dc)*(flags&4?-1:1)
   dst[i]=value
   if(flags&2)peak=Math.max(peak,Math.abs(value))
  }
 }
 if(flags&2&&peak>1e-8){
  const gain=.98/peak
  for(let ch=0;ch<channels;ch++){
   const dst=result.getChannelData(ch)
   for(let i=0;i<frames;i++)dst[i]*=gain
  }
 }
 // Bound variants for editing multiple clips derived from a large source.
 if(variants.size>=2){const first=variants.keys().next().value;if(first!==undefined)variants.delete(first)}
 variants.set(flags,result);effectsBySource.set(buffer,variants)
 return result
}
