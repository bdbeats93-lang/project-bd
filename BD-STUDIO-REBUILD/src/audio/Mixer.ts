export type StripSettings = { level:number; pan:number; mute:boolean; solo:boolean; low:number; mid:number; high:number; compressor:boolean; reverb:number; delay:number; limiter:boolean }
export const defaultStrip = ():StripSettings => ({level:100,pan:0,mute:false,solo:false,low:0,mid:0,high:0,compressor:false,reverb:0,delay:0,limiter:false})
export class MixerBus {
 input:GainNode; meter:AnalyserNode; private low:BiquadFilterNode; private mid:BiquadFilterNode; private high:BiquadFilterNode; private comp:DynamicsCompressorNode; private limit:DynamicsCompressorNode; private pan:StereoPannerNode; private fader:GainNode; private wet:GainNode; private echo:GainNode; private delay:DelayNode; private feedback:GainNode; private data:Float32Array<ArrayBuffer>;
 constructor(private ctx:BaseAudioContext, output:AudioNode){
 this.input=ctx.createGain(); this.low=ctx.createBiquadFilter();this.low.type='lowshelf';this.low.frequency.value=180;
 this.mid=ctx.createBiquadFilter();this.mid.type='peaking';this.mid.frequency.value=1200;this.mid.Q.value=.8;
 this.high=ctx.createBiquadFilter();this.high.type='highshelf';this.high.frequency.value=5000;
 this.comp=ctx.createDynamicsCompressor();this.limit=ctx.createDynamicsCompressor();this.pan=ctx.createStereoPanner();this.fader=ctx.createGain();this.meter=ctx.createAnalyser();this.meter.fftSize=512;this.data=new Float32Array(512);
 this.input.connect(this.low).connect(this.mid).connect(this.high).connect(this.comp).connect(this.limit).connect(this.pan).connect(this.fader).connect(this.meter).connect(output);
 const conv=ctx.createConvolver(), impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.5),ctx.sampleRate);for(let c=0;c<2;c++){const a=impulse.getChannelData(c);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,3)}conv.buffer=impulse;this.wet=ctx.createGain();this.comp.connect(conv).connect(this.wet).connect(this.limit);
 this.delay=ctx.createDelay(2);this.delay.delayTime.value=.25;this.feedback=ctx.createGain();this.feedback.gain.value=.28;this.echo=ctx.createGain();this.comp.connect(this.delay);this.delay.connect(this.feedback).connect(this.delay);this.delay.connect(this.echo).connect(this.limit);this.apply(defaultStrip(),false,120);
 }
 apply(s:StripSettings, silent:boolean,bpm:number){const t=this.ctx.currentTime;const set=(p:AudioParam,v:number)=>p.setTargetAtTime(v,t,.015);set(this.low.gain,s.low);set(this.mid.gain,s.mid);set(this.high.gain,s.high);set(this.pan.pan,s.pan/100);set(this.fader.gain,silent||s.mute?0:s.level/100);set(this.wet.gain,s.reverb/100*.65);set(this.echo.gain,s.delay/100*.65);set(this.delay.delayTime,60/bpm/2);set(this.comp.threshold,s.compressor?-20:0);set(this.comp.ratio,s.compressor?4:1);set(this.limit.threshold,s.limiter?-2:0);set(this.limit.ratio,s.limiter?20:1);set(this.limit.attack,.003);set(this.limit.release,.08);}
 peak(){this.meter.getFloatTimeDomainData(this.data);let p=0;for(const x of this.data)p=Math.max(p,Math.abs(x));return Math.max(0,Math.min(1,(20*Math.log10(Math.max(p,.001))+60)/60));}
}
