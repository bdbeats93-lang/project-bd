import {noiseReduce,type TreatmentRequest} from './VocalTreatment'

self.onmessage=(event:MessageEvent<TreatmentRequest>)=>{
 try{
  const {channels,sampleRate,start,end}=event.data
  const valid=noiseReduce(channels,sampleRate,start,end,100)
  if(valid)self.postMessage({channels},{transfer:channels.map(ch=>ch.buffer)})
  else self.postMessage({noProfile:true})
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'Could not process this vocal.'})}
}
