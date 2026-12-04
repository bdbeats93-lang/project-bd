import type {FXSlot} from '../audio/Mixer'
import {scaleMask,type TuneRange,type TuneScale} from '../audio/LiveTune'

type Preset={name:string;category:string;description:string;slot:FXSlot}
type Meta=[name:string,category:string,description:string]
type TuneScaleName=Exclude<TuneScale,'custom'>
type TuneRow=[...Meta,key:number,scale:TuneScaleName,range:TuneRange,amount:number,retune:number,humanize:number,vibrato:number,flex:number,reference?:number,fine?:number]
type CleanupRow=[...Meta,threshold:number,range:number,ratio:number,attack:number,release:number,frequency:number,width:number]
type HaloRow=[...Meta,amount:number,first:number,second:number,width:number,tone:number]

const tune=(rows:TuneRow[]):Preset[]=>rows.map(([name,category,description,key,scale,range,amount,retune,humanize,vibrato,flex,reference=440,fine=0])=>({
 name,category,description,slot:{kind:'tune',enabled:true,key,amount,tune:{key,scale,notes:scaleMask(scale,key),range,amount,retune,humanize,vibrato,flex,reference,fine}}
}))
const cleanup=(kind:'noiseGate'|'deesser',rows:CleanupRow[]):Preset[]=>rows.map(([name,category,description,threshold,range,ratio,attack,release,frequency,width])=>({
 name,category,description,slot:{kind,enabled:true,amount:100,vocalCleanup:{threshold,range,ratio,attack,release,frequency,width}}
}))
const halo=(rows:HaloRow[]):Preset[]=>rows.map(([name,category,description,amount,first,second,width,tone])=>({
 name,category,description,slot:{kind:'vocalDouble',enabled:true,amount,vocalDouble:{first,second,width,tone}}
}))

export const vocalBanks={
 tune:tune([
  ['Invisible Take','Natural','Slow chromatic polish that preserves scoops and sustained vibrato; no song key needed.',0,'chromatic','wide',37,175,82,91,23],
  ['Near Whisper','Natural','Gentle, slower correction for a soft high register over A minor.',9,'minor','high',42,210,75,97,27],
  ['Low Register Anchor','Natural','Low-range C minor correction with room for loose verse phrasing.',0,'minor','low',57,94,58,77,18],
  ['Vibrato Keeper','Natural','Restrained G major correction with deliberately loose sustained vibrato.',7,'major','high',53,115,91,100,25],
  ['Single Take Repair','Natural','Chromatic reference for spot correction on a steady take.',0,'chromatic','wide',69,49,53,78,11],
  ['Acoustic 442','Natural','Gentle D major correction against a band or keyboard tuned to A=442 Hz.',2,'major','wide',48,135,80,86,19,442],
  ['Late Night E Minor','Melodic','Responsive E minor correction with soft tails for a melodic rap lead.',4,'minor','wide',75,38,64,69,9],
  ['A Minor Hook','Melodic','Faster A minor hook correction without ironing out the ends of words.',9,'minor','wide',82,24,46,63,8],
  ['F Sharp Minor Pocket','Melodic','Low-range preset to keep lower melodic runs settled in F♯ minor.',6,'minor','low',71,67,60,55,14],
  ['Dorian After Hours','Melodic','D Dorian correction for a soulful hook with a natural sixth.',2,'dorian','wide',72,52,66,79,14],
  ['Honey Notes','Melodic','G major pentatonic palette for airy lead hooks with wider phrasing.',7,'pentMajor','high',65,72,62,81,13],
  ['Steel & Silk','Melodic','G♯ minor pentatonic targets and quick steering for a close lead.',8,'pentMinor','wide',81,34,41,57,7],
  ['C Minor Snap','Hard Tune','Near-instant C minor transitions with little natural motion.',0,'minor','wide',100,2,2,8,2],
  ['Midnight F# Lock','Hard Tune','Hard F♯ minor pitch plateaus for a tight ad-lib or hook.',6,'minor','high',98,6,6,14,4],
  ['Lower Octave Grip','Hard Tune','Firm low-register B♭ minor tracking with a fast transition.',10,'minor','low',95,9,10,19,5],
  ['Neon B Harmonic','Hard Tune','Fast B harmonic minor correction for conspicuous raised-seventh runs.',11,'harmonic','wide',99,4,0,9,0],
  ['Stairwell Pentatonic','Hard Tune','F minor pentatonic targets with abrupt five-note transitions.',5,'pentMinor','wide',96,11,12,23,4],
  ['Bright Ab Lock','Hard Tune','A♭ major pitch staircase with less expressive drift than the lead presets.',8,'major','high',93,16,15,28,5],
  ['Floating Counterline','Backgrounds','Broad, smooth C major pentatonic correction for high backing stacks.',0,'pentMajor','high',55,123,59,89,22],
  ['D Minor Double','Backgrounds','D minor correction a little tighter than a natural lead, for doubles.',2,'minor','wide',79,31,34,47,10],
  ['Distant E-Flat Stack','Backgrounds','E♭ major tracking with longer bends for soft ensemble backing.',3,'major','wide',61,153,67,82,17],
  ['Dorian Shadow','Backgrounds','A Dorian low-range setting for a darker second vocal line.',9,'dorian','low',67,77,52,65,21],
  ['Reference 432','Reference','Chromatic correction for material already tuned to A=432 Hz.',0,'chromatic','wide',81,77,45,63,12,432],
  ['Tape Offset −14','Reference','Chromatic polish referenced 14 cents flat for a slightly slow fixed-pitch backing.',0,'chromatic','wide',76,59,41,57,12,440,-14],
 ]),
 noiseGate:cleanup('noiseGate',[
  ['Room Tone Light','Natural','Shallow gain reduction in the gaps of an otherwise quiet room.',-53,7,1.8,7,225,65,1.3],
  ['Natural Breaths','Natural','Keeps the breathing floor audible while lowering low-level gaps.',-47,5,1.5,12,310,88,1.3],
  ['Quiet Ballad','Natural','Low detector threshold and long release for slow, delicate phrases.',-60,10,2.1,10,490,55,1.3],
  ['Open Mic Bed','Natural','Mild expansion with slow recovery to avoid chasing every background change.',-48,11,1.7,16,410,96,1.3],
  ['Voiceover Ride','Natural','Smooth expansion for close narration with unobtrusive recovery.',-44,13,2.5,5,250,104,1.3],
  ['Low Chest Keeper','Natural','A lower detector filter preserves the weight of baritone openings.',-49,12,2,6,240,40,1.4],
  ['Tight Rap Gaps','Rhythmic','Firm expansion and short release for rhythmic spaces between bars.',-36,29,6,1.2,68,118,1.4],
  ['Drill Cut','Rhythmic','Quick opening and deep attenuation between sharp, closely spaced takes.',-32,40,8.5,.75,41,148,1.4],
  ['Doubles Tidy','Rhythmic','Moderate attenuation clears edges between doubles without long pumping.',-41,22,4.2,2.3,96,92,1.4],
  ['Ad-Lib Grid','Rhythmic','Aggressive, brief gap cleanup for isolated ad-libs.',-30,37,8,1,60,172,1.3],
  ['Fast Syllable Guard','Rhythmic','Fast opening but restrained range to retain rapidly articulated syllables.',-39,15,3.8,.4,74,83,1.4],
  ['Hard Stops','Rhythmic','Near-gate behavior for rhythmic spaces when the source has good level separation.',-28,46,14,.6,29,104,1.3],
  ['Fan Bed','Noise Gaps','Longer release hides the return of steady fan noise in vocal pauses.',-45,24,4.5,4,360,122,1.3],
  ['Desk Rumble','Noise Gaps','Higher detector cutoff makes the expander less likely to open on desk rumble.',-43,26,4.8,2.8,215,190,1.3],
  ['Air Conditioner','Noise Gaps','Sustained gap attenuation for steady background ventilation.',-48,30,4.2,8,440,162,1.3],
  ['Computer Whir','Noise Gaps','Moderate detector filtering and broad recovery to lower whir between phrases.',-51,18,3.4,6,290,104,1.3],
  ['Instrument Bleed','Noise Gaps','Firmer threshold for pauses when the lead is well above headphone or instrument bleed.',-34,34,6.6,1.8,168,228,1.3],
  ['Low Mop-Up','Noise Gaps','High detector cutoff prioritizes articulation over heavier low-frequency noise.',-39,35,5.5,3.2,320,280,1.3],
  ['Distant Room','Speech','Moderate reduction for narration with a longer room decay.',-46,23,3.3,9,590,158,1.3],
  ['Host Mic','Speech','Steady recovery for clear close-spoken presentation.',-35,19,3.2,2.4,184,111,1.3],
  ['Interview Soft','Speech','Small gain movement to retain varying speaker proximity.',-56,8,1.9,8,350,68,1.3],
  ['Short Form Voice','Speech','Quick expansion for tightly cut spoken lines.',-37,25,5.2,1.5,90,135,1.3],
  ['Breath Breaks','Speech','Slower opening softens very quiet activity before full spoken lines.',-43,17,3.7,24,149,145,1.3],
  ['Clean Intercom','Speech','Strong expansion for deliberate stop-start phrases and easy level separation.',-29,36,9.5,4.5,119,236,1.3],
 ]),
 deesser:cleanup('deesser',[
  ['Soft S','Ess & T','Light, broad high-frequency control for ordinary sibilance.',-28,4,2.4,1.1,87,6500,1.1],
  ['Gloss Guard','Ess & T','Mild narrow control well above the fundamental to protect an airy finish.',-27,5,3.3,.7,68,9700,2.1],
  ['Crisp T Cut','Ess & T','Quick response at a lower consonant band for forceful T sounds.',-26,9,5.3,.45,38,4700,1.7],
  ['Narrow Sharp S','Ess & T','A focused detector and firmer range for a narrow S resonance.',-29,10,6,.65,61,8100,3.5],
  ['Dense Smoothing','Ess & T','Broader, slower-release control to smooth clustered sibilants.',-31,11,5.5,1.2,146,7130,.85],
  ['CH Soften','Ess & T','Lower band with a measured release for sharp CH and SH edges.',-27,8,4.2,1.6,72,3950,1.38],
  ['Bright Pop Lead','Lead','Fast mid-high detection for a bright vocal in a dense mix.',-32,8,4.4,.85,65,7450,1.8],
  ['Warm Rap Lead','Lead','Lower detector band plus restrained range for a darker lead.',-29,6,3.7,.65,74,5650,1.45],
  ['Airy High Lead','Lead','High and narrow de-essing for a high lead with audible air.',-35,7,4.8,.73,89,10050,2.5],
  ['Deep Vocal Edge','Lead','Barytone-friendly band aimed at harsh consonants rather than vocal body.',-24,9,5.4,.95,118,4600,1.55],
  ['Clipped Take Tamer','Lead','A broad, firm de-essing band for sibilance accentuated by saturation.',-33,14,8,.6,120,6800,.65],
  ['Melodic Runs','Lead','Measured response that avoids hard gain changes on long, expressive lines.',-30,7,3.3,3.2,174,5975,1.28],
  ['Doubles Smooth','Layers','Faster release and medium range keep stacked consonants from adding up.',-31,10,5.3,.55,56,7100,1.53],
  ['Soft Choir','Layers','Gentle, slow reduction for blended backing stacks.',-35,6,2.7,5.5,225,5900,.92],
  ['Wide Ad-Libs','Layers','A focused high band for bright ad-libs that sit around the main take.',-30,11,6.4,.63,84,9250,2.2],
  ['Whisper Stack','Layers','Low threshold catches quiet, high hiss in breathy stacked doubles.',-42,10,4.9,1.5,104,8600,1.45],
  ['Low Harmony','Layers','Moderate lower-band control on supporting low notes.',-33,7,3.9,2.6,119,4975,1.24],
  ['Group Consonants','Layers','Broader control useful when several tracks hit sharp consonants together.',-35,13,6.8,1.1,152,6650,.75],
  ['Broadcast Clean','Speech','Mid-high focus, moderate ratio and steady speech-friendly release.',-28,8,4.9,1.4,95,6280,1.25],
  ['Close Dialogue','Speech','Shallow lower-band reduction for close dialogue without dulling it.',-25,5,3,1.7,122,5170,1.6],
  ['Lapel Hiss','Speech','A narrow upper setting for incisive consonants recorded with a lav mic.',-34,12,7,.8,129,8830,2.45],
  ['Fast Podcast','Speech','Rapid response and short release for tightly edited spoken material.',-30,9,5.6,.38,45,6690,1.65],
  ['Soft Spoken','Speech','Lower threshold and forgiving ratio for a quiet speaking voice.',-41,6,2.9,2.9,156,6150,1.2],
  ['Screech Recovery','Speech','A stronger starting point for persistent sharp sibilance; trim Range for subtle use.',-34,17,9.5,.48,168,7650,1.92],
 ]),
 vocalDouble:halo([
  ['Almost Mono','Natural','A thin, almost centered double behind a mostly dry lead.',12,5,9,16,5600],
  ['Close Studio','Natural','Tight asymmetric taps that add body without pushing the voice wide.',18,9,15,32,7100],
  ['Gentle Width','Natural','Short, gradual width on a dry close vocal with softened highs.',17,12,22,62,6600],
  ['Edge Hair','Natural','A hint of fast bright doubling around a focused vocal.',11,4,11,49,11300],
  ['Warm Breath','Natural','Low-blend darker reflections for very close and breathy vocal takes.',15,12,18,45,3500],
  ['Glass Booth','Natural','Light stereo doubling with airy reflections above a clean center.',14,16,26,53,12400],
  ['Half-Light Hook','Hooks','Wide, dark taps that leave the front and consonants mostly dry.',31,15,33,88,5600],
  ['Hook Lift','Hooks','Noticeable wide bed made from independently timed stereo taps.',37,12,28,95,8900],
  ['Shiny Chorus','Hooks','Brighter, slightly longer double for a lead that should open up.',32,17,38,92,11350],
  ['Velvet Hook','Hooks','Wide low-passed taps for a darker hook over a sparse instrumental.',41,20,36,94,4200],
  ['Air Ladder','Hooks','Asymmetric taps pull high backing texture wide without long slap.',28,8,34,100,13200],
  ['Mono Hook Support','Hooks','A short centered two-tap double, useful for a narrow hook image.',25,11,24,0,7500],
  ['Afterimage','Layers','A quieter pair of longer taps to push backing doubles behind the lead.',29,31,49,80,6100],
  ['Wide Ad-Lib Cloud','Layers','Long, heavily blended taps with soft highs to keep ad-libs behind leads.',55,27,54,100,4400],
  ['Harmonic Pad','Layers','A broad, darker double on long backing notes.',52,34,62,95,3100],
  ['Stacked Silhouettes','Layers','Asymmetric bloom for panned backing vocals and echoes.',45,23,44,73,7350],
  ['Stereo Whisper','Layers','Close but highly separated bright taps on backing whispers.',34,8,18,99,10400],
  ['Center Gang','Layers','Near-mono two-voice support for shouts that should stay centered.',49,19,32,10,5450],
  ['Flash Slap Left','Special','Early left and late right taps make an intentionally lopsided slap.',47,9,64,100,8200],
  ['Flash Slap Right','Special','Late left and early right taps reverse the lopsided slap.',47,64,9,100,8200],
  ['Hazy Return','Special','Dark long taps create a soft double rather than a bright metallic edge.',61,39,69,91,2200],
  ['Halo Cartridge','Special','Fast bright competing taps for an intentionally colored micro-double.',67,3,8,75,12600],
  ['Slap in Center','Special','Equal panning, unequal times and a generous blend for a centered slap.',57,27,63,0,5400],
  ['FX Send: Wet Double','Special','Wet-only pass for a parallel send or a deliberately displaced printed take.',100,24,47,100,7700],
 ]),
} satisfies Record<'tune'|'noiseGate'|'deesser'|'vocalDouble',Preset[]>
