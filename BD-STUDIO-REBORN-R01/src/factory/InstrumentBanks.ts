import type {Instrument,VoiceSettings} from '../audio/Instruments'
import type {TrapGroup,TrapLayer,TrapPatch} from '../audio/TrapBank'

type Wave=Exclude<OscillatorType,'custom'>
type Envelope=[attack:number, decay:number, sustain:number, release:number, cutoff:number, drive:number]
type Tint=[spread:number, octave:number]
type Row=[id:string,name:string,description:string,wave:Wave,env:Envelope,tint?:Tint]
type BassRow=[id:string,name:string,description:string,env:Envelope,drop:number,texture:number,motion?:Partial<Pick<VoiceSettings,'bassVibrato'|'bassGate'|'bassRoom'|'bassEcho'|'bassResonance'|'bassTune'>>]
type SamplerRow=[id:string,name:string,description:string,env:Envelope]
export type FactoryInstrumentPatch=TrapPatch & {family:string;collection:'SIGNATURE'}

const voice=(instrument:Instrument,wave:Wave,[attack,decay,sustain,release,cutoff,drive]:Envelope)=>({instrument,wave,attack,decay,sustain,release,cutoff,drive})
const layer=(wave:TrapLayer['wave'],ratio:number,level:number,extra:Partial<TrapLayer>={}):TrapLayer=>({wave,ratio,level,...extra})
const stereo=(wave:TrapLayer['wave'],ratio:number,level:number,spread:number,pan=.7)=>[layer(wave,ratio,level,{pan:-pan,detune:-spread}),layer(wave,ratio,level,{pan,detune:spread})]

const synthFamilies=[
 {family:'Leads',group:'Melodic Synths',layers:(d,o)=>[layer('main',1,.49),...stereo('main',1,.14,d,.54),layer('triangle',2,.16*o,{decay:.64})],rows:[
  ['skyline-saw','Skyline Saw','Wide lead with a focused center and bright octave.','sawtooth',[.009,.31,.64,.22,7200,.07],[11,.85]],
  ['perimeter-pulse','Perimeter Pulse','Dry pulse lead for precise rap counter-lines.','square',[.004,.15,.57,.084,5100,.035],[4,.38]],
  ['silver-wire','Silver Wire','Thin, clean triangle lead with a quick top overtone.','triangle',[.012,.27,.68,.15,8600,.09],[7,1.3]],
  ['ion-serpent','Ion Serpent','Upper octave and tightly tuned saws for rage hooks.','sawtooth',[.032,.53,.77,.24,10400,.24],[17,1.4]],
  ['midnight-siren','Midnight Siren','Smooth late-night lead with slower attack and a soft filter.','sine',[.063,.6,.81,.39,3100,.02],[9,.8]],
  ['parallax-lead','Parallax Lead','A broad lead with a long dissolve and warm low-pass.','sawtooth',[.025,.47,.68,.53,4200,.12],[24,.65]],
 ]},
 {family:'Pads',group:'Pads',layers:(d,o)=>[layer('main',1,.40),...stereo('triangle',1,.20,d,.84),...stereo('sine',2,.09*o,d*.66,.9)],rows:[
  ['carbon-cloud','Carbon Cloud','Dark film pad with restrained shimmer and a soft center.','sine',[.46,.84,.83,1.25,2700,.02],[14,.75]],
  ['polar-drift','Polar Drift','Slow wide chords with an icy sine-octave edge.','triangle',[.79,1.43,.88,1.66,5800,.012],[19,1.65]],
  ['rose-fog','Rose Fog','Rounded R&B chords with a gentle swell.','sine',[.24,.62,.9,1.06,3650,.045],[8,.83]],
  ['distant-traffic','Distant Traffic','Soft pulses and a detuned shadow behind the beat.','square',[.31,1.1,.66,1.3,2100,.06],[22,.48]],
  ['amber-dawn','Amber Dawn','Warmer faster pad for open voicings.','triangle',[.14,.72,.69,.8,4600,.08],[12,1.17]],
  ['orbit-ribbon','Orbit Ribbon','Wide saw colors that open into an extended tail.','sawtooth',[.61,1.33,.75,1.86,5300,.042],[27,.92]],
 ]},
 {family:'Plucks',group:'Guitars & Plucks',layers:(d,o)=>[layer('main',1,.56),layer('sine',1,.21),layer('sine',2.006,.17*o,{decay:.16}),layer('triangle',3.04,.09*o,{detune:d,pan:.24,decay:.105})],rows:[
  ['lacquer-pick','Lacquer Pick','Short dry string-like accent for fast melodic runs.','triangle',[.002,.145,.05,.11,4550,.04],[4,.84]],
  ['radar-click','Radar Click','Bright clipped square transient, almost percussive.','square',[.001,.082,.022,.055,7400,.07],[13,.65]],
  ['saffron-pluck','Saffron Pluck','R&B-friendly soft body with a restrained bell edge.','sine',[.009,.29,.12,.19,3600,.025],[9,1.23]],
  ['quartz-pin','Quartz Pin','Thin metallic attack and fast decay.','triangle',[.003,.145,.09,.16,9800,.032],[23,1.42]],
  ['dark-mono-pluck','Dark Mono Pluck','Rounded darker stab for sparse trap patterns.','square',[.004,.21,.08,.105,1950,.12],[5,.77]],
  ['velvet-needle','Velvet Needle','Slower front edge and soft fade for swung arps.','sine',[.021,.39,.13,.31,5600,.018],[17,.97]],
 ]},
 {family:'Textures',group:'Melodic Synths',layers:(d,o)=>[layer('main',1,.44),...stereo('sawtooth',1,.135,d,.74),layer('sine',.5,.18),layer('triangle',2.01,.14*o,{decay:.40,pan:.23})],rows:[
  ['alloy-choir','Alloy Choir','Chorus-like saw layers with an octave beneath.','triangle',[.29,.87,.7,1.2,4700,.12],[16,.86]],
  ['pager-tone','Pager Tone','Hollow clipped bleeps with a low answering layer.','square',[.006,.16,.28,.13,3800,.065],[6,1.16]],
  ['backscatter','Backscatter','Crunchy saw detune and a large low-mid footprint.','sawtooth',[.032,.38,.52,.33,5700,.19],[28,1.4]],
  ['dust-carrier','Dust Carrier','A low-passed drift made for whispered textures.','sine',[.22,.96,.78,1.36,2200,.075],[22,.69]],
  ['drone-reel','Drone Reel','Sustained low double with a narrow detuned edge.','triangle',[.42,1.28,.92,1.65,3100,.11],[10,.58]],
  ['burnished-stab','Burnished Stab','Thick analog-style hit with a quick brass-like fade.','sawtooth',[.012,.19,.3,.2,6650,.2],[14,1.23]],
 ]},
] satisfies {family:string;group:TrapGroup;layers:(d:number,o:number)=>TrapLayer[];rows:Row[]}[]

const keysFamilies=[
 {family:'Piano Colors',group:'Pianos & Keys',layers:(d,o)=>[layer('main',1,.69),layer('sine',2,.22*o,{decay:.35}),layer('sine',3.009,.13*o,{decay:.17,detune:-d,pan:-.15}),layer('sine',5.04,.08*o,{decay:.092,detune:d,pan:.15})],rows:[
  ['smoke-felt','Smoke Felt','Soft felt-style attack with warm, falling overtones.','triangle',[.011,.54,.15,.38,3550,.032],[5,.77]],
  ['balcony-grand','Balcony Grand','Clear strike and an open piano-like tail.','triangle',[.004,.78,.22,.52,7850,.026],[3,1.14]],
  ['noir-upright','Noir Upright','An intimate slightly imperfect upright-style key.','sine',[.008,.41,.13,.31,4370,.06],[16,.9]],
  ['rosewood-room','Rosewood Room','Dusky struck keys with wider harmonic shadows.','triangle',[.014,.66,.2,.77,4950,.021],[12,1.23]],
  ['white-ivory','White Ivory','Bright polished notes for exposed arpeggios.','triangle',[.003,.72,.24,.55,9800,.009],[4,1.38]],
  ['ribbon-soft','Ribbon Soft','Low-passed key tone designed to sit under a lead vocal.','sine',[.019,.92,.17,.68,2550,.02],[8,.82]],
 ]},
 {family:'Electric Keys',group:'Electric Keys',layers:(d,o)=>[layer('main',1,.66,{fm:{ratio:2,index:.51*o,decay:.22}}),layer('sine',2.005,.19*o,{pan:-.26,detune:-d,decay:.55}),layer('sine',3,.11,{pan:.26,detune:d,decay:.38})],rows:[
  ['after-hours-tine','After Hours Tine','Warm tine electric for syncopated seventh chords.','sine',[.007,.82,.4,.48,6350,.062],[7,.76]],
  ['sunset-reed','Sunset Reed','A reedier edge with a dry warm sustain.','triangle',[.009,.52,.43,.27,4900,.085],[4,.65]],
  ['neon-ep','Neon EP','Sharper initial tine with a delicate stereo spread.','sine',[.005,.78,.54,.55,8400,.038],[16,1.38]],
  ['sunday-drift','Sunday Drift','Gently wide layered electric for slow R&B.','sine',[.021,1.08,.56,.9,4300,.022],[22,1.02]],
  ['steel-tines','Steel Tines','Bright FM overtones and a quick, dry release.','triangle',[.002,.49,.35,.21,11600,.09],[10,1.5]],
  ['tape-ep','Tape EP','Smoky electric chords with a saturated lower register.','sine',[.012,.72,.48,.41,3250,.15],[9,.89]],
 ]},
 {family:'Mallets & Bells',group:'Bells & Mallets',layers:(d,o)=>[layer('main',1,.64),layer('sine',2.012,.17*o,{decay:.42,pan:-.3,detune:-d}),layer('sine',3.77,.135*o,{decay:.24,pan:.3,detune:d}),layer('sine',6.9,.064*o,{decay:.13})],rows:[
  ['chime-box','Chime Box','Bright bell detail with a defined low note.','sine',[.006,.71,.18,.51,9000,.01],[12,1.44]],
  ['wood-mallet','Wood Mallet','Rounded struck mallet with little tail.','triangle',[.003,.27,.12,.15,4200,.038],[3,.63]],
  ['porcelain-bell','Porcelain Bell','Dry inharmonic sparkle for doubled motifs.','sine',[.002,.42,.13,.25,11300,.015],[6,1.65]],
  ['honey-vibes','Honey Vibes','Gentle vibraphone-style body and long decay.','sine',[.01,.94,.33,.79,5450,.033],[16,1.01]],
  ['crystal-ivory','Crystal Ivory','Layered airy mallet with a long and smooth fade.','triangle',[.019,.8,.23,.96,7800,.018],[23,1.28]],
  ['shadow-celeste','Shadow Celeste','Darkened bell-like tone for atmospheric traps.','sine',[.008,.6,.14,.63,3050,.005],[8,.85]],
 ]},
 {family:'Soft Chords',group:'Pianos & Keys',layers:(d,o)=>[layer('main',1,.49),...stereo('sine',1,.18,d,.59),layer('triangle',2,.13*o,{decay:.39})],rows:[
  ['soft-focus','Soft Focus','Softer sustained chords with a slight stereo haze.','sine',[.17,.73,.77,.75,3900,.015],[14,.88]],
  ['dusty-ribbon','Dusty Ribbon','Faded key tone with quiet detuned layers.','triangle',[.05,.75,.66,.63,2350,.08],[19,.65]],
  ['horizon-chords','Horizon Chords','Wide, dark chord beds with low overtones.','sine',[.29,1.23,.86,1.21,4110,.035],[23,1.03]],
  ['warm-window','Warm Window','Quick-feeling soft chord key under a melodic vocal.','triangle',[.028,.46,.54,.46,5450,.035],[9,1.1]],
  ['dim-room','Dim Room','Slow and intimate with the top end rolled off.','sine',[.37,.96,.75,1.16,1980,.028],[11,.72]],
  ['smear-triad','Smear Triad','Long overlapping tails for sustained broken chords.','triangle',[.21,1.48,.81,1.65,4750,.045],[27,1.29]],
 ]},
] satisfies {family:string;group:TrapGroup;layers:(d:number,o:number)=>TrapLayer[];rows:Row[]}[]

function melodicPatches(instrument:'BD SYNTH'|'BD KEYS',families:typeof synthFamilies|typeof keysFamilies):FactoryInstrumentPatch[]{
 return families.flatMap(({family,group,layers,rows})=>rows.map(([id,name,description,wave,env,tint])=>({
  id:'sig-'+id,name,description,family,group,collection:'SIGNATURE',settings:voice(instrument,wave,env),layers:layers(...(tint??[8,1])),
 })))
}
const bassFamilies=[
 {family:'Clean subs',rows:[
  ['deep-foundation','Deep Foundation','Smooth sustained low end with a gentle front edge.',[.018,.91,.81,.23,660,.012],0,.25],
  ['low-silk','Low Silk','Soft legato sub without a pitched thump.',[.042,1.14,.91,.4,540,.016],0,.12],
  ['floor-lock','Floor Lock','Centered short sub for tight kicks.',[.006,.44,.51,.09,770,.023],.012,.30],
  ['abyss-hold','Abyss Hold','Long floor note with little energy above the bass band.',[.026,1.2,.92,.53,505,.012],.006,.095],
  ['round-pocket','Round Pocket','Warm mid-bass translation at low monitor volume.',[.012,.69,.64,.16,1110,.042],.018,.59],
  ['quiet-weight','Quiet Weight','Smooth tail and minimal saturation.',[.024,1.04,.72,.32,630,.02],0,.17],
  ['low-current','Low Current','Audible second harmonic with restrained motion.',[.015,.82,.74,.28,1160,.046],.024,.62,{bassVibrato:3}],
  ['pixel-sub','Pixel Sub','A deliberately short bass note for staccato patterns.',[.003,.23,.31,.065,930,.049],.019,.43],
 ]},
 {family:'Impact 808s',rows:[
  ['concrete-hit','Concrete Hit','Fast pitch drop and a clipped, dense attack.',[.003,.47,.29,.14,2600,.24],.042,.84,{bassResonance:1.6}],
  ['sub-stamp','Sub Stamp','Short thump with a hard-edged second harmonic.',[.002,.294,.22,.1,1820,.19],.029,.78],
  ['tungsten-808','Tungsten 808','Sharper attack for fast trap with a settled tail.',[.004,.72,.53,.2,2950,.28],.036,1.16],
  ['pile-driver','Pile Driver','A longer dive and midrange edge for sparse beats.',[.006,.83,.49,.26,2260,.2],.067,.93,{bassResonance:2.1}],
  ['low-voltage','Low Voltage','Softer thump and controlled tail for R&B.',[.009,.64,.46,.18,1220,.11],.024,.56],
  ['carbon-808','Carbon 808','Low, compact attack with a bright edge above the sub.',[.003,.52,.38,.135,3620,.31],.033,1.28],
  ['swing-impact','Swing Impact','Quick dive and decay that leave room between kicks.',[.004,.31,.25,.115,1650,.14],.053,.66],
  ['heavy-register','Heavy Register','Substantial sustained body behind a soft pitch fall.',[.011,1.09,.73,.35,1980,.16],.059,.71,{bassResonance:1.4}],
 ]},
 {family:'Textured bass',rows:[
  ['broadcast-grit','Broadcast Grit','Upper harmonics cut through without replacing the sub.',[.006,.7,.58,.22,3000,.23],.024,.89,{bassResonance:1.7}],
  ['signal-chop','Signal Chop','Rhythmic gated colors with dry mono low end.',[.012,.64,.71,.18,2740,.2],.019,1.05,{bassGate:.48}],
  ['brick-echo','Brick Echo','Controlled slap echo on the harmonics only.',[.018,.94,.62,.31,2490,.18],.035,.85,{bassEcho:.21}],
  ['night-motor','Night Motor','Subtle vibrato and deliberate upper-register rasp.',[.026,.83,.71,.37,2350,.27],.012,1.24,{bassVibrato:12}],
  ['heated-tape','Heated Tape','Soft saturated distortion with a short filtered room.',[.011,.71,.5,.26,3140,.34],.026,1.19,{bassRoom:.17}],
  ['hollow-wire','Hollow Wire','A brighter, hollow bass tone with rhythmic breathing.',[.008,.5,.55,.18,3650,.22],.014,1.12,{bassGate:.26}],
  ['slow-spark','Slow Spark','Extended tail with pitch shimmer and a small room.',[.032,1.02,.76,.55,2870,.25],.01,.83,{bassVibrato:9,bassRoom:.12}],
  ['depth-charge','Depth Charge','Layered pitch fall with gritty harmonics and dark echo.',[.004,.94,.59,.395,2630,.31],.075,1.32,{bassEcho:.16,bassResonance:2.5}],
 ]},
] satisfies {family:NonNullable<TrapPatch['subforge']>;rows:BassRow[]}[]

const bassPatches:FactoryInstrumentPatch[]=bassFamilies.flatMap(({family,rows})=>rows.map(([id,name,description,env,drop,texture,motion])=>{
 const shape=family==='Textured bass'?'sawtooth':family==='Impact 808s'?'triangle':'sine'
 const fall=drop?{drop}:{}
 return {id:'sig-'+id,name,description,family,group:'808 & Sub',collection:'SIGNATURE',subforge:family,transpose:-12,settings:{...voice('BD 808 LAB','sine',env),...motion},
  layers:[layer('sine',1,.82,fall),layer(shape,2,.19*texture,{...fall,decay:family==='Clean subs'?.65:.39}),layer('sine',3,.10*texture,{decay:.26})]}
}))

const samplerFamilies=[
 {family:'Drums & Transients',rows:[
  ['clean-hit','Clean Hit','Neutral and fast for an uncolored hit.',[.001,.21,.96,.035,17500,0]],
  ['tight-drum','Tight Drum','Very short envelope for punchy drum hits.',[.001,.079,.13,.032,15200,.025]],
  ['snap-tail','Snap Tail','Short drive and a quick controlled decay.',[.002,.135,.19,.065,10800,.085]],
  ['darker-kick','Darker Kick','Low-passed fast hit for darker kick samples.',[.001,.18,.26,.055,1480,.13]],
  ['bright-hat','Bright Hat','Open top with a clipped, dry release.',[.001,.064,.11,.027,17800,.01]],
  ['room-clap','Room Clap','Leaves more of a clap or percussion sample tail intact.',[.002,.31,.52,.115,12800,.045]],
 ]},
 {family:'Melodic Chops',rows:[
  ['clean-chop','Clean Chop','Transparent pitched chops with a quick release.',[.003,.42,.82,.105,17200,.008]],
  ['vinyl-keys','Vinyl Keys','Gently filtered and driven for piano or soul chops.',[.009,.54,.66,.23,4100,.12]],
  ['pluck-chop','Pluck Chop','Short cutoff for guitar or string samples.',[.004,.195,.21,.13,9800,.025]],
  ['low-lit-chop','Low-lit Chop','Round and dark with a held mid body.',[.017,.51,.61,.255,2040,.07]],
  ['glass-slice','Glass Slice','Bright low-drive pitched slices with a short tail.',[.002,.325,.51,.093,12400,.015]],
  ['tape-stab','Tape Stab','Fast leading edge with compressed-sounding coloration.',[.007,.235,.34,.155,6300,.24]],
 ]},
 {family:'Voices',rows:[
  ['airy-vocal','Airy Vocal','Clear attack and gentle length for breathy chops.',[.012,.59,.83,.26,14900,.016]],
  ['warm-vocal','Warm Vocal','Soft top and quiet drive for sustained phrases.',[.024,.83,.9,.42,6400,.075]],
  ['whisper-gate','Whisper Gate','Very dry and short for whispered one-shots.',[.005,.12,.22,.055,10000,.04]],
  ['vocal-drift','Vocal Drift','Slower rising edge and wider available release.',[.12,.87,.79,.69,7800,.035]],
  ['radio-phrase','Radio Phrase','Darkened accent with a stronger saturation edge.',[.014,.45,.67,.29,3200,.265]],
  ['soft-syllable','Soft Syllable','Low-drive vowel chops with a softer front.',[.037,.31,.62,.15,11000,.012]],
 ]},
 {family:'Pads & Atmospheres',rows:[
  ['slow-inhale','Slow Inhale','Long swell for a sustained sample.',[.5,1.25,.88,1.46,9200,.023]],
  ['dark-bloom','Dark Bloom','Dark atmospheric lift with a soft tail.',[.29,1.09,.76,.97,2700,.056]],
  ['film-tail','Film Tail','Slow release on full-length ambience and textures.',[.095,1.43,.91,1.72,7560,.019]],
  ['blurred-strings','Blurred Strings','Sustained string samples with the transient softened.',[.17,.76,.79,.86,4750,.025]],
  ['fog-layer','Fog Layer','A long, low-passed swell for dark background layers.',[.62,1.62,.92,1.83,1550,.03]],
  ['reverse-bed','Reverse Bed','Soft onset shaped for an already-reversed source. Does not reverse it.',[.38,.35,.82,1.22,11800,.017]],
 ]},
] satisfies {family:string;rows:SamplerRow[]}[]

const samplers:FactoryInstrumentPatch[]=samplerFamilies.flatMap(({family,rows})=>rows.map(([id,name,description,env])=>({
 id:'sig-'+id,name,description,family,group:'Melodic Synths',collection:'SIGNATURE',settings:voice('BD SAMPLER','sine',env),layers:[],
})))

export const factoryInstrumentBank:Record<Instrument,readonly FactoryInstrumentPatch[]>={
 'BD SYNTH':melodicPatches('BD SYNTH',synthFamilies),
 'BD KEYS':melodicPatches('BD KEYS',keysFamilies),
 'BD 808 LAB':bassPatches,
 'BD SAMPLER':samplers,
}
const factoryById=new Map(Object.values(factoryInstrumentBank).flat().map(patch=>[patch.id,patch]))
export const findFactoryInstrument=(id:unknown)=>typeof id==='string'?factoryById.get(id):undefined
