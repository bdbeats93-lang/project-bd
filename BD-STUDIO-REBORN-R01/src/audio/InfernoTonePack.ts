import type { PackControl, PackDefinition, PackGraph } from './InfernoPackTypes';

const ctl = (key: string, label: string, min: number, max: number, step: number, initial: number, unit = ''): PackControl => ({ key, label, min, max, step, initial, unit });
const def = (name: string, group: PackDefinition['group'], description: string, controls: PackControl[], a: string, av: number[], b: string, bv: number[]): PackDefinition =>
  ({ name, group, description, controls, presets: [{ name: a, values: Object.fromEntries(controls.map((c, i) => [c.key, av[i]])) }, { name: b, values: Object.fromEntries(controls.map((c, i) => [c.key, bv[i]])) }] });

export const tonePackDefinitions = {
  infernoToneRumble: def('INFERNO · Rumble Cut', 'Tone', 'Clears subsonic handling noise and proximity buildup with a 24 dB/octave filter.', [ctl('freq','Cutoff',20,450,1,80,'Hz'),ctl('q','Resonance',0.5,1.3,0.01,0.71)], 'Voice cleanup',[85,.71],'Thin a double',[155,.7]),
  infernoToneHum: def('INFERNO · Hum Reject', 'Tone', 'Notches mains hum and its next two harmonics without removing the whole low end.', [ctl('freq','Fundamental',45,65,.1,50,'Hz'),ctl('q','Selectivity',2,45,.1,18)], '50 Hz mains',[50,18],'60 Hz mains',[60,18]),
  infernoToneDeEss: def('INFERNO · Split De-Esser', 'Dynamics', 'Compresses only the high band to soften harsh consonants without turning down the low band.', [ctl('freq','Split',2800,11000,10,5800,'Hz'),ctl('threshold','Threshold',-55,-5,.5,-26,'dB'),ctl('ratio','Ratio',1,20,.1,5,':1'),ctl('release','Release',20,260,1,75,'ms')], 'Lead vocal',[6100,-27,4,82],'Bright rap',[4900,-32,7,50]),
  infernoToneTransient: def('INFERNO · Attack Shaper', 'Dynamics', 'Compares fast and slow envelopes to boost or soften sharp attacks.', [ctl('attack','Attack',-100,100,1,28,'%'),ctl('sensitivity','Sensitivity',1,8,.1,3,'×'),ctl('body','Body',20,140,1,65,'ms')], 'Punchy drums',[62,4,60],'Tame hard picks',[-55,3,95]),
  infernoToneParallel: def('INFERNO · Parallel Press', 'Dynamics', 'Blends a compressed signal into the dry signal to add density without flattening every transient.', [ctl('threshold','Threshold',-58,-6,.5,-26,'dB'),ctl('ratio','Ratio',1,20,.1,6,':1'),ctl('release','Release',30,500,1,105,'ms'),ctl('makeup','Wet gain',0,20,.1,6,'dB'),ctl('mix','Mix',0,100,1,32,'%')], 'Lead support',[-28,5,135,7,29],'Drum crush',[-36,12,70,10,36]),
  infernoToneExpander: def('INFERNO · Downward Expander', 'Dynamics', 'Turns down quiet gaps below threshold, with adjustable floor, without cutting loud words.', [ctl('threshold','Threshold',-65,-15,.5,-44,'dB'),ctl('depth','Range',0,48,1,18,'dB'),ctl('release','Envelope',25,360,1,110,'ms')], 'Natural room gaps',[-46,12,140],'Tighter vocal gaps',[-39,25,80]),
  infernoToneClip: def('INFERNO · Peak Clipper', 'Dynamics', 'Oversampled hard clipping reduces peaks, with independent drive and output ceiling.', [ctl('drive','Drive',0,18,.1,3,'dB'),ctl('ceiling','Ceiling',-18,0,.1,-1,'dB')], 'Trim drum peaks',[2,-1],'Dense drum bus',[7,-2.5]),
  infernoToneMultiband: def('INFERNO · Three-Band Press', 'Dynamics', 'Three independent compressors react separately to bass, midrange and treble.', [ctl('low','Low threshold',-55,0,.5,-18,'dB'),ctl('mid','Mid threshold',-55,0,.5,-21,'dB'),ctl('high','High threshold',-55,0,.5,-24,'dB'),ctl('ratio','Ratio',1,12,.1,3,':1')], 'Control a vocal bus',[-15,-23,-28,3.8],'Glue a beat',[-24,-18,-19,2.1]),
  infernoToneExciter: def('INFERNO · Air Exciter', 'Tone', 'Adds an adjustable layer of high-band harmonics, leaving the full-range dry signal intact.', [ctl('freq','Air split',1600,9500,10,4300,'Hz'),ctl('drive','Drive',0,24,.1,10,'dB'),ctl('mix','Level',0,65,1,17,'%')], 'Silky vocal air',[4950,11,18],'Detail for hats',[3100,14,24]),
} satisfies Record<string, PackDefinition>;

const db = (d: number) => 10 ** (d / 20);
const curve = (size: number, fn: (x: number) => number) => Float32Array.from({ length: size }, (_, i) => fn(i * 2 / (size - 1) - 1));

export function createTonePack(ctx: BaseAudioContext, kind: string): PackGraph | undefined {
  if (!Object.hasOwn(tonePackDefinitions, kind)) return undefined;
  const definition = tonePackDefinitions[kind as keyof typeof tonePackDefinitions];
  const nodes: AudioNode[] = [];
  const own = <T extends AudioNode>(n: T) => { nodes.push(n); return n; };
  const gain = (v = 1) => { const n = own(ctx.createGain()); n.gain.value = v; return n; };
  const input = gain(), out = gain();
  const link = (...xs: AudioNode[]) => { for (let i = 1; i < xs.length; i++) xs[i-1].connect(xs[i]); };
  const filter = (type: BiquadFilterType, freq: number, q = Math.SQRT1_2) => {
    const n = own(ctx.createBiquadFilter()); n.type = type; n.frequency.value = Math.min(freq, ctx.sampleRate * .48); n.Q.value = type === 'lowpass' || type === 'highpass' ? 20 * Math.log10(q) : q; return n;
  };
  const shape = (fn: (x: number) => number, oversample: OverSampleType = 'none') => {
    const n = own(ctx.createWaveShaper()); n.curve = curve(4097, fn); n.oversample = oversample; return n;
  };
  const set = (p: AudioParam, value: number) => {
    // Smooth parameter changes during real-time automation; offline graphs start at the requested setting.
    if (ctx.currentTime === 0) p.value = value;
    else { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(value, ctx.currentTime, .02); }
  };
  const cutoff = (n: BiquadFilterNode, v: number) => set(n.frequency, Math.min(v, ctx.sampleRate * .48));
  const split = (source: AudioNode, freq: number) => {
    const lo = filter('lowpass',freq), hi = filter('highpass',freq);
    const low = filter('lowpass',freq), high = filter('highpass',freq);
    link(source,lo,low); link(source,hi,high);
    return { low, high, tune: (f: number) => [lo,hi,low,high].forEach(n => cutoff(n,f)) };
  };
  const detector = (source: AudioNode) => {
    // Upmix mono first, and rectify before summing so anti-phase stereo never cancels.
    const stereo = gain();
    stereo.channelCount = 2; stereo.channelCountMode = 'explicit'; stereo.channelInterpretation = 'speakers';
    const channels = own(ctx.createChannelSplitter(2));
    link(source,stereo,channels);
    const sum = gain(.5);
    for (let i = 0; i < 2; i++) {
      const abs = shape(Math.abs);
      channels.connect(abs, i);
      abs.connect(sum);
    }
    return sum;
  };
  const compressed = (source: AudioNode, speed: number) => {
    const rect = detector(source), envelope = filter('lowpass',16,.55), transfer = shape(() => 1);
    const amplifier = gain(0), smoothing = filter('lowpass',speed,.65);
    const delay = own(ctx.createDelay(.05));
    delay.delayTime.value=.006;
    link(rect,envelope,transfer,smoothing);
    smoothing.connect(amplifier.gain);
    link(source,delay,amplifier);
    let lastThreshold = NaN, lastRatio = NaN;
    return {
      out: amplifier,
      configure(threshold: number, ratio: number, release: number) {
        cutoff(envelope,2.5/Math.max(.015,release));
        if (threshold === lastThreshold && ratio === lastRatio) return;
        lastThreshold=threshold; lastRatio=ratio;
        transfer.curve=curve(2049,x => {
          const level = 20 * Math.log10(Math.max(1e-6,x * Math.PI / 2));
          const over=level-threshold;
          const soft=over <= -3 ? 0 : over >= 3 ? over : (over+3)**2 / 12;
          return db(-soft * (1-1/ratio));
        });
      },
    };
  };
  let update: (v: Readonly<Record<string, number>>) => void;
  switch (kind) {
    case 'infernoToneRumble': {
      const a = filter('highpass',80,.54), b = filter('highpass',80,1.31);
      link(input,a,b,out);
      update = v => { cutoff(a,v.freq); cutoff(b,v.freq); set(a.Q,20*Math.log10(.54*v.q/.71)); set(b.Q,20*Math.log10(1.31*v.q/.71)); };
      break;
    }
    case 'infernoToneHum': {
      const fs = [1,2,3].map(h => filter('notch',50*h,18)); link(input,...fs,out);
      update = v => fs.forEach((f,i) => { cutoff(f,v.freq*(i+1)); set(f.Q,v.q); });
      break;
    }
    case 'infernoToneDeEss': {
      const band = split(input,5800), c = compressed(band.high,75);
      // Match the compressor's look-ahead delay on the low branch.
      const delay = own(ctx.createDelay(.05)); delay.delayTime.value=.006;
      link(band.low,delay,out); link(c.out,out);
      update = v => { band.tune(v.freq); c.configure(v.threshold,v.ratio,v.release/1000); };
      break;
    }
    case 'infernoToneTransient': {
      const rect = detector(input), fast = filter('lowpass',70,.55), slow = filter('lowpass',8,.55), invert = gain(-1);
      const adjust = gain(), sensitivity = gain(), effect = gain();
      link(rect,fast,sensitivity); link(rect,slow,invert,sensitivity);
      link(sensitivity,shape(x => Math.max(0, Math.min(.95,x))),adjust);
      adjust.connect(effect.gain); link(input,effect,out);
      update = v => { set(adjust.gain,v.attack/100); set(sensitivity.gain,v.sensitivity * 1.6); cutoff(slow,1000/(v.body*2.7)); };
      break;
    }
    case 'infernoToneParallel': {
      const c = compressed(input,50), wet = gain(), dry = gain();
      const delay = own(ctx.createDelay(.05)); delay.delayTime.value=.006;
      link(c.out,wet,out); link(input,delay,dry,out);
      update = v => { c.configure(v.threshold,v.ratio,v.release/1000); set(dry.gain,1-v.mix/100); set(wet.gain,db(v.makeup)*v.mix/100); };
      break;
    }
    case 'infernoToneExpander': {
      const envelope = filter('lowpass',7,.55), boost = gain(), opening = gain(), gate = gain();
      link(detector(input),envelope,boost,shape(x => { const p = Math.max(0,Math.min(1,(x-.32)/.68)); return p*p*(3-2*p); }),opening);
      opening.connect(gate.gain); link(input,gate,out);
      update = v => { const floor=db(-v.depth); set(boost.gain,1.57/db(v.threshold)); cutoff(envelope,1000/(v.release*2.5)); set(gate.gain,floor); set(opening.gain,1-floor); };
      break;
    }
    case 'infernoToneClip': {
      const drive = gain(), ceiling = gain();
      link(input,drive,shape(x=>x,'4x'),ceiling,out);
      update = v => { set(drive.gain,db(v.drive-v.ceiling)); set(ceiling.gain,db(v.ceiling)); };
      break;
    }
    case 'infernoToneMultiband': {
      const first=split(input,220), second=split(first.high,3400);
      // Match the 3.4 kHz crossover's phase response on the low band as well.
      const allpass=filter('allpass',3400);
      link(first.low,allpass);
      const low=compressed(allpass,35), mid=compressed(second.low,50), high=compressed(second.high,70);
      link(low.out,out); link(mid.out,out); link(high.out,out);
      update = v => { low.configure(v.low,v.ratio,.15); mid.configure(v.mid,v.ratio,.09); high.configure(v.high,v.ratio,.066); };
      break;
    }
    case 'infernoToneExciter': {
      const hp = filter('highpass',4300), clip=shape(x=>.72*Math.tanh(3*x*x)+.28*x*x*x,'4x'), drive=gain(), wet=gain();
      const post=filter('highpass',4300);
      link(input,out); link(input,hp,drive,clip,post,wet,out);
      update = v => { cutoff(hp,v.freq); cutoff(post,v.freq); set(drive.gain,db(v.drive)); set(wet.gain,v.mix/100); };
      break;
    }
    default: return undefined;
  }
  const normalized = (values: Readonly<Record<string,number>>) => Object.fromEntries(definition.controls.map(c => [
    c.key, Number.isFinite(values[c.key]) ? Math.min(c.max,Math.max(c.min,values[c.key])) : c.initial,
  ]));
  update(normalized({}));
  return { input, out, nodes, update: values => update(normalized(values)) };
}
