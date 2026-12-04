import {defaultEQ,type EQBand,type FXSlot} from '../audio/Mixer'

type SpacePreset={name:string;category:string;description:string;slot:FXSlot}
type Shape=readonly [type:BiquadFilterType,frequency:number,gain:number,q:number]
const bell=(f:number,g:number,q=1):Shape=>['peaking',f,g,q]
const low=(f:number,g:number):Shape=>['lowshelf',f,g,1]
const high=(f:number,g:number):Shape=>['highshelf',f,g,1]
const hp=(f:number,q=.71):Shape=>['highpass',f,0,q]
const lp=(f:number,q=.71):Shape=>['lowpass',f,0,q]
const notch=(f:number,q=12):Shape=>['notch',f,0,q]
const eq=(name:string,category:string,description:string,...curve:Shape[]):SpacePreset=>{
 const bands:EQBand[]=defaultEQ().map((band,i)=>{
  const shape=curve[i]
  return shape?{type:shape[0],frequency:shape[1],gain:shape[2],q:shape[3],enabled:true}:{...band,enabled:false}
 })
 return {name,category,description,slot:{kind:'eq',enabled:true,amount:50,bands}}
}
const verb=(name:string,category:string,description:string,amount:number,decay:number,preDelay:number,damping:number):SpacePreset=>
 ({name,category,description,slot:{kind:'reverb',enabled:true,amount,decay,preDelay,damping}})
const delay=(name:string,category:string,description:string,amount:number,time:number,division:number,feedback:number,damping:number):SpacePreset=>
 ({name,category,description,slot:{kind:'delay',enabled:true,amount,time,division,feedback,damping}})

export const spaceBanks={
 eq:[
  eq('Lead Vocal Focus','Vocals','Clear floor rumble and low-mid buildup, then bring words forward.',hp(82),bell(285,-3,1.3),bell(3100,2.5,1.1),high(10500,1.6)),
  eq('Breath & Air','Vocals','Lift the top octave without pushing the upper-mid consonants.',hp(78),bell(380,-1.7,1),bell(6600,-1.4,2.2),high(12500,3.8)),
  eq('Low Voice Weight','Vocals','Keep chest resonance while clearing the thick lower mids.',hp(57),low(155,2.2),bell(340,-2.8,1.5),bell(2600,1.3,1)),
  eq('Sibilance Trim','Vocals','Static narrow cuts for a bright vocal or microphone; not a dynamic de-esser.',hp(85),bell(5400,-2.1,2.8),bell(7700,-4,4.2),high(14500,.8)),
  eq('Backing Stack','Vocals','Thin stacked harmonies so the lead keeps the center and body.',hp(155),bell(410,-3.3,1.3),bell(1550,-1.3,1.6),high(8300,-1.5)),
  eq('Ad-Lib Radio','Vocals','Tight band-pass style color with a forward, deliberately narrow midrange.',hp(420,.84),bell(1180,4.2,1.4),bell(2550,-2.4,2),lp(3900,.8)),
  eq('Kick: Weight & Click','Drums','Balance deep kick body and beater attack, with a low-mid scoop.',hp(28),bell(57,3,1.4),bell(245,-4,1.5),bell(3350,2,1.4)),
  eq('808: The Fundamental','Drums','Hold the true low end and turn down upper bass haze.',hp(24),bell(48,2,1.25),bell(170,-2.5,1.15),lp(8300)),
  eq('Snare Crack','Drums','Remove floor, keep the body and lift the stick impact.',hp(95),bell(185,2.4,1.15),bell(580,-2.5,1.7),bell(4250,3.2,1.6)),
  eq('Clap: Clean Hands','Drums','Cut boxy lower mids and let layered claps speak.',hp(185),bell(730,-3.4,1.7),bell(2300,1.5,1.1),high(9900,1.2)),
  eq('Hi-Hat Silk','Drums','Make sharp hats smoother without darkening their entire top.',hp(430),bell(6800,-3.3,2.7),bell(9600,-1.4,2.2),high(14200,1.1)),
  eq('Drum Bus Shape','Drums','A mild low-mid scoop and broad polish for a full kit.',hp(30),low(80,1.3),bell(330,-1.8,1.2),high(9200,1.6)),
  eq('Piano Felt','Instruments','Turn down hammer attack and shelf the brittle edge.',hp(67),bell(260,-1,1),bell(2800,-2.5,1.6),high(7800,-3)),
  eq('Piano Glass','Instruments','Open upper harmonics and preserve bass space for the rhythm section.',hp(106),bell(430,-2.2,1.1),bell(3500,2.4,1.2),high(10300,2.1)),
  eq('Acoustic Fingerpick','Instruments','Reduce sound-hole boom and emphasize fingertip definition.',hp(91),bell(185,-3.3,1.6),bell(2650,2.5,1.1),high(8900,1)),
  eq('Electric Guitar Seat','Instruments','Make room for bass and vocals while holding guitar bite.',hp(118),bell(310,-2.4,1.5),bell(1700,2.2,1.2),lp(6900)),
  eq('Pad Behind The Lead','Instruments','Clear the center frequencies so a wide pad stays out of the way.',hp(174),bell(840,-1.8,1.3),bell(2950,-3.2,1.45),high(9400,-1.4)),
  eq('Synth Bass Translation','Instruments','Make bass audible on smaller speakers without piling on sub.',hp(31),low(68,-.8),bell(610,3.2,1.35),bell(1480,1.4,1.4),lp(10600)),
  eq('Master: Open Air','Mix & Utility','A restrained wide high shelf for a dull full mix.',hp(23),bell(260,-.8,.85),high(10600,1.25)),
  eq('Master: Warm Tilt','Mix & Utility','Gentle low lift with a soft top-end roll for a bright mix.',low(112,.9),bell(280,-.6,1),high(7400,-1.3)),
  eq('Master: Midrange Space','Mix & Utility','A light scoop to reduce clutter without raising the output.',hp(22),bell(310,-1.15,1),bell(2900,-.8,1.4)),
  eq('50 Hz Hum Cut','Mix & Utility','Narrow cuts for 50 Hz mains and two common harmonics.',notch(50,18),notch(100,16),notch(150,14),hp(26)),
  eq('60 Hz Hum Cut','Mix & Utility','Narrow cuts for 60 Hz mains and two common harmonics.',notch(60,18),notch(120,16),notch(180,14),hp(30)),
  eq('Underwater Cutaway','Mix & Utility','A low-passed effect with gentle resonant pressure for transitions.',hp(47),low(190,2.2),bell(590,1,1.8),lp(1120,1.12)),
 ],
 reverb:[
  verb('Booth Reflection','Rooms','Tight short ambience for a close vocal without a wash.',9,.22,7,7200),
  verb('Control Room','Rooms','Low-level short room for glue on programmed drums.',12,.36,9,6300),
  verb('Concrete Corner','Rooms','Hard-edged bright reflections for percussion accents.',21,.48,5,12400),
  verb('Small Live Room','Rooms','Short warm space for guitar and miked instruments.',16,.61,14,5000),
  verb('Tiled Stairwell','Rooms','Bright narrow-tail color that helps an ad-lib pop out.',25,.83,19,10800),
  verb('Late Night Club','Rooms','Dark room tail adds depth while retaining the front of a dry beat.',17,.94,24,2800),
  verb('Silver Plate','Vocals','Bright reflected tail with the words still out front.',20,1.2,48,11900),
  verb('Velvet Plate','Vocals','Rounded plate-style wash for leads with strong consonants.',19,1.55,59,4700),
  verb('Close Harmony','Vocals','A smooth short space to join stacked harmonies.',23,.88,31,6000),
  verb('Long Vocal Breath','Vocals','Soft long tail with a clear dry onset for slower verses.',21,2.15,75,5400),
  verb('Slow Chorus Lift','Vocals','Longer bright tail to open a sparse chorus.',27,2.75,65,8800),
  verb('Distant Backgrounds','Vocals','Deep, dark wash to move background doubles away from the lead.',38,3.2,18,3200),
  verb('Kick Wall','Drums','Almost dry with a very short low-color shadow.',7,.16,2,1900),
  verb('Clap Bloom','Drums','Reverb arrives just behind the clap and clears quickly.',23,.66,36,8200),
  verb('Snare Chamber','Drums','Round medium chamber to add apparent snare size.',24,1.08,23,6200),
  verb('Metalwork','Drums','Bright early wash for metallic percussion or sound design.',29,1.38,4,14800),
  verb('Percussion Alley','Drums','Distinct dry hit followed by a darker reflected pocket.',22,1.65,87,3400),
  verb('Oversized Drum Hit','Drums','An intentionally obvious pre-delayed tail for accents and fills.',36,2.35,105,6700),
  verb('Empty Theatre','Cinematic','Moderate wide space for solo piano or sparse instrument lines.',24,2.46,35,6700),
  verb('Orbital Hall','Cinematic','Long bright reflections with a pronounced attack gap.',39,3.8,110,9900),
  verb('Midnight Fog','Cinematic','Dense dark wash that softens the front of pad layers.',46,4.2,13,1700),
  verb('Ice Cathedral','Cinematic','Bright near-maximum decay for washed-out melodic textures.',48,4.8,82,13200),
  verb('Afterimage Send','Cinematic','Fully wet, very long tail for a wet-return workflow or bounce.',100,4.9,57,7500),
  verb('Black Tide','Cinematic','Very dark near-wet wash for transitions with little direct sound.',71,3.4,172,1050),
 ],
 delay:[
  delay('Single Slap','Slap & Width', 'A clean single repeat for old-school vocal doubling.',17,92,0,0,11100),
  delay('Chamber Slap','Slap & Width','Dark short repeat for dry vocal or guitar.',18,126,0,13,4000),
  delay('Almost Double','Slap & Width','A close free echo for a layered impression, without feedback.',12,34,0,0,13700),
  delay('Paper Reflection','Slap & Width','One band-limited metallic tap behind percussion.',24,57,0,0,2900),
  delay('Dusty Slap Train','Slap & Width','A few dark, tightly packed repeats for gritty ad-libs.',27,151,0,33,2100),
  delay('Loose R&B Bounce','Slap & Width','Warm repeat free of tempo grid, longer than a slap.',19,218,0,23,5200),
  delay('Sixteenth Spark','Tempo Sync','Short bright rhythmic repeats for a crisp fill.',14,125,.25,22,13100),
  delay('Tight Eighth','Tempo Sync','Regular eighths, low feedback and a clean top.',17,250,.5,20,10400),
  delay('Dotted Eighth Chain','Tempo Sync','Syncopated line that keeps cycling under sparse notes.',23,375,.75,42,9700),
  delay('Quarter Drawl','Tempo Sync','Quarter notes with a mellow upper edge for leads.',21,500,1,34,4100),
  delay('Dotted Quarter Trail','Tempo Sync','Long syncopated spacing and an audible second repeat.',24,750,1.5,47,6500),
  delay('Half-Note Reply','Tempo Sync','Slow soft replies fill gaps instead of crowding the phrase.',22,1000,2,29,3700),
  delay('Vocal Tuck','Mix Inserts','A dark short tempo repeat that stays behind the singer.',9,250,.5,24,2550),
  delay('Lead Throw','Mix Inserts','Bright quarter repeats for the last word of a phrase.',36,500,1,51,8300),
  delay('Rap Tail','Mix Inserts','Dark quarter repeats to punctuate gaps without sharp consonants.',26,500,1,48,1850),
  delay('Keys Answer','Mix Inserts','Warm dotted eighth counter-rhythm for keys and clean guitar.',20,375,.75,31,5900),
  delay('Pad Pulse','Mix Inserts','Soft half-note repeats with enough circulation for longer notes.',19,1000,2,59,4600),
  delay('Metal Tap Fill','Mix Inserts','Fast free echoes for a brighter transient-driven accent.',23,73,0,39,15400),
  delay('Bleached Tape','Sound Design','Grain-like warm tail from repeat filtering, without modeled saturation.',38,327,0,62,2350),
  delay('Submerged Echo','Sound Design','Long dark half-note wash for cutaways.',48,1000,2,69,850),
  delay('Beacons in Orbit','Sound Design','Bright free repeats spaced almost a second apart.',44,940,0,64,12600),
  delay('Two-Second Signal','Sound Design','A long fixed delay with only light feedback.',33,2000,0,24,7400),
  delay('Receding Hallway','Sound Design','Dark, persistent dotted quarters with an increasingly darker tail.',31,750,1.5,82,2950),
  delay('Echo Return','Sound Design','100% wet eighth-note setting for dedicated wet return or offline bounce.',100,250,.5,38,6900),
 ],
} satisfies Record<'eq'|'reverb'|'delay',SpacePreset[]>
