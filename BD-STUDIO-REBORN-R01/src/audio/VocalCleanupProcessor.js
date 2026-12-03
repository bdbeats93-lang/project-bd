// Stereo-linked time-domain expansion and split-band de-essing; same graph live/offline.
class VocalCleanupProcessor extends AudioWorkletProcessor {
 static get parameterDescriptors(){
  return [['threshold',-42,-72,0],['range',24,0,60],['ratio',3,1,16],['attack',3,.3,100],['release',140,15,650],['frequency',75,20,14500],['width',1.3,.5,4]].map(([name,defaultValue,minValue,maxValue])=>({name,defaultValue,minValue,maxValue,automationRate:'k-rate'}))
 }
 constructor(options){
  super()
  this.gate=options.processorOptions.kind==='noiseGate'
  this.detector=0
  this.gainDb=0
  this.sampleCount=0
  this.z1=new Float32Array(2)
  this.z2=new Float32Array(2)
  this.detectorUp=Math.exp(-1/(.001*sampleRate))
  this.detectorDown=Math.exp(-1/((this.gate?.015:.009)*sampleRate))
  this.frequency=0;this.width=0
 }
 configure(p){
  this.threshold=p.threshold[0]
  this.range=p.range[0]
  this.ratio=p.ratio[0]
  const attack=p.attack[0],release=p.release[0],frequency=p.frequency[0],width=p.width[0]
  if(attack!==this.attackMs){this.attackMs=attack;this.attack=Math.exp(-1/((attack/1000)*sampleRate))}
  if(release!==this.releaseMs){this.releaseMs=release;this.release=Math.exp(-1/((release/1000)*sampleRate))}
  if(frequency===this.frequency&&width===this.width)return
  this.frequency=frequency;this.width=width
  const w=2*Math.PI*Math.min(sampleRate*.46,frequency)/sampleRate,c=Math.cos(w)
  const alpha=Math.sin(w)/(2*(this.gate?Math.SQRT1_2:width)),inv=1/(1+alpha)
  this.b0=(this.gate?(1+c)/2:alpha)*inv
  this.b1=this.gate?-(1+c)*inv:0
  this.b2=(this.gate?(1+c)/2:-alpha)*inv
  this.a1=-2*c*inv
  this.a2=(1-alpha)*inv
 }
 filter(x,i){
  const y=this.b0*x+this.z1[i]
  this.z1[i]=this.b1*x-this.a1*y+this.z2[i]
  this.z2[i]=this.b2*x-this.a2*y
  return y
 }
 process(inputs,outputs,parameters){
  this.configure(parameters)
  const input=inputs[0],output=outputs[0]
  if(!output?.length)return true
  const lout=output[0],rout=output[1],lin=input?.[0],rin=input?.[1]??lin
  for(let i=0;i<lout.length;i++){
   const l=lin?.[i]??0,r=rin?.[i]??0
   const x=this.filter(l,0),y=this.filter(r,1)
   const level=Math.max(Math.abs(x),Math.abs(y))
   const follow=level>this.detector?this.detectorUp:this.detectorDown
   this.detector=level+(this.detector-level)*follow
   const db=20*Math.log10(Math.max(1e-8,this.detector))
   const goal=-Math.min(this.range,this.gate?Math.max(0,this.threshold-db)*(this.ratio-1):Math.max(0,db-this.threshold)*(1-1/this.ratio))
   const smooth=(this.gate?goal>this.gainDb:goal<this.gainDb)?this.attack:this.release
   this.gainDb=goal+(this.gainDb-goal)*smooth
   const gain=10**(this.gainDb/20)
   lout[i]=this.gate?x*gain:l+x*(gain-1)
   if(rout)rout[i]=this.gate?y*gain:r+y*(gain-1)
  }
  this.sampleCount+=lout.length
  if(this.sampleCount>=sampleRate/24){this.sampleCount=0;this.port.postMessage(this.gainDb)}
  return true
 }
}
registerProcessor('bd-vocal-cleanup-r13',VocalCleanupProcessor)
