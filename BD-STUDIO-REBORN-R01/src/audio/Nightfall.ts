import type {TrapLayer,TrapPatch,TrapGroup} from './TrapBank'

type Wave=TrapLayer['wave']
const m=(ratio:number,level:number,decay?:number,wave:Wave='sine'):TrapLayer=>({wave,ratio,level,decay})
const spread=(wave:Wave,ratio:number,level:number,detune:number,pan:number):TrapLayer=>({wave,ratio,level,detune,pan})
const fm=(level:number,ratio:number,index:number,decay:number,carrier=1):TrapLayer=>({...m(carrier,level),fm:{ratio,index,decay}})
const fall=(level:number,drop:number,ratio=1,wave:Wave='sine'):TrapLayer=>({...m(ratio,level,undefined,wave),drop})
const groups={
 'Pianos & Keys':'BD KEYS','Electric Keys':'BD KEYS','Guitars & Plucks':'BD SYNTH','Pads':'BD SYNTH',
 'Bells & Mallets':'BD SYNTH','Melodic Synths':'BD SYNTH','808 & Sub':'BD 808 LAB',
} as const satisfies Record<TrapGroup,TrapPatch['settings']['instrument']>

type Settings=[wave:OscillatorType,attack:number,decay:number,sustain:number,release:number,cutoff:number,drive:number]
function patch(id:string,name:string,group:TrapGroup,description:string,[wave,attack,decay,sustain,release,cutoff,drive]:Settings,layers:TrapLayer[],
 bass?:TrapPatch['subforge'],motion?:Pick<TrapPatch['settings'],'bassVibrato'|'bassGate'|'bassResonance'|'bassEcho'|'bassRoom'>):TrapPatch{
 const primary=layers.findIndex(l=>l.wave===wave||l.wave==='main')
 layers=layers.map((l,i)=>i===primary?{...l,wave:'main'}:l)
 return {id:'nf-'+id,name,group,description,collection:'NIGHTFALL',layers,subforge:bass,transpose:bass?-12:undefined,
  settings:{instrument:groups[group],wave,attack,decay,sustain,release,cutoff,drive,...motion}}
}

/** Original synth recipes. No recordings, external libraries, or licensed plug-ins. */
export const nightfallBank:TrapPatch[]=[
 // Piano: changing the relative decay of struck partials produces felt, upright and concert profiles.
 patch('rain-room','Rain Room Felt','Pianos & Keys','Muted trap piano with a soft felt attack and dark body.',
 ['triangle',.012,.72,.24,.46,2450,.018],[m(1,.77,undefined,'main'),m(2.003,.16,.31),m(4.022,.075,.09),m(6.11,.043,.049)]),
 patch('broken-upright','Broken Upright','Pianos & Keys','A worn double-strung upright with an audible detuned beat.',
 ['triangle',.004,.62,.27,.25,4200,.046],[m(1,.49,undefined,'main'),spread('triangle',1,.29,-15,-.38),spread('triangle',1,.22,11,.38),m(3.017,.19,.3),m(8.13,.074,.08)]),
 patch('black-marble','Black Marble Grand','Pianos & Keys','Full-range grand-style voicing with a clear hammer transient.',
 ['sine',.003,1.05,.31,.52,7300,.035],[m(1,.71),m(2.001,.31,.95),m(3.008,.19,.61),m(4.029,.13,.31),fm(.12,3,1.65,.10,2.01)]),
 patch('dust-mono','Dust Mono Piano','Pianos & Keys','Dry, focused lo-fi keys with a narrow vintage tone.',
 ['triangle',.008,.39,.2,.17,1510,.108],[m(1,.8,undefined,'main'),m(2,.26,.29,'triangle'),m(3.036,.11,.21)]),
 patch('ice-alley','Ice Alley Piano','Pianos & Keys','Bright prepared-piano sparkle above a short, clean body.',
 ['triangle',.002,.53,.18,.38,8600,.029],[m(1,.64,undefined,'main'),m(2.012,.28,.42),m(4.1,.19,.21),m(9.267,.115,.095),m(13.875,.079,.06)]),
 // Electric keys: FM tine/reed circuits, plus independent organ drawbars and stereo layering.
 patch('motel-tines','Motel Tines','Electric Keys','Round electric-piano tine with a brief FM bark.',
 ['sine',.005,.78,.28,.47,4950,.028],[fm(.76,2,2.5,.24),m(2,.23,.55),m(7.005,.086,.26)]),
 patch('chrome-reeds','Chrome Reeds','Electric Keys','Grainy reed keys with uneven partials and driven mids.',
 ['square',.007,.5,.38,.28,3100,.095],[m(1,.37,undefined,'main'),fm(.48,1,1.3,.52),m(3,.19,.21,'triangle'),m(5.024,.07,.17)]),
 patch('opal-drawbars','Opal Drawbars','Electric Keys','Sustained organ using independent drawbar harmonics.',
 ['sine',.025,.37,.87,.19,6200,.026],[m(1,.52),m(2,.25),m(3,.18),m(4,.13),m(6,.081),spread('sine',8,.061,2,.27)]),
 patch('violet-tines','Violet Tines','Electric Keys','Soft stereo electric piano with a floating octave shimmer.',
 ['sine',.018,.88,.36,.83,6450,.024],[fm(.67,1,1.1,.33),spread('sine',2,.16,-14,-.83),spread('triangle',2,.17,12,.83),m(11.98,.034,.13)]),
 patch('tape-clav','Splice Clav','Electric Keys','Short, percussive clav stabs with a bright front edge.',
 ['square',.002,.18,.13,.11,4200,.085],[m(1,.45,undefined,'main'),fm(.42,3,2.6,.083),m(2.006,.17,.12,'triangle'),m(4.02,.16,.046)]),
 // Synthesized plucked strings, not sampled guitars: transient-to-body modal spectra.
 patch('nylon-wires','Nylon Wires','Guitars & Plucks','Nylon-style fingerpluck with a quiet, rounded release.',
 ['triangle',.005,.48,.22,.21,3900,.021],[m(1,.71,undefined,'main'),m(2,.25,.29),m(3.004,.19,.184),m(5.018,.115,.105),m(7.04,.061,.071)]),
 patch('street-steel','Street Steel','Guitars & Plucks','Bright steel-string style pluck with a sharp pick strike.',
 ['triangle',.002,.7,.22,.35,8100,.053],[m(1,.65,undefined,'main'),m(2.002,.31,.51),m(3.011,.2,.41),m(5.052,.17,.23),fm(.115,1.498,2.4,.08,4.014)]),
 patch('doubled-twelve','Doubled Twelve','Guitars & Plucks','Shimmering twelve-string style octave double spread left and right.',
 ['triangle',.005,.79,.24,.51,6400,.028],[spread('triangle',1,.53,-4,-.23),spread('triangle',2,.24,7,.69),spread('sine',2.006,.21,-9,-.73),m(5.042,.17,.23),m(8.17,.085,.075)]),
 patch('mute-switch','Mute Switch','Guitars & Plucks','Short palm-muted electric pluck for syncopated riffs.',
 ['square',.003,.16,.055,.12,2600,.17],[m(1,.39,undefined,'main'),m(1,.49),m(2,.18,.104),fm(.117,2.014,2.2,.055,2)]),
 patch('ghost-harmonic','Ghost Harmonic','Guitars & Plucks','High-string harmonic with a thin, airy, stereo decay.',
 ['sine',.008,.62,.19,.61,7600,.028],[m(1,.32),m(2,.45,.65),spread('sine',4.002,.18,-9,-.64),spread('sine',4.013,.16,7,.67),m(8.108,.091,.21)]),
 // Spatial pads: width, slow envelopes and detuned/layered registers.
 patch('tunnel-choir','Tunnel Choir','Pads','Dark choir-like harmonic stack tucked behind a lead.',
 ['sine',.19,.76,.76,.77,2900,.034],[m(1,.53),spread('triangle',1,.24,-10,-.61),spread('triangle',1,.23,13,.63),m(3,.17),m(5,.07),m(7,.027)]),
 patch('saturn-glow','Saturn Glow','Pads','High octave wash over a warm center for cinematic chords.',
 ['triangle',.43,1.12,.74,1.19,7800,.023],[m(.5,.31),m(1,.35,undefined,'main'),spread('sine',2,.25,-11,-.92),spread('triangle',2,.22,14,.92),m(4,.055)]),
 patch('night-drive','Night Drive Pad','Pads','Vintage stereo saws with a slow analog-style swell.',
 ['sawtooth',.29,1.1,.83,.94,2100,.046],[m(1,.31,undefined,'main'),spread('sawtooth',1,.22,-17,-.84),spread('sawtooth',1,.21,14,.84),m(.5,.18)]),
 patch('frozen-horizon','Frozen Horizon','Pads','Glass-like FM atmosphere which softens as the note holds.',
 ['sine',.57,1.28,.6,1.4,5700,.019],[fm(.56,2,2.5,1.6),spread('sine',1,.19,-7,-.85),spread('sine',1,.21,11,.85),m(3.998,.064)]),
 patch('afterglow-strings','Afterglow Strings','Pads','Warm slow strings with a fifth and drifting upper voices.',
 ['triangle',.37,.91,.72,1.28,4000,.044],[m(1,.57,undefined,'main'),spread('sawtooth',1,.14,-9,-.65),spread('sawtooth',1,.13,10,.65),m(1.5,.105),m(2,.14,undefined,'triangle')]),
 // Bells and mallets use selectively inharmonic modes with different decay times.
 patch('porcelain','Porcelain Tears','Bells & Mallets','Short ceramic mallet with mellow lower modes.',
 ['sine',.004,.42,.13,.24,4560,.026],[m(1,.71),m(3.02,.25,.24),m(3.91,.16,.106),m(6.62,.08,.064)]),
 patch('frost-chime','Frost Stair Chime','Bells & Mallets','Bright inharmonic chime with a suspended metallic tail.',
 ['sine',.003,1.06,.21,.76,9800,.024],[m(1,.56),m(2.76,.29,.88),m(4.83,.21,.63),m(6.54,.1,.38),m(10.24,.081,.19)]),
 patch('cemetery','Cemetery Bell','Bells & Mallets','Dark bell with a low hum beneath the strike.',
 ['sine',.012,1.3,.22,.88,4750,.053],[m(.5,.34),m(1,.58),m(1.191,.16,.61),m(1.505,.24,.69),m(2.013,.23,.55),m(3.08,.15,.26)]),
 patch('neon-vibes','Neon Vibes','Bells & Mallets','Soft vibraphone-style resonances with airy stereo tails.',
 ['sine',.006,.95,.29,.77,6150,.019],[m(1,.65),spread('sine',1,.11,-8,-.81),spread('sine',1,.13,7,.81),m(4,.20,.43),m(9.22,.072,.16)]),
 patch('amber-marimba','Amber Marimba','Bells & Mallets','Woody, dry mallet for sparse counter-melodies.',
 ['sine',.003,.29,.1,.13,3100,.05],[m(1,.83),m(3.996,.24,.16),m(9.248,.07,.05),m(1.5,.071,.085)]),
 // Melody/lead: distinguish legato leads, formants, narrow mono and big stacked synths.
 patch('alien-flute','Alien Flute','Melodic Synths','Airy sine lead with a whisper-bright onset.',
 ['sine',.048,.41,.69,.36,4850,.027],[m(1,.73),spread('sine',2,.15,-11,-.37),m(3,.075),fm(.097,5.016,1.2,.12,2)]),
 patch('burning-solo','Burning Solo','Melodic Synths','Centered driven lead with a cutting fifth.',
 ['sawtooth',.007,.37,.67,.23,5500,.093],[m(1,.53,undefined,'main'),m(1,.22),m(1.5,.17,undefined,'triangle'),m(2,.16,.55,'square')]),
 patch('voicemail','Voicemail Lead','Melodic Synths','Narrow, nasal lead with a focused retro formant.',
 ['square',.019,.31,.61,.29,2300,.058],[m(1,.5,undefined,'main'),fm(.31,2,1.33,.75),m(3,.19),m(5,.076)]),
 patch('shockwave','Shockwave Lead','Melodic Synths','Wide detuned stacks that bloom around a clean center.',
 ['sawtooth',.034,.5,.76,.38,6800,.046],[m(1,.45,undefined,'main'),spread('sawtooth',1,.21,-19,-.89),spread('sawtooth',1,.21,18,.89),spread('triangle',2,.1,-11,-.51),spread('triangle',2,.1,8,.51)]),
 patch('ink-drop','Ink Drop Lead','Melodic Synths','Pitch-bent digital lead, sharp flick then a stable note.',
 ['triangle',.006,.25,.58,.21,5200,.082],[fall(.54,.075,1,'main'),fall(.18,.041,2,'square'),fm(.29,2.004,2.25,.25),m(3,.10,.118)]),
 // Subs: same MIDI convention as SUBFORGE, distinct transient, pitch drop and harmonic profiles.
 patch('quicksand','Quicksand Sub','808 & Sub','Deep, clean sine that settles under sparse drums.',
 ['sine',.028,1,.75,.32,630,.026],[m(1,.88),m(2,.096,.28)],'Clean subs'),
 patch('pavement','Pavement 808','808 & Sub','Hard, short 808 with a fast descent and strong second harmonic.',
 ['sine',.003,.46,.39,.21,2900,.21],[fall(.68,.043),fall(.22,.047,2,'triangle'),m(3,.105,.23)],'Impact 808s'),
 patch('blackout','Blackout 808','808 & Sub','Long, sliding 808 with a flatter tail for sustained notes.',
 ['sine',.004,1.15,.59,.32,1200,.135],[fall(.71,.133),fall(.19,.109,2),m(3,.095,.33)],'Impact 808s'),
 patch('concrete-rattle','Concrete Rattle','808 & Sub','Distorted bass, audible on small speakers without dropping the sub.',
 ['sine',.008,.72,.56,.27,2750,.29],[m(1,.68),m(2,.23,.58,'square'),m(3,.18,undefined,'sawtooth'),m(5,.066,.31)],'Textured bass',{bassResonance:1.55}),
 patch('undertow','Undertow Bass','808 & Sub','Steady rounded sub with a shifting, detuned harmonic layer.',
 ['sine',.019,.76,.74,.34,1600,.085],[m(1,.71),spread('triangle',2,.18,-8,-.32),spread('triangle',2,.17,8,.32)],'Textured bass',{bassVibrato:10}),
 patch('ratchet','Ratchet Bass','808 & Sub','Rhythmic gated bass with a restrained slap repeat.',
 ['sine',.012,.69,.64,.21,2580,.18],[m(1,.72),m(2,.21,undefined,'triangle'),m(4,.08,.44,'square')],'Textured bass',{bassGate:.42,bassEcho:.13}),
]
