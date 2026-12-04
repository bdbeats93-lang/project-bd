const assert=require('node:assert/strict')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']})
 try{
  const p=await b.newPage()
  await p.goto(process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/')
  const test=await p.evaluate(async()=>{
   const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
   const {defaultStrip,tuneSettings}=await import('/src/audio/Mixer.ts')
   const hz=midi=>440*2**((midi-69)/12),rate=44100
   const warm=[0,7,0,4,2,5,11,7,9,5,4,2,0,0]
   const dry=new AudioBuffer({numberOfChannels:1,sampleRate:rate,length:Math.ceil(8.35*rate)})
   let phase=0
   for(let i=0;i<dry.length;i++){
    const t=i/rate,k=Math.floor(t/.245),midi=t<7?63+warm[k%warm.length]+((k%3)-1)*.19:64.22
    phase+=2*Math.PI*hz(midi)/rate
    dry.getChannelData(0)[i]=(t>=7||t%.245<.221?.14:0)*(Math.sin(phase)+.22*Math.sin(2*phase))
   }
   const slot={kind:'tune',enabled:true,key:1,amount:100,tune:{autoKey:true,scale:'custom',notes:0,retune:0,humanize:0,vibrato:0,flex:0}}
   const cfg=tuneSettings(slot)
   const measure=(pcm,start,end)=>{
    const edges=[]
    for(let i=Math.ceil(start*rate);i<Math.floor(end*rate);i++)if(pcm[i]<0&&pcm[i+1]>=0)edges.push(i-pcm[i]/(pcm[i+1]-pcm[i]))
    return rate*(edges.length-1)/(edges.at(-1)-edges[0])
   }
   const engine=new AudioEngine()
   engine.setArrangement(true,[],[])
   engine.setAudioClips([{buffer:dry,id:'detuned',name:'Synthetic vocal',start:0,track:0,offset:0,duration:dry.duration,gain:1,region:'playlist'}])
   const setMix=(fx)=>engine.setMix({master:{...defaultStrip(),slots:[fx]}})
   setMix(slot)
   const wet=await engine.renderWav(rate,0)
   setMix({...slot,tune:{...slot.tune,autoKey:false,scale:'chromatic'}})
   const chrome=await engine.renderWav(rate,0)
   setMix(slot)
   const live=await engine.initialize()
   const learning=engine.infernoAutoKey('master',0)
   // Real mixer routing, with synthetic PCM played through the live master bus.
   const phrase=live.createBufferSource(),silentGate=live.createGain()
   phrase.buffer=dry;silentGate.gain.value=1
   // The test can attach to the same MixerBus input as the transport path.
   phrase.connect(silentGate).connect(engine.masterBus.input)
   phrase.start()
   let latest=null
   for(let i=0;i<100;i++){
    await new Promise(resolve=>setTimeout(resolve,70))
    latest=engine.infernoAutoKey('master',0)
    if(latest?.state==='locked')break
   }
   engine.resetInfernoAutoKey('master',0)
   const reset=engine.infernoAutoKey('master',0)
   phrase.stop();engine.dispose()
   return {learning,latest,reset,wet:measure(wet.getChannelData(0),7.65,8.2),chromatic:measure(chrome.getChannelData(0),7.65,8.2),expected:[hz(65),hz(64)],cfg}
  })
  assert.equal(test.learning.state,'learning')
  assert.equal(test.learning.notes,4095)
  assert.equal(test.latest.state,'locked')
  assert.equal(test.latest.key,3)
  assert.equal(test.latest.scale,'major')
  assert.equal(test.reset.state,'learning')
  assert.equal(test.reset.notes,4095)
  assert.equal(test.cfg.autoKey,true)
  assert.equal(test.cfg.notes,0,'Preserve the previous manual custom mask.')
  assert.ok(Math.abs(test.wet-test.expected[0])<1.6,JSON.stringify(test))
  assert.ok(Math.abs(test.chromatic-test.expected[1])<1.5,JSON.stringify(test))
  console.log('PASS actual AudioWorklet learns E-flat major, reset returns to chromatic, and WAV corrects independently to the same scale: '+JSON.stringify(test))
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
