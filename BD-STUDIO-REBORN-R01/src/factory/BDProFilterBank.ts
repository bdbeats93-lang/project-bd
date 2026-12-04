import type {BDProFilterSettings} from '../audio/BDProFilter'
import type {FXSlot} from '../audio/Mixer'

const patch=(name:string,category:string,description:string,bdProFilter:Partial<BDProFilterSettings>)=>({
 name,category,description,slot:{kind:'bdProFilter',enabled:true,amount:50,bdProFilter} satisfies FXSlot
})
export const bdProFilterBank=[
 patch('Low-End Clean','Utility','Gentle subsonic cleanup without thinning the audible bass.',{mode:'highpass',cutoff:29}),
 patch('Rumble Guard','Utility','Four-pole cut for handling noise and heavy rumble.',{mode:'highpass',cutoff:70,poles:4}),
 patch('Bass Ceiling','Utility','Rolls harsh top off a bass bus with a four-pole edge.',{mode:'lowpass',cutoff:860,poles:4}),
 patch('Soft Air Roll','Utility','Gentle reduction above the upper air band.',{mode:'lowpass',cutoff:11400}),
 patch('Mains 50','Utility','Two-pole focused 50 Hz notch.',{mode:'notch',cutoff:50,resonance:11}),
 patch('Mains 60','Utility','Two-pole focused 60 Hz notch.',{mode:'notch',cutoff:60,resonance:11}),
 patch('Plosive Trim','Vocal','Set-and-forget low-cut for a close lead voice.',{mode:'highpass',cutoff:104,poles:4}),
 patch('Phone Message','Vocal','Narrow mids with modest saturation for a phone cue.',{mode:'bandpass',cutoff:1280,poles:4,drive:7,output:1}),
 patch('Behind Glass','Vocal','A distant closed-top voice for a breakdown.',{mode:'lowpass',cutoff:1650,poles:6,mix:88}),
 patch('Nasal Space','Vocal','A small notch in the midrange with dry body left intact.',{mode:'notch',cutoff:1020,mix:46,resonance:17}),
 patch('Breath FX','Vocal','Focus high vocal texture for a parallel send.',{mode:'highpass',cutoff:4300,poles:2,mix:68}),
 patch('Radio Stitch','Vocal','Brighter mid band with compressed soft clipping color.',{mode:'bandpass',cutoff:2450,drive:13,output:-2}),
 patch('Breakroom Loop','Beats','Softens a loop with a warm two-pole upper rolloff.',{mode:'lowpass',cutoff:4650,drive:5}),
 patch('Cut the Kick','Beats','Steep top of a drum loop for a bass-light part.',{mode:'highpass',cutoff:155,poles:8}),
 patch('Hat Isolation','Beats','Bright and steep filter for a top-loop return.',{mode:'highpass',cutoff:5600,poles:6}),
 patch('Snare Focus','Beats','Centers processing around the snare body band.',{mode:'bandpass',cutoff:245,poles:2,drive:6,mix:66}),
 patch('808 Bath','Beats','Filtered 808 with added character and trimmed output.',{mode:'lowpass',cutoff:290,poles:4,resonance:18,drive:12,output:-2}),
 patch('Kick Click Cut','Beats','Notches top-mid attack while keeping the low hit intact.',{mode:'notch',cutoff:3600,poles:4,mix:66}),
 patch('Dawn Sweep','Creative','Resonant cutoff designed for gradual opening sweeps.',{mode:'lowpass',cutoff:165,poles:4,resonance:31,drive:9,output:-5}),
 patch('Window Opening','Creative','A steep transparent cutoff for sample reveals.',{mode:'lowpass',cutoff:720,poles:8,resonance:12,output:-1}),
 patch('Air Lift','Creative','Resonant high-pass sweep for transitions and rises.',{mode:'highpass',cutoff:460,poles:4,resonance:33,output:-5}),
 patch('Neon Needle','Creative','Tight resonant band for extracting a thin texture.',{mode:'bandpass',cutoff:3400,poles:8,resonance:18,drive:5,output:-2}),
 patch('Phase Pocket','Creative','A deep notch suitable for a moving hollow effect.',{mode:'notch',cutoff:560,poles:6,resonance:25,mix:92}),
 patch('Molten Circuit','Creative','Strong analog-style coloration after an upper mids cut.',{mode:'lowpass',cutoff:3400,poles:4,resonance:24,drive:18,output:-7}),
] as const
