export type InsertSignal={before:number;after:number}
export const noInsertSignal:InsertSignal={before:-90,after:-90}
export function attachInsertSignal(ctx:BaseAudioContext,node:AudioNode){
 const upmix=ctx.createGain(),split=ctx.createChannelSplitter(2)
 upmix.channelCount=2;upmix.channelCountMode='explicit';upmix.channelInterpretation='speakers'
 const analysers=[ctx.createAnalyser(),ctx.createAnalyser()]
 analysers.forEach((meter,c)=>{meter.fftSize=1024;split.connect(meter,c)})
 node.connect(upmix).connect(split)
 const samples=new Float32Array(1024)
 return {
  read:()=>{let peak=0;for(const meter of analysers){meter.getFloatTimeDomainData(samples);for(const sample of samples)peak=Math.max(peak,Math.abs(sample))}
   return 20*Math.log10(Math.max(peak,10**(-90/20)))},
  stop:()=>{try{node.disconnect(upmix)}catch{/* input topology already replaced */}upmix.disconnect();split.disconnect()},
 }
}
