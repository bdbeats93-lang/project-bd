class TreatmentLimiter extends AudioWorkletProcessor{
 static get parameterDescriptors(){
  return [{name:'ceiling',defaultValue:-1,minValue:-18,maxValue:0,automationRate:'k-rate'}]
 }
 constructor(){
  super()
  this.gain=1
  this.release=1-Math.exp(-1/(.045*sampleRate))
 }
 process(inputs,outputs,params){
  const input=inputs[0],output=outputs[0]
  if(!input.length||!output.length)return true
  const peak=Math.pow(10,params.ceiling[0]/20)
  for(let i=0;i<output[0].length;i++){
   let level=0
   for(const channel of input)level=Math.max(level,Math.abs(channel[i]))
   const bound=level>peak?peak/level:1
   this.gain=Math.min(bound,this.gain+(1-this.gain)*this.release)
   for(let c=0;c<output.length;c++)output[c][i]=(input[c]?.[i]??0)*this.gain
  }
  return true
 }
}
registerProcessor('bd-vocal-treatment-ceiling',TreatmentLimiter)
