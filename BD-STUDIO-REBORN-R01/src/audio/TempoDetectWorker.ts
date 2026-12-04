import {detectTempo} from './TempoDetect'
self.onmessage=(event:MessageEvent<{samples:Float32Array;rate:number}>)=>{
 const {samples,rate}=event.data
 try{self.postMessage({result:detectTempo(samples,rate)})}
 catch{self.postMessage({error:true})}
}
