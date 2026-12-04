const assert=require('node:assert/strict')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']})
 try{
  const p=await b.newPage({viewport:{width:1080,height:800}})
  const url=process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/'
  await p.goto(url)
  const metrics=await p.evaluate(async()=>{
   const {bdProFilterResponse,bdProFilterSettings,createBDProFilter}=await import('/src/audio/BDProFilter.ts')
   const rate=48000,frames=rate*1.1,t0=Math.round(rate*.22),t1=Math.round(rate*.97)
   const sig=Float32Array.from({length:frames},(_,i)=>.045*(Math.sin(i*2*Math.PI*200/rate)+Math.sin(i*2*Math.PI*1000/rate)+Math.sin(i*2*Math.PI*4000/rate)))
   const process=async(spec,wave=sig)=>{
    const ctx=new OfflineAudioContext(2,frames,rate),g=createBDProFilter(ctx),s=ctx.createBufferSource(),data=ctx.createBuffer(2,frames,rate)
    data.copyToChannel(wave,0);data.copyToChannel(wave.map(x=>-.4*x),1);s.buffer=data
    g.update(spec);s.connect(g.input);g.out.connect(ctx.destination);s.start()
    return (await ctx.startRendering()).getChannelData(0)
   }
   const bin=(pcm,f)=>{
    let re=0,im=0
    for(let i=t0;i<t1;i++){const a=i*2*Math.PI*f/rate;re+=pcm[i]*Math.cos(a);im+=pcm[i]*Math.sin(a)}
    return 2*Math.hypot(re,im)/(t1-t0)
   }
   const db=(a,b)=>20*Math.log10(Math.max(1e-8,a)/Math.max(1e-8,b))
   const common={cutoff:1000,drive:0,output:0,mix:100}
   const [low,steep,high,band,notch,res,dry,trim]=await Promise.all([
    process({...common,mode:'lowpass',poles:2}),
    process({...common,mode:'lowpass',poles:8}),
    process({...common,mode:'highpass'}),
    process({...common,mode:'bandpass',poles:4}),
    process({...common,mode:'notch',poles:2}),
    process({...common,mode:'lowpass',resonance:60}),
    process({...common,mode:'notch',poles:8,mix:0,drive:24}),
    process({...common,mode:'notch',mix:0,output:-6})
   ])
   const tone=Float32Array.from({length:frames},(_,i)=>.42*Math.sin(i*2*Math.PI*320/rate))
   const drive=await process({cutoff:12000,drive:22},tone)
   const modelError=(v,f)=>Math.abs(db(bin(v,f),.045)-bdProFilterResponse(bdProFilterSettings({...common,mode:'lowpass'}),rate)[Math.round(191/3*Math.log10(f/20))])
   const live=new AudioContext(),g=createBDProFilter(live),s=live.createBufferSource(),data=live.createBuffer(2,rate*2,rate)
   for(let i=0;i<data.length;i++){data.getChannelData(0)[i]=.18*Math.sin(i*2*Math.PI*440/rate);data.getChannelData(1)[i]=.035*Math.sin(i*2*Math.PI*1400/rate)}
   s.buffer=data;g.update({mode:'highpass',cutoff:20});s.connect(g.input);g.out.connect(live.destination)
   s.start();await new Promise(r=>setTimeout(r,220))
   const first=g.readout(),leftMax=first.leftSpectrum.indexOf(Math.max(...first.leftSpectrum)),rightMax=first.rightSpectrum.indexOf(Math.max(...first.rightSpectrum))
   g.update({mode:'highpass',cutoff:5000,poles:4});await new Promise(r=>setTimeout(r,160))
   const second=g.readout()
   await live.close()
   const out={lpLow:db(bin(low,200),.045),lpHigh:db(bin(low,4000),.045),lp8High:db(bin(steep,4000),.045),
    hpLow:db(bin(high,200),.045),hpHigh:db(bin(high,4000),.045),
    bpBody:db(bin(band,1000),.045),bpLow:db(bin(band,200),.045),bpHigh:db(bin(band,4000),.045),
    notchCenter:db(bin(notch,1000),.045),notchBody:db(bin(notch,200),.045),
    resCenter:db(bin(res,1000),bin(low,1000)),dryExact:dry.every((v,i)=>v===sig[i]),trim:db(bin(trim,1000),.045),
    driveThird:bin(drive,960),fit:modelError(low,4000),left:first.left,right:first.right,liveFiltered:second.left,
    leftPeakHz:20*1000**(leftMax/191),rightPeakHz:20*1000**(rightMax/191)}
   const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
   const {fxNames,defaultStrip}=await import('/src/audio/Mixer.ts')
   if(fxNames.bdProFilter){
    const engine=new AudioEngine(),ctx=new OfflineAudioContext(1,frames,rate),data=ctx.createBuffer(1,frames,rate);data.copyToChannel(sig,0)
    engine.setArrangement(true,[],[])
    engine.setAudioClips([{buffer:data,id:'filter',name:'Filter Test',start:0,track:0,offset:0,duration:data.duration,gain:1,region:'playlist'}])
    engine.setMix({master:{...defaultStrip(),slots:[{kind:'bdProFilter',enabled:true,amount:50,bdProFilter:{mode:'lowpass',cutoff:1000,poles:8}}]}})
    const wav=await engine.renderWav(rate,0),pcm=wav.getChannelData(0)
    out.wavHigh=db(bin(pcm,4000),bin(pcm,200))
   }
   return out
  })
  console.log(metrics)
  assert.ok(metrics.lpLow>-.1&&metrics.lpHigh<-23&&metrics.lp8High<-80)
  assert.ok(metrics.hpLow<-27&&metrics.hpHigh>-.2)
  assert.ok(metrics.bpBody>-.1&&metrics.bpLow<-27&&metrics.bpHigh<-23)
  assert.ok(metrics.notchCenter<-55&&metrics.notchBody>-.15)
  assert.ok(metrics.resCenter>12)
  assert.ok(metrics.dryExact&&Math.abs(metrics.trim+6)<.01)
  assert.ok(metrics.driveThird>.025&&metrics.fit<.6)
  assert.ok(metrics.left>.16&&metrics.right>.031&&metrics.right<.04&&metrics.liveFiltered<.012)
  assert.ok(metrics.leftPeakHz>420&&metrics.leftPeakHz<460&&metrics.rightPeakHz>1360&&metrics.rightPeakHz<1450)
  if(metrics.wavHigh!==undefined)assert.ok(metrics.wavHigh<-80)
  console.log('PASS BD PRO-FILTER: four real modes; steeper filter slope; resonance; drive harmonics; dry and trim exact; live stereo analyzer; response graph matches PCM.')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
