import {applyNotePitchEnvelope,type NotePitchEnvelope} from './NoteGlide'
import {attachBassFX,bassValue} from './Subforge'
import {findTrapPatch,trapSources} from './TrapBank'
export type Instrument = 'BD SYNTH'|'BD KEYS'|'BD 808 LAB'|'BD SAMPLER'
export type VoiceSettings={instrument:Instrument;wave:OscillatorType;attack:number;decay:number;sustain:number;release:number;cutoff:number;drive:number;presetId?:string;bassVibrato?:number;bassGate?:number;bassRoom?:number;bassEcho?:number;bassTune?:number;bassResonance?:number}
export const defaultVoice:VoiceSettings={instrument:'BD KEYS',wave:'triangle',attack:.008,decay:.25,sustain:.45,release:.18,cutoff:6500,drive:0}
/** A fixed duration is used by sequencer/MIDI preview; null sustains until release. */
export function voice(ctx:BaseAudioContext,out:AudioNode,s:VoiceSettings,pitch:number,duration:number|null,velocity:number,time:number,sample?:AudioBuffer,pan=0,pitchEnvelope?:NotePitchEnvelope):(() => void)|undefined {
 if(s.instrument==='BD SAMPLER'&&!sample)return;
 const amp=ctx.createGain(),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=s.cutoff;
 const panner=pan?ctx.createStereoPanner():undefined
 if(panner){panner.pan.value=pan;filter.connect(panner).connect(amp)}else filter.connect(amp);
 const peak=Math.max(.0001,velocity/100*.24),a=duration===null?s.attack:Math.min(duration*.5,s.attack),d=duration===null?s.decay:Math.min(s.decay,Math.max(0,duration-a)),sustain=peak*s.sustain;
 amp.gain.setValueAtTime(.0001,time);amp.gain.linearRampToValueAtTime(peak,time+a);amp.gain.linearRampToValueAtTime(sustain,time+a+d);
 if(duration!==null){amp.gain.setValueAtTime(sustain,time+duration);amp.gain.linearRampToValueAtTime(0,time+duration+s.release)}
 let input:AudioNode=filter;if(s.drive>0){const sh=ctx.createWaveShaper();const curve=new Float32Array(1024);for(let i=0;i<curve.length;i++){const x=i/511.5-1;curve[i]=Math.tanh(x*(1+s.drive*12))/Math.tanh(1+s.drive*12)}sh.curve=curve;sh.connect(filter);input=sh}
 const sources: AudioScheduledSourceNode[]=[];
 const patch=findTrapPatch(s.presetId),auxiliary:AudioNode[]=[];
 let ended=false,released=false;
 const cleanup=()=>{ended=true;for(const src of sources)src.disconnect();for(const node of auxiliary)node.disconnect();amp.disconnect();filter.disconnect();panner?.disconnect();if(input!==filter)input.disconnect()};
 if(s.instrument==='BD SAMPLER'){
   const src=ctx.createBufferSource();src.buffer=sample!;src.playbackRate.value=2**((pitch-60)/12);src.connect(input);sources.push(src)
 }else if(patch&&patch.settings.instrument===s.instrument){
   const layers=trapSources(ctx,input,patch,s,pitch,time);sources.push(...layers.sources);auxiliary.push(...layers.nodes)
 }else{
   const freq=440*2**((pitch-69)/12),osc=ctx.createOscillator();osc.type=s.instrument==='BD 808 LAB'?'sine':s.wave;osc.frequency.value=freq;
   if(s.instrument==='BD 808 LAB'){osc.frequency.setValueAtTime(freq*1.6,time);osc.frequency.exponentialRampToValueAtTime(freq,time+.04)}
   osc.connect(input);sources.push(osc);
   if(s.instrument==='BD KEYS'){
     const harmonic=ctx.createOscillator(),g=ctx.createGain();harmonic.type='sine';harmonic.frequency.value=freq*2;g.gain.setValueAtTime(.25,time);g.gain.exponentialRampToValueAtTime(.001,time+Math.min(.3,duration??.3));harmonic.connect(g);g.connect(input);harmonic.onended=()=>g.disconnect();sources.push(harmonic)
   }
 }
 if(!sources.length){cleanup();return}
 for(const source of sources)if('detune' in source)applyNotePitchEnvelope((source as OscillatorNode|AudioBufferSourceNode).detune,pitchEnvelope,time)
 if(patch?.group==='808 & Sub'&&patch.settings.instrument===s.instrument){
   if(s.bassResonance!==undefined)filter.Q.value=bassValue(s,'bassResonance');attachBassFX(ctx,out,amp,s,sources,auxiliary,time)
 }else amp.connect(out)
 sources[0].onended=cleanup;
 for(const src of sources){src.start(time);if(duration!==null)src.stop(time+duration+s.release+.01)}
 if(duration!==null)return;
 return ()=>{
   if(ended||released)return;released=true;
   const now=Math.max(time,ctx.currentTime),release=Math.max(.005,s.release);
   if(typeof amp.gain.cancelAndHoldAtTime==='function')amp.gain.cancelAndHoldAtTime(now);
   else{
     const elapsed=now-time;
     const current=elapsed<a?.0001+(peak-.0001)*(elapsed/a):elapsed<a+d?peak+(sustain-peak)*(elapsed-a)/d:sustain;
     amp.gain.cancelScheduledValues(now);amp.gain.setValueAtTime(current,now)
   }
   amp.gain.linearRampToValueAtTime(0,now+release);
   for(const src of sources)try{src.stop(now+release+.01)}catch{/* source already ended */}
 }
}
