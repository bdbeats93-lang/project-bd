type Voice = {name:string; volume:number}
export function factoryVoiceName(label:string){
 const key=label.trim().toLowerCase()
 return key.includes('808')?'808':key==='kik'||key.includes('kick')?'Kick':key==='hit'||key.includes('hat')?'Hi-Hat':key.includes('clap')?'Clap':'Snare'
}
export function triggerFactoryVoice(ctx:BaseAudioContext, channel:Voice, time:number, out:AudioNode) {
 const name=factoryVoiceName(channel.name),volume=channel.volume/100,amp=ctx.createGain()
 amp.connect(out)
 const envelope=(peak:number,duration:number)=>{
  amp.gain.setValueAtTime(.0001,time)
  amp.gain.exponentialRampToValueAtTime(Math.max(.0002,peak*volume),time+.004)
  amp.gain.exponentialRampToValueAtTime(.0001,time+duration)
 }
 if(name==='Kick'||name==='808'){
  const is808=name==='808',osc=ctx.createOscillator()
  osc.type='sine'
  osc.frequency.setValueAtTime(is808?90:155,time)
  osc.frequency.exponentialRampToValueAtTime(is808?38:48,time+(is808?.22:.12))
  envelope(is808?.55:.75,is808?.48:.2)
  osc.connect(amp);osc.start(time);osc.stop(time+(is808?.5:.23))
 }else{
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.25),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  src.buffer=buffer;filter.type='highpass'
  const hat=name==='Hi-Hat',clap=name==='Clap',duration=hat?.055:clap?.16:.13
  filter.frequency.value=hat?6500:clap?1100:1600
  envelope(hat?.22:.38,duration)
  src.connect(filter).connect(amp);src.start(time);src.stop(time+duration+.02)
 }
}

const cache=new Map<string,Promise<AudioBuffer>>()
export function factorySample(name:string){
 name=factoryVoiceName(name)
 let pending=cache.get(name)
 if(pending)return pending
 const sampleRate=44100
 const length=name==='808'?.5:name==='Kick'?.23:name==='Hi-Hat'?.075:name==='Clap'?.18:.15
 const ctx=new OfflineAudioContext(1,Math.ceil(sampleRate*length),sampleRate)
 triggerFactoryVoice(ctx,{name,volume:100},0,ctx.destination)
 pending=ctx.startRendering().catch(error=>{cache.delete(name);throw error})
 cache.set(name,pending)
 return pending
}
