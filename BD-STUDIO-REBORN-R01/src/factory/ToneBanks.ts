import type {BeatMode} from '../audio/BeatDrive'
import type {FXSlot} from '../audio/Mixer'

type Preset={name:string;category:string;description:string;slot:FXSlot}
type DynamicsRow=[name:string,description:string,threshold:number,ratio:number,attack:number,release:number,knee:number,makeup:number]
type ScalarRow=[name:string,description:string,setting:number]
type DriveRow=[name:string,description:string,mode:BeatMode,amount:number,mix:number,tone:number,output:number]
const dynamics=(kind:'compressor'|'limiter',category:string,rows:DynamicsRow[]):Preset[]=>rows.map(([name,description,threshold,ratio,attack,release,knee,makeup])=>({
 name,category,description,slot:{kind,enabled:true,amount:Math.round(-threshold/0.6),threshold,ratio,attack,release,knee,makeup}
}))
// Match the low-pass cutoff mapping in Mixer.ts, rather than inventing a frequency field.
const lowPass=(category:string,rows:ScalarRow[]):Preset[]=>rows.map(([name,description,hz])=>({
 name,category,description,slot:{kind:'filter',enabled:true,amount:Math.round(1000*Math.log(hz/80)/Math.log(200))/10}
}))
// Match the BD Gain transfer: (amount - 50) × 0.24 dB.
const gain=(category:string,rows:ScalarRow[]):Preset[]=>rows.map(([name,description,db])=>({
 name,category,description,slot:{kind:'gain',enabled:true,amount:Math.round((50+db/.24)*100)/100}
}))
const drive=(category:string,rows:DriveRow[]):Preset[]=>rows.map(([name,description,mode,amount,mix,tone,output])=>({
 name,category,description,slot:{kind:'drive',enabled:true,amount,beatDrive:{mode,mix,tone,output}}
}))

export const toneBanks={
 compressor:[
  ...dynamics('compressor','Vocals',[
   ['Close Lead','Fast consonant control without holding the entire phrase down.',-18,3.8,5,82,15,2],
   ['Late Night R&B','Soft knee and slow recovery for a relaxed sustained lead.',-22,2.4,18,190,24,2.5],
   ['Rap Anchor','Keeps level jumps in a projected rap lead under control.',-19,4.7,7,72,11,3],
   ['Whisper Lift','Low threshold evens quiet phrases; listen for room noise.',-32,3.1,14,145,27,5],
   ['Hook Stack','Smooths many doubles into one layer around the lead.',-24,3.4,12,210,20,2],
   ['Dry Ad-Lib','Firm control with fast recovery so short ad-libs do not hang.',-20,5.6,3,47,10,2.5],
  ]),
  ...dynamics('compressor','Drums',[
   ['Kick Front Edge','Lets kick attack through before controlling the body.',-15,4,27,76,8,2],
   ['Snare Plate Feed','Tames the snare body before sending it into a plate.',-17,4.5,13,118,12,1.5],
   ['Hat Tamer','Quick, light compression to reduce hard hat accents.',-25,2.1,2,43,16,.5],
   ['Drum Bus Glue','Lighter ratio and slow attack keep the shared groove intact.',-14,2,31,135,18,1],
   ['Crushed Room','Aggressive envelope for a parallel room-mic return.',-36,11,2,175,9,5],
   ['Percussion Pulse','Short release keeps busy hits from triggering a long dip.',-21,3.7,9,36,13,1.5],
  ]),
  ...dynamics('compressor','Instruments',[
   ['808 Sustain','A slower release smooths long low pitches without flutter.',-18,3.2,24,260,18,1.5],
   ['Pick Bass Level','Catches pluck accents before the body of a note settles.',-22,4.2,8,145,13,2],
   ['Felt Piano Level','A wide knee gently holds uneven piano dynamics.',-26,2.3,36,235,30,2.5],
   ['Strummed Chords','Brings a picked guitar or pluck layer into the same pocket.',-23,3.4,19,108,19,2],
   ['Synth Lead Rider','Smooths sudden jumps without shaving the first edge hard.',-20,2.7,16,155,21,1.5],
   ['Slow Pad Blanket','Long recovery suits layers with slow attacks and long tails.',-28,2.5,52,425,29,2.5],
  ]),
  ...dynamics('compressor','Bus & Character',[
   ['Mix Bus Touch','A gentle ratio and a wide knee for subtle mix cohesion.',-11,1.6,35,180,22,.5],
   ['Beat Glue','Control a busy beat bus without losing kick and snare impact.',-16,2.3,22,105,14,1],
   ['Hook Lift Parallel','Dense compression for a separate hook bus blended quietly.',-31,8.5,5,125,17,5.5],
   ['Sample Chopper','Fast recovery keeps gaps between samples and chops defined.',-23,5.1,10,54,10,2],
   ['Cinematic Swells','Slow attack and recovery to smooth a broad cue or stem.',-19,2,70,540,28,1],
   ['Gated Groove Feed','Fast reset creates a tighter envelope before gated FX.',-29,6.2,4,29,7,3],
  ]),
 ],
 limiter:[
  ...dynamics('limiter','Peak Control',[
   ['Soft Peak Control','Light peak control for quick transient checks; no makeup boost.',-5,10,1,125,9,0],
   ['Fast Stereo Catch','Fast hard-knee compression for short unruly stereo peaks.',-4,20,.4,74,0,0],
   ['Meter Room','A conservative lower threshold with reduced output for checks.',-8,20,.7,110,1,-1],
   ['Low-End Recovery','Slower release reduces audible breathing on deeper material.',-7,16,2.2,235,3,-.5],
   ['Beat Print Guard','Restrains peaks during rough beat prints without raising level.',-6,20,.6,93,0,0],
   ['Gentle Master Guard','Soft knee and relaxed release for a loudness-matched check.',-3.5,13,1.5,160,6,0],
  ]),
  ...dynamics('limiter','Drums',[
   ['Kick Peak Guard','Quick protection for isolated kick transients.',-8,18,.5,59,1,-1],
   ['Snare Spike','Hard knee and short recovery for sharp snare peaks.',-10,20,.3,48,0,0],
   ['Clap Stack Guard','Moderate release avoids separate dips between stacked claps.',-11,17,1.2,108,4,0],
   ['Busy Hats Guard','A light, low-ratio touch for spiky programmed hats.',-13,11,.8,33,5,-.5],
   ['Breakbeat Grip','Firm peak control for sampled breaks with uneven accents.',-12,19,1.8,92,2,-1],
   ['Cinematic Hit Bus','Long release with negative output for layered impacts.',-9,20,2,285,3,-2],
  ]),
  ...dynamics('limiter','Voice & Melody',[
   ['Lead Vocal Safety','Use after vocal compression to catch the shortest peaks.',-9,17,.6,85,4,0],
   ['Aggressive Rap Safety','Faster return for loud rap phrases with strong plosives.',-11,20,.5,62,2,-.5],
   ['Doubles Bus Safety','Gentler knee for layered vocals where peaks overlap.',-12,14,1.8,160,7,0],
   ['Bright Synth Guard','Tames sudden jumps from resonant synth layers.',-10,16,1.1,101,4,-.5],
   ['Piano Spike Guard','Allows some attack while reducing the tallest piano peaks.',-8,12,3,180,8,0],
   ['Sub Bass Safety','Use conservatively for intermittent peaks on sustained sub bass.',-10,20,2.4,300,2,-1],
  ]),
  ...dynamics('limiter','Creative & Print',[
   ['Dense Parallel Room','Deliberately strong limiting for a separate room return.',-24,20,.6,72,4,2],
   ['One-Shot Flatten','Flattens highly uneven one-shots before rebuilding their shape.',-22,20,.5,54,1,1],
   ['Film Stem Reserve','Conservative print level with slow recovery and extra output trim.',-10,14,2.5,400,7,-2.5],
   ['Rough Demo Finish','Moderate beat-print control with modest output compensation.',-8,18,1,113,3,1],
   ['Lo-Fi Bus Hold','Strong peaks-and-envelope effect for an intentionally flat bus.',-18,16,3,275,7,-1],
   ['Hard Drop Control','Immediate control for deliberate dense, hard drop effects.',-16,20,0,67,0,-1.5],
  ]),
 ],
 filter:[
  ...lowPass('Sub & Body',[
   ['Sub Tunnel','Cuts most upper rhythm to isolate very low sub movement.',95],
   ['808 Weight','Keeps the main low region and softens driven 808 overtones.',165],
   ['Kick Body','Focuses on the low kick body when layered with a separate attack.',235],
   ['Bass Bed','Takes uncovered string, synth or saturation harmonics below a lead.',340],
   ['Filtered Underlay','Turns a dense part into a low shadow texture under the beat.',470],
   ['Dark Drum Body','Leaves drum thump and mids while taking air and slap away.',630],
  ]),
  ...lowPass('Transitions',[
   ['Behind the Wall','A very dark scene transition before a full-spectrum entrance.',810],
   ['Slow Reveal','Brings some upper mids back for a filter-rise starting point.',1100],
   ['Build-Up Glow','A mellow sweep waypoint that allows some midrange melody.',1480],
   ['Muffled Hook','Makes a hook sound farther away before the chorus opens.',1780],
   ['Muted Interlude','Removes sizzle and leaves a warm midrange interlude.',2250],
   ['Drop Opening','Keeps the beat intelligible while the highs are still closed.',3020],
  ]),
  ...lowPass('Melody & Texture',[
   ['Tape Piano','Rolls off felt and hammer noise for a mellow piano bed.',3620],
   ['Night Pad','Smooths textured pads under a brighter foreground part.',4350],
   ['Vocal Cloud','Rounds consonants on a background vocal or return.',5100],
   ['Velvet Guitar','Downplays pick scrape and upper string noise.',5800],
   ['Drum Loop Warmth','Reduces bright drum-loop wash without removing the snare body.',6650],
   ['Low-Pass Delay Return','Darkens a delay return so repeats stay behind the source.',7450],
  ]),
  ...lowPass('Air & Finish',[
   ['Hat Ceiling','Reduces hard hat sheen while retaining definition.',8250],
   ['Glass Lead Softener','Softens a bright lead without burying its articulation.',9100],
   ['Bright Room Tamer','Reduces roomy sizzle and overly bright ambience.',10100],
   ['Vocal Air Trim','A gentle high-end roll-off on unusually bright vocal layers.',11700],
   ['Bus Top Roll-Off','Restrains the very top on a folded sample or drum bus.',13700],
   ['Wide Open Trim','The highest cutoff in this bank; use as a subtle finishing roll-off.',15700],
  ]),
 ],
 gain:[
  ...gain('Headroom',[
   ['12 dB Reserve','Deep attenuation for hot sources before analog-style processing.',-12],
   ['10 dB Clear Space','Create room for overdubs or heavily layered material.',-10],
   ['9 dB Layer Trim','Lower a foreground-sized source to backing-layer level.',-9],
   ['7 dB Bus Reserve','Leave more space before a compressor or saturation insert.',-7],
   ['6 dB Send Feed','Conventional half-amplitude trim for a strong send or insert.',-6],
   ['5 dB Sample Seat','Move a dominant sample under the main part without filtering.',-5],
  ]),
  ...gain('Mix Trims',[
   ['4 dB Sub Seat','Back off an overpowering mono sub or bass stem.',-4],
   ['3 dB Fader Offset','A practical small headroom reset without changing the fader.',-3],
   ['2.5 dB Double Seat','Tuck a vocal double below the centered lead.',-2.5],
   ['2 dB Bright Layer Trim','Set a bright supporting layer back slightly.',-2],
   ['1 dB Fine Trim','Match an insert output that is only slightly louder.',-1],
   ['0.5 dB A/B Trim','Make a small correction before a level-matched comparison.',-.5],
  ]),
  ...gain('Level Matching',[
   ['0.5 dB Fine Lift','Raise the output just enough for a careful level match.',.5],
   ['1 dB Match Lift','Restore a lightly attenuated insert output.',1],
   ['1.5 dB Vocal Finish','Give a prepared vocal a small post-chain lift.',1.5],
   ['2 dB Instrument Lift','Lift a quiet instrument without changing its tone or envelope.',2],
   ['3 dB Bus Recovery','Restore part of the output after conservative bus processing.',3],
   ['3.5 dB Sample Detail','Bring back a softly printed sample before final balancing.',3.5],
  ]),
  ...gain('Creative Feed',[
   ['4 dB Texture Feed','Increase signal into character FX; compare at matched output.',4],
   ['5 dB Drum Drive Feed','Raise the feed into downstream drum processing.',5],
   ['6 dB Parallel Push','Raise a quiet parallel stem roughly to double amplitude.',6],
   ['8 dB Soft Source Rescue','Bring an unusually quiet source closer to mix level.',8],
   ['10 dB Sound Design Push','Hit the next processing stage deliberately harder; watch meters.',10],
   ['12 dB Maximum Boost','The plugin’s maximum lift; use only with enough downstream headroom.',12],
  ]),
 ],
 drive:[
  ...drive('Sub & 808',[
   ['Clean 808 Glow','A low wet blend keeps the fundamental while adding an audible edge.','classic',19,21,9000,-1.5],
   ['Sub Translation','Adds a controlled overtone layer for smaller speakers.','classic',34,32,5800,-2.5],
   ['808 Soft Clip','Clips taller 808 peaks while keeping the main pulse.','punch',66,50,7200,-1.5],
   ['Night Sub Warmth','Dark wet harmonics under a mostly dry sub.','classic',43,40,2650,-3],
   ['Overloaded 808','Strong tone-filtered saturation for a rough bass layer.','classic',83,70,4150,-6],
   ['Digital Bass Fracture','Quantized edge with a dry anchor for deliberate distortion.','grit',81,44,7450,-2],
  ]),
  ...drive('Drums',[
   ['Punchy Kick Edge','A quick soft-clip blend gives a hard kick firmer peak shape.','punch',72,58,14000,-1.5],
   ['Crackling Snare','Adds digital texture without replacing the dry snare transient.','grit',64,41,10800,-.5],
   ['Clap Tape Edge','Moderate saturation tucks into a dry clap stack.','classic',44,25,9400,-2],
   ['Warm Hats','A dark wet path adds density without emphasizing the hat’s air.','classic',32,25,4700,-2.5],
   ['Parallel Drum Smack','Clipping-focused transient character at a restrained wet blend.','punch',91,34,17000,-1],
   ['Broken Drum Loop','High-wet quantization for an intentionally damaged break.','grit',93,72,6500,-3.5],
  ]),
  ...drive('Vocals & Melody',[
   ['Lead Velvet','A subtle wet path rounds and thickens voice without hiding diction.','classic',21,15,11200,-1],
   ['R&B Double Heat','Warm parallel distortion rounder and darker than the dry voice.','classic',43,27,5500,-2.5],
   ['Ad-Lib Radio Dirt','Distorted filtered accents for selected ad-libs.','grit',76,59,3200,-3],
   ['Felt Tape Color','Light warmth and filtered harmonics for soft piano.','classic',25,20,6700,-1.5],
   ['Synth Lead Burn','A punchy wet blend to trim forceful synth peaks.','punch',76,50,15600,-2],
   ['Dusted Keys','A mid-wet digital texture with bright transients rolled off.','grit',76,37,8100,-1.5],
  ]),
  ...drive('Bus & FX',[
   ['Stereo Bus Ember','A restrained, broadband saturation blend for a beat bus.','classic',17,12,20000,-.5],
   ['Beat Bus Clip','Parallel peak shaping with the wet top end intact.','punch',62,28,20000,-.8],
   ['Filtered Furnace','A wide dose of dark harmonic compression for texture buses.','classic',89,81,5150,-8],
   ['Vintage Crunch','Hard digital wear with a focused dark tone.','grit',84,62,3900,-4],
   ['Dusty Intro','Quantized wet grit beside a dry signal, with dark wet harmonics.','grit',93,65,2150,-5],
   ['Solar Flare Parallel','A bright, strongly saturated layer for a scene-change accent.','classic',96,54,18500,-5.5],
  ]),
 ],
} satisfies Record<'compressor'|'limiter'|'filter'|'gain'|'drive',Preset[]>
