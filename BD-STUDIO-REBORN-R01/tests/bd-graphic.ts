import {createBDGraphic,normalizeBDGraphic} from '../src/audio/BDGraphic'
import {bdGraphicBank} from '../src/factory/BDGraphicBank'

const amplitude=(data:Float32Array,hz:number,rate:number)=>{
 let sin=0,cos=0
 for(let i=rate/4;i<data.length;i++){const angle=2*Math.PI*i*hz/rate;sin+=data[i]*Math.sin(angle);cos+=data[i]*Math.cos(angle)}
 return 2*Math.hypot(sin,cos)/(data.length-rate/4)
}
const expect=(pass:boolean,msg:string)=>{if(!pass)throw Error(msg)}
async function run(){
 const rate=48000,ctx=new OfflineAudioContext(2,rate,rate),src=ctx.createBufferSource(),data=ctx.createBuffer(2,rate,rate)
 for(let channel=0;channel<2;channel++){
  const pcm=data.getChannelData(channel)
  for(let i=0;i<pcm.length;i++)pcm[i]=.08*(Math.sin(2*Math.PI*i*63/rate)+Math.sin(2*Math.PI*i*1000/rate)+Math.sin(2*Math.PI*i*10000/rate))
 }
 const graphic=createBDGraphic(ctx),config=normalizeBDGraphic()
 config.linked=false
 config.left.bands[4]=6
 config.right.bands[16]=-6
 config.right.highCut=true;config.right.highHz=4700
 graphic.update(config)
 src.buffer=data;src.connect(graphic.input);graphic.out.connect(ctx.destination);src.start()
 const buffer=await ctx.startRendering()
 const db=(channel:number,hz:number)=>20*Math.log10(amplitude(buffer.getChannelData(channel),hz,rate)/amplitude(data.getChannelData(channel),hz,rate))
 const l63=db(0,63),r63=db(1,63),l1k=db(0,1000),r1k=db(1,1000),r10k=db(1,10000)
 expect(l63>5.8&&l63<6.2&&Math.abs(r63)<.15,`Independent bass: ${l63}/${r63}`)
 expect(Math.abs(l1k)<.15&&r1k<-5.8&&r1k>-6.3,`Independent mid: ${l1k}/${r1k}`)
 expect(r10k<-12,`High cut: ${r10k}`)
 expect(graphic.readout()===null,'Offline EQ should not allocate/read UI monitors.')
 expect(bdGraphicBank.length===24&&new Set(bdGraphicBank.map(p=>JSON.stringify(p.slot.bdGraphic))).size===24,'24 distinct factory presets')
 return `PASS left 63Hz ${l63.toFixed(2)} dB / right ${r63.toFixed(2)} dB; left 1k ${l1k.toFixed(2)} dB / right ${r1k.toFixed(2)} dB; right high-cut at 10k ${r10k.toFixed(2)} dB.`
}
const output=document.querySelector('#result')!
void run().then(result=>{output.textContent=result}).catch(reason=>{output.textContent='FAIL '+String(reason)})
