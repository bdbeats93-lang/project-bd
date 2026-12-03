export type Instrument = 'BD SYNTH'|'BD KEYS'|'BD 808 LAB'|'BD SAMPLER'
export type VoiceSettings={instrument:Instrument;wave:OscillatorType;attack:number;decay:number;sustain:number;release:number;cutoff:number;drive:number}
export const defaultVoice:VoiceSettings={instrument:'BD KEYS',wave:'triangle',attack:.008,decay:.25,sustain:.45,release:.18,cutoff:6500,drive:0}
export function voice(ctx:BaseAudioContext,out:AudioNode,s:VoiceSettings,pitch:number,duration:number,velocity:number,time:number,sample?:AudioBuffer){
 const amp=ctx.createGain(),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=s.cutoff;filter.connect(amp);amp.connect(out);
 const peak=Math.max(.0001,velocity/100*.24),a=Math.min(duration*.5,s.attack),d=Math.min(s.decay,Math.max(0,duration-a)),end=time+duration+s.release;
 amp.gain.setValueAtTime(.0001,time);amp.gain.linearRampToValueAtTime(peak,time+a);amp.gain.linearRampToValueAtTime(peak*s.sustain,time+a+d);amp.gain.setValueAtTime(peak*s.sustain,time+duration);amp.gain.linearRampToValueAtTime(0,end);
 let input:AudioNode=filter;if(s.drive>0){const sh=ctx.createWaveShaper();const curve=new Float32Array(1024);for(let i=0;i<curve.length;i++){const x=i/511.5-1;curve[i]=Math.tanh(x*(1+s.drive*12))/Math.tanh(1+s.drive*12)}sh.curve=curve;sh.connect(filter);input=sh}
 const cleanup=()=>{amp.disconnect();filter.disconnect();if(input!==filter)input.disconnect()};
 if(s.instrument==='BD SAMPLER'){if(!sample){cleanup();return}const src=ctx.createBufferSource();src.buffer=sample;src.playbackRate.value=2**((pitch-60)/12);src.connect(input);src.onended=cleanup;src.start(time);src.stop(end+.01);return}
 const freq=440*2**((pitch-69)/12),osc=ctx.createOscillator();osc.type=s.instrument==='BD 808 LAB'?'sine':s.wave;osc.frequency.value=freq;if(s.instrument==='BD 808 LAB'){osc.frequency.setValueAtTime(freq*1.6,time);osc.frequency.exponentialRampToValueAtTime(freq,time+.04)}osc.connect(input);osc.onended=cleanup;osc.start(time);osc.stop(end+.01);
 if(s.instrument==='BD KEYS'){const harmonic=ctx.createOscillator(),g=ctx.createGain();harmonic.type='sine';harmonic.frequency.value=freq*2;g.gain.setValueAtTime(.25,time);g.gain.exponentialRampToValueAtTime(.001,time+Math.min(.3,duration));harmonic.connect(g);g.connect(input);harmonic.start(time);harmonic.stop(end+.01)}
}
