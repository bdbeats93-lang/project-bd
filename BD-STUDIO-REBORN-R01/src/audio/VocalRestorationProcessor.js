/*
 * Two band-selective attenuators and a saturator. Zero amounts are sample-exact
 * bypass; detectors remain warm. Stereo shares gain to keep the image stable.
 */
const clamp=x=>Math.max(0,Math.min(1,x))
class VocalRestoration extends AudioWorkletProcessor {
 static get parameterDescriptors(){
  return ['plosive','breath','warmth'].map(name=>({name,defaultValue:0,minValue:0,maxValue:name==='warmth'?100:24,automationRate:'k-rate'}))
 }
 constructor(){
  super()
  this.low=[];this.high=[];this.z1=[];this.z2=[]
  this.lowA=1-Math.exp(-2*Math.PI*180/sampleRate)
  const w=2*Math.PI*1900/sampleRate,c=Math.cos(w),alpha=Math.sin(w)/Math.SQRT2
  this.b0=(1+c)*.5/(1+alpha);this.b1=-2*this.b0
  this.a1=-2*c/(1+alpha);this.a2=(1-alpha)/(1+alpha)
  this.fast=1-Math.exp(-1/(.002*sampleRate))
  this.medium=1-Math.exp(-1/(.015*sampleRate))
  this.slow=1-Math.exp(-1/(.06*sampleRate))
  this.broad=0;this.bass=0;this.air=0;this.plosiveGain=1;this.breathGain=1
 }
 process(inputs,outputs,p){
  const source=inputs[0],out=outputs[0];if(!out?.length)return true
  const plosive=p.plosive[0],breath=p.breath[0],warmth=p.warmth[0]/100
  const drive=1+3.6*warmth
  for(let i=0;i<out[0].length;i++){
   let total=0,bass=0,air=0
   for(let c=0;c<out.length;c++){
    const x=(source[c]||source[0])?.[i]??0
    const l=this.low[c]=(this.low[c]||0)+(x-(this.low[c]||0))*this.lowA
    const h=this.high[c]=this.b0*x+(this.z1[c]||0)
    this.z1[c]=this.b1*x-this.a1*h+(this.z2[c]||0)
    this.z2[c]=this.b0*x-this.a2*h
    total=Math.max(total,Math.abs(x));bass=Math.max(bass,Math.abs(l));air=Math.max(air,Math.abs(h))
   }
   this.broad+=(total-this.broad)*(total>this.broad?this.fast:this.slow)
   this.bass+=(bass-this.bass)*(bass>this.bass?this.fast:this.medium)
   this.air+=(air-this.air)*(air>this.air?this.medium:this.slow)
   const lf=clamp((this.bass/Math.max(.00001,this.broad)-.48)/.34)*clamp((this.bass-.027)/.09)
   const hf=clamp((this.air/Math.max(.00001,this.broad)-.37)/.32)*clamp((.14-this.broad)/.105)*clamp((this.air-.002)/.008)
   const a=10**(-plosive*lf/20),b=10**(-breath*hf/20)
   this.plosiveGain+=(a-this.plosiveGain)*(a<this.plosiveGain?this.fast:this.medium)
   this.breathGain+=(b-this.breathGain)*(b<this.breathGain?this.medium:this.slow)
   for(let c=0;c<out.length;c++){
    const x=(source[c]||source[0])?.[i]??0
    const y=x-(plosive?(1-this.plosiveGain)*this.low[c]:0)-(breath?(1-this.breathGain)*this.high[c]:0)
    out[c][i]=warmth?y+warmth*.8*(Math.tanh(y*drive)/drive-y):y
   }
  }
  return true
 }
}
registerProcessor('bd-vocal-restoration',VocalRestoration)
