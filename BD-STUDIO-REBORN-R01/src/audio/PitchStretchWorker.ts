import {stretchKeepingPitch} from './PitchStretchDSP'
export type StretchRequest={id:number;channels:Float32Array<ArrayBuffer>[];rate:number;sampleRate:number;outputLength:number}
type Reply={id:number;channels?:Float32Array<ArrayBuffer>[];error?:string}
const worker=self as unknown as {onmessage:(e:MessageEvent<StretchRequest>)=>void;postMessage:(payload:Reply,transfer?:Transferable[])=>void}
worker.onmessage=({data})=>{
 try{const channels=stretchKeepingPitch(data.channels,data.sampleRate,data.outputLength,data.rate);worker.postMessage({id:data.id,channels},channels.map(ch=>ch.buffer))}
 catch(error){worker.postMessage({id:data.id,error:error instanceof Error?error.message:'Unable to stretch audio'})}
}
