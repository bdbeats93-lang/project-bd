export const bdGraphicCenters=[25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000] as const
const q=1/(2*Math.sinh(Math.LN2/6))
export type BDGraphicSide={bands:number[];output:number;lowCut:boolean;lowHz:number;highCut:boolean;highHz:number;bell:boolean;bellHz:number;bellGain:number;bellQ:number}
export type BDGraphicSettings={linked:boolean;range:6|12|18;left:BDGraphicSide;right:BDGraphicSide}
export type BDGraphicTelemetry={left:number[];right:number[];input:[number,number];output:[number,number]}
const bound=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
export function normalizeBDGraphic(raw?:BDGraphicSettings):BDGraphicSettings{
 const range=raw?.range===12||raw?.range===18?raw.range:6
 const side=(s?:BDGraphicSide):BDGraphicSide=>({
  bands:bdGraphicCenters.map((_,i)=>bound(s?.bands?.[i],-range,range,0)),output:bound(s?.output,-12,12,0),
  lowCut:s?.lowCut===true,lowHz:bound(s?.lowHz,20,500,50),highCut:s?.highCut===true,highHz:bound(s?.highHz,800,20000,16000),
  bell:s?.bell===true,bellHz:bound(s?.bellHz,20,20000,670),bellGain:bound(s?.bellGain,-18,18,0),bellQ:bound(s?.bellQ,.2,16,2.4),
 })
 const left=side(raw?.left),linked=raw?.linked!==false
 return {range,linked,left,right:linked?structuredClone(left):side(raw?.right)}
}
type Stage={type:BiquadFilterType;hz:number;gain:number;q:number}
const stages=(s:BDGraphicSide):Stage[]=>[
 ...bdGraphicCenters.map((hz,i):Stage=>({type:'peaking',hz,gain:s.bands[i],q})),
 {type:s.lowCut?'highpass':'peaking',hz:s.lowHz,gain:0,q:s.lowCut?-3.0103:1},
 {type:s.highCut?'lowpass':'peaking',hz:s.highHz,gain:0,q:s.highCut?-3.0103:1},
 {type:'peaking',hz:s.bellHz,gain:s.bell?s.bellGain:0,q:s.bellQ},
]
export const bdGraphicPositions=Array.from({length:220},(_,i)=>20*1000**(i/219))
/** Constant-Q desktop graphic equalizer; separate DSP for both stereo channels. */
export function createBDGraphic(ctx:BaseAudioContext){
 const input=ctx.createGain(),split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2),out=ctx.createGain()
 input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers'
 input.connect(split);merge.connect(out)
 const nodes:AudioNode[]=[input,split,merge,out]
 const sides=([0,1] as const).map(index=>{
  const filters=Array.from({length:33},()=>ctx.createBiquadFilter()),gain=ctx.createGain()
  split.connect(filters[0],index)
  filters.forEach((f,i)=>f.connect(i===filters.length-1?gain:filters[i+1]))
  gain.connect(merge,0,index)
  nodes.push(...filters,gain)
  return {filters,gain}
 })
 let readout:()=>BDGraphicTelemetry|null=()=>null
 if(typeof AudioContext!=='undefined'&&ctx instanceof AudioContext){
  const before=([0,1] as const).map(i=>{const a=ctx.createAnalyser();a.fftSize=1024;split.connect(a,i);nodes.push(a);return a})
  const after=sides.map(s=>{const a=ctx.createAnalyser();a.fftSize=8192;a.smoothingTimeConstant=.72;s.gain.connect(a);nodes.push(a);return a})
  const bins=new Float32Array(after[0].frequencyBinCount),signal=new Float32Array(after[0].fftSize),short=new Float32Array(before[0].fftSize)
  const positions=bdGraphicPositions.map(hz=>Math.min(bins.length-1,Math.round(hz*after[0].fftSize/ctx.sampleRate)))
  const peak=(analyser:AnalyserNode,buf:Float32Array<ArrayBuffer>)=>{
   analyser.getFloatTimeDomainData(buf);let max=0;for(const value of buf)max=Math.max(max,Math.abs(value));return max
  }
  const spectrum=(channel:number)=>{after[channel].getFloatFrequencyData(bins);return positions.map(i=>bins[i])}
  readout=()=>({left:spectrum(0),right:spectrum(1),input:[peak(before[0],short),peak(before[1],short)],output:[peak(after[0],signal),peak(after[1],signal)]})
 }
 const update=(raw?:BDGraphicSettings)=>{
  const settings=normalizeBDGraphic(raw)
  ;([settings.left,settings.right] as const).forEach((side,i)=>{
   const {filters,gain}=sides[i]
   stages(side).forEach((stage,j)=>{
    const node=filters[j];node.type=stage.type;node.frequency.value=Math.min(stage.hz,ctx.sampleRate*.49)
    node.Q.value=stage.q;node.gain.value=stage.gain
   })
   gain.gain.value=10**(side.output/20)
  })
 }
 return {input,out,nodes,update,readout}
}
let graphCtx:OfflineAudioContext|undefined
let graphNode:BiquadFilterNode|undefined
/** Native Biquad response measured using the exact same stage definitions as the audio pipeline. */
export function bdGraphicResponse(side:BDGraphicSide):number[]{
 if(typeof OfflineAudioContext==='undefined')return bdGraphicPositions.map(()=>side.output)
 const ctx=graphCtx??=new OfflineAudioContext(1,1,48000)
 const filter=graphNode??=ctx.createBiquadFilter()
 const hz=Float32Array.from(bdGraphicPositions),mag=new Float32Array(hz.length),phase=new Float32Array(hz.length)
 const sum=new Float32Array(hz.length).fill(side.output)
 for(const stage of stages(side)){
  if(stage.type==='peaking'&&!stage.gain)continue
  filter.type=stage.type;filter.frequency.value=stage.hz;filter.Q.value=stage.q;filter.gain.value=stage.gain
  filter.getFrequencyResponse(hz,mag,phase)
  for(let i=0;i<sum.length;i++)sum[i]+=20*Math.log10(Math.max(mag[i],1e-8))
 }
 return [...sum]
}
