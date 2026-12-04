import type {EQBand} from '../audio/Mixer'
type Shape=readonly [frequency:number,gain:number,q?:number,type?:EQBand['type']]
type Setup=readonly [name:string,description:string,sub:Shape,low:Shape,mid:Shape,high:Shape,air:Shape]
const groups:Record<string,readonly Setup[]>={
 'Drum & bass':[
  ['808 Foundation','Sub focus with space around the kick knock.',[46,1.8,.7],[103,-2.4,1.6],[250,-2.6,1.1],[1100,1.2,1.4],[6900,-1.3,.7]],
  ['Kick and Knock','A fuller thump with a clear beater edge.',[64,2.1,.7],[164,-1.8,1.15],[355,-2.8,1.3],[3200,2.1,1.25],[9500,-1,.7]],
  ['Snare Headroom','Carves ring and brightens the snare without a brittle shelf.',[84,0,.7,'highpass'],[198,2.4,1.05],[710,-4,3.8],[3950,2.6,1.45],[11800,.6,.7]],
  ['Hi-Hat Silk','High-passes rumble and settles sharp metallic overtones.',[286,0,.7,'highpass'],[610,-1.1,1.1],[3400,1.7,1.3],[7850,-3.9,2.4],[13400,-1.1,.7]],
  ['Roomy Drum Bus','Gently tightens the bottom and gives cymbals breathing room.',[54,1.1,.75],[145,-1.2,1.05],[440,-1.6,1.2],[2050,.9,1.3],[11500,1.6,.7]],
  ['Bass on Small Speakers','Leans into audible harmonics without inflating the sub.',[56,-1.6,.7],[170,.7,1],[540,2.5,1.15],[1650,2.1,1.4],[7000,-1.4,.7]],
 ],
 'Vocal focus':[
  ['Lead Pocket','Removes low rumble and leaves room around consonants.',[76,0,.71,'highpass'],[206,-1.5,1],[455,-2.3,1.25],[3150,1.9,1.15],[12500,1.5,.7]],
  ['Warm Rap Lead','Adds body to a lean voice and tames the hard upper mids.',[67,0,.7,'highpass'],[154,1.9,1],[342,-1.7,1.35],[4650,-2.1,1.25],[10500,1.1,.7]],
  ['R&B Air Stack','Lifts the top of doubles while keeping the lead pocket open.',[113,0,.72,'highpass'],[235,-2.4,1.2],[850,-1.4,1.65],[2960,.7,1.25],[13800,3.2,.7]],
  ['Telephone Ad-libs','Narrows a vocal for intentional distant, band-limited replies.',[375,0,.8,'highpass'],[680,-2.5,1.9],[1320,4.1,1.4],[2650,2,1.1],[4150,0,.72,'lowpass']],
  ['Sibilance Tamer','Static narrow cuts for a source with a consistently hard S sound.',[82,0,.7,'highpass'],[275,-1.1,1.1],[2900,1.2,1.2],[6970,-4.8,3.2],[11400,.9,.7]],
  ['Nasal Note Relief','Clears honk while keeping enough mids for a close lead.',[95,0,.7,'highpass'],[185,.9,1.1],[1030,-4.5,2.35],[3380,1.5,1.1],[14600,1.7,.7]],
 ],
 'Melody & texture':[
  ['Felt Piano Focus','Clears low buildup and restores soft hammer definition.',[82,0,.72,'highpass'],[220,-1.8,1.05],[510,-1.9,1.6],[2360,1.4,1.1],[10000,.7,.7]],
  ['Bell Bloom','Smooths metallic bite while allowing a gentle top shimmer.',[106,0,.71,'highpass'],[290,-1.5,1.2],[1470,1.3,1.2],[4720,-2.7,2.1],[13300,2.3,.7]],
  ['Cloud Pad Behind','Sets a wide, darker pad back behind a foreground vocal.',[155,0,.72,'highpass'],[285,-1.3,1.25],[780,-1.6,1.1],[2740,-2.4,1.15],[8600,-3.7,.7]],
  ['Guitar Chord Pocket','Reduces wool and nudges acoustic pick definition forward.',[91,0,.71,'highpass'],[173,-1.4,1.1],[410,-2.8,1.8],[3770,2,1.4],[12300,.8,.7]],
  ['Dusty Memory','Lo-fi broad punch with a deliberately band-limited top.',[135,0,.72,'highpass'],[288,1.7,1.25],[1080,-2.5,1.45],[2400,1.7,1.1],[6250,0,.7,'lowpass']],
  ['Lead Synth Separation','Separates a buzzy lead from vocal presence and drum air.',[121,0,.73,'highpass'],[254,-1.1,1.1],[1130,2.2,1.25],[3450,-2.9,1.65],[11600,-.8,.7]],
 ],
 'Bus & finishing':[
  ['Mix Bus Clear','A restrained broad polish with no large level swings.',[38,-.6,.7],[145,.5,1],[340,-1.2,.95],[2620,.45,1.15],[13200,.75,.7]],
  ['Warm Master Tilt','A small lift in warmth with a soft top for a sharp mix.',[75,.65,.7],[185,.45,.95],[520,-.4,1.15],[4700,-.55,1.1],[10500,-.85,.7]],
  ['Air without Harshness','Adds very high air while gently easing vocal bite.',[45,-.35,.7],[195,-.3,1.15],[570,.2,1.1],[4000,-.8,1.45],[14900,1.2,.7]],
  ['Low-Mid Traffic','Opens congested center bands without loss of sub fundamentals.',[49,.5,.7],[178,-.8,1.15],[395,-1.9,1.3],[2200,.65,1.2],[12800,.4,.7]],
  ['Kick–Vocal Balance','Subtle low and presence accents for a close beat mix.',[60,.55,.7],[155,-.45,1.05],[710,-.75,1.1],[3180,.85,1.3],[11300,.45,.7]],
  ['Night Radio Print','A slightly narrower, softer print for a late-night texture.',[41,0,.69,'highpass'],[112,.55,1],[630,-.65,1.1],[2200,.9,1],[14700,0,.7,'lowpass']],
 ],
}
export const eqProBank=Object.entries(groups).flatMap(([category,rows])=>rows.map(([name,description,...shapes])=>({
 name,category,description,
 bands:shapes.map(([frequency,gain,q=1,type],i):EQBand=>({type:type??(i===0?'lowshelf':i===4?'highshelf':'peaking'),frequency,gain,q,enabled:true}))
})))
