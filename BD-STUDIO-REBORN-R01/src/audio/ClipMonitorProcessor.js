class ClipMonitorProcessor extends AudioWorkletProcessor {
 constructor() {
  super()
  this.since=0
  this.peak=0
  this.held=0
  this.over=false
  this.epoch=0
  this.port.onmessage=({data})=>{
   if(typeof data?.reset!=='number')return
   this.epoch=data.reset;this.peak=0;this.held=0;this.over=false;this.since=0
  }
 }
 process(inputs,outputs) {
  const block=inputs[0]
  for(const channel of block)for(let i=0;i<channel.length;i++){
   const x=Math.abs(channel[i]);if(x>this.peak)this.peak=x
  }
  this.held=Math.max(this.held,this.peak)
  const fresh=this.peak>=1&&!this.over
  this.over||=fresh
  this.since+=outputs[0]?.[0]?.length??128
  if(fresh||this.since>=sampleRate/20){
   this.port.postMessage({peak:this.peak,held:this.held,over:this.over,epoch:this.epoch})
   this.peak=0;this.since=0
  }
  // An analysis-only branch. Web Audio initializes each output frame to zero.
  return true
 }
}
registerProcessor('bd-master-clip-monitor',ClipMonitorProcessor)
