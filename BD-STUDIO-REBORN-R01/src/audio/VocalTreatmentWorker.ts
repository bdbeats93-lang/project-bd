import {vocalTreatment,type TreatmentRequest} from './VocalTreatment'

self.onmessage=(event:MessageEvent<TreatmentRequest>)=>{
 try{
  const result=vocalTreatment(event.data)
  self.postMessage(result,{transfer:result.channels.map(ch=>ch.buffer)})
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'Could not process this vocal.'})}
}
