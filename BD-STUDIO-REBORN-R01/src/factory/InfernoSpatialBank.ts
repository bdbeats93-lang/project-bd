import type {InfernoSpatialSettings} from '../audio/InfernoSpatial'
import type {FXSlot} from '../audio/Mixer'

const patch=(name:string,category:string,description:string,infernoSpatial:Partial<InfernoSpatialSettings>)=>({
 name,category,description,slot:{kind:'infernoSpatial',enabled:true,amount:50,infernoSpatial} satisfies FXSlot,
})
export const infernoSpatialBank=[
 patch('Copper Slap','Vocal Throws','Short, bright reflections under a close vocal.',{throwDivision:0,throwMs:89,throwMix:16,feedback:8,throwDamp:8500,spaceMix:10,decay:.64}),
 patch('Velvet Quarter','Vocal Throws','Darker quarter-note repeats and warm spacious body.',{throwDivision:1,throwMix:22,feedback:34,throwDamp:4600,spaceMix:17,decay:1.8,highRatio:.54}),
 patch('Rain Reply','Vocal Throws','A dotted echo offset over a soft, wide plate.',{throwDivision:.75,throwMix:25,feedback:43,spaceMix:17,decay:2.1,diffusion:86,modDepth:.8}),
 patch('Last Line','Vocal Throws','Long feedback for automated line-ending throws.',{throwDivision:2,throwMix:54,feedback:66,throwDamp:2900,spaceMix:12,decay:1.95}),
 patch('Tight Booth','Vocal Throws','Compact reflections and clear articulation.',{throwOn:false,spaceMix:15,decay:.42,preDelay:17,diffusion:73,lowCut:148,highRatio:.68}),
 patch('Dry Answer','Vocal Throws','Mono-like short repeat with no hall tail.',{throwDivision:0,throwMs:105,throwMix:22,pingPong:false,feedback:14,throwDamp:7500,spaceOn:false}),
 patch('Basement Rebound','Drums & Loops','Darker slap suitable for snare and percussion.',{throwDivision:0,throwMs:78,throwMix:15,feedback:14,throwDamp:3200,spaceMix:15,decay:.78,preDelay:10,lowCut:150}),
 patch('Ceramic Snap','Drums & Loops','Fast reverb with a short, bright upper decay.',{throwOn:false,spaceMix:25,decay:.56,preDelay:8,lowRatio:.47,highRatio:1.23,diffusion:68}),
 patch('Drum Halo','Drums & Loops','Dense nearby reflections, designed for a drum bus.',{throwOn:false,spaceMix:14,decay:.84,preDelay:11,lowCut:190,highRatio:.74,diffusion:91,modDepth:.24}),
 patch('Stutter Room','Drums & Loops','Short sync repeats and a micro room underneath.',{throwDivision:.25,throwMix:24,feedback:29,throwDamp:8400,spaceMix:13,decay:.38,pingPong:false}),
 patch('Relay Hats','Drums & Loops','An offbeat bright stereo echo above your rhythm.',{throwDivision:.75,throwMix:17,feedback:24,throwDamp:12600,spaceOn:false}),
 patch('Tiny Stage','Drums & Loops','Short wide room with stronger early reflections.',{throwOn:false,spaceMix:29,decay:.41,diffusion:24,preDelay:2,lowRatio:.78,highCut:9200}),
 patch('Glass Hall','Rooms & Halls','Long diffused hall with a clear high tail.',{throwOn:false,spaceMix:36,decay:3.6,preDelay:40,lowRatio:.71,highRatio:1.18,diffusion:93,damping:10500}),
 patch('Deep Stage','Rooms & Halls','Large room with an extended floor resonance.',{throwOn:false,spaceMix:27,decay:3.15,preDelay:28,lowRatio:1.52,highRatio:.62,lowCut:95}),
 patch('Ceiling Bloom','Rooms & Halls','Slow, dense blooming tail, filtered below the vocal.',{throwOn:false,spaceMix:33,decay:4.65,preDelay:73,lowRatio:.69,highRatio:.85,diffusion:100,lowCut:175}),
 patch('Ivory Chamber','Rooms & Halls','Room-like density for quieter keys and strings.',{throwMix:8,feedback:13,spaceMix:28,decay:2.31,preDelay:18,diffusion:66,damping:7520,modDepth:.35}),
 patch('Plum Theater','Rooms & Halls','Dark theater with a filtered and slightly moving tail.',{throwOn:false,spaceMix:35,decay:3.74,preDelay:40,highRatio:.43,damping:2700,highCut:5800,modDepth:1.08}),
 patch('Worn Plate','Rooms & Halls','Long middle frequencies and faded high overtones.',{throwOn:false,spaceMix:25,decay:2.48,preDelay:13,highRatio:.59,diffusion:88,damping:3690}),
 patch('Gravity Cloth','Experimental','A long moving wash for atmosphere layers.',{throwMix:15,throwDivision:1.5,feedback:49,spaceMix:67,decay:5.7,preDelay:44,highRatio:.77,modDepth:1.8}),
 patch('Pale Flutter','Experimental','Offset repeats and a strong modulated plate.',{throwDivision:.25,throwMix:34,feedback:52,spaceMix:39,decay:2.88,diffusion:83,modDepth:1.6}),
 patch('Red Relay','Experimental','Dark stereo repeats with no reverb added.',{throwDivision:2,throwMix:57,feedback:75,throwDamp:2600,spaceOn:false}),
 patch('Mirrored Hall','Experimental','Independent bright echo against an open hall.',{throwDivision:.75,throwMix:46,feedback:39,throwDamp:9600,spaceMix:33,decay:3.7,highRatio:1.35,modDepth:1.2}),
 patch('Wet Score Bus','Experimental','All-wet hall for a dedicated parallel return.',{throwOn:false,spaceMix:100,decay:4.35,preDelay:36,diffusion:100,lowCut:175,modDepth:1.05}),
 patch('Dub Return','Experimental','All-wet echo for a dedicated delay return.',{throwDivision:1,throwMix:100,feedback:61,throwDamp:3500,spaceOn:false}),
] as const
