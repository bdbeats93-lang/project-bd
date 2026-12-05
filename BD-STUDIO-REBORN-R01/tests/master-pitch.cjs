// Run with Vite: BD_BROWSER_BASE=http://localhost:5173 node tests/master-pitch.cjs
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']})
 try{
 const p=await b.newPage({viewport:{width:1658,height:974},acceptDownloads:true});p.setDefaultTimeout(11000)
 await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}))
 await p.goto(process.env.BD_BROWSER_BASE||'http://localhost:5173/')
 await p.locator('dialog.bd-startup-intro').waitFor({state:'hidden'})
 const btn=(name)=>p.getByRole('button',{name,exact:true})
 const menu=async(name,item)=>{await btn(name).click();await p.locator('#studio-menu').getByRole('button',{name:item,exact:true}).click()}
 const pitch=p.getByRole('slider',{name:'Master pitch',exact:true})
 assert.equal(await pitch.inputValue(),'0')
 await pitch.fill('7')
 if(process.env.BD_PITCH_SCREENSHOT)await p.locator('.reborn-master').screenshot({path:process.env.BD_PITCH_SCREENSHOT})
 assert.equal(await pitch.inputValue(),'7')
 await btn('Reset Master pitch').click()
 assert.equal(await pitch.inputValue(),'0')
 await p.keyboard.press('Meta+z');assert.equal(await pitch.inputValue(),'7')
 const [download]=await Promise.all([p.waitForEvent('download'),menu('FILE','Save')])
 const data=JSON.parse(await fs.readFile(await download.path(),'utf8'))
 assert.equal(data.masterPitch,7);assert.equal(data.bpm,130)
 await p.reload()
 await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'pitch.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 await p.waitForFunction(()=>document.querySelector('[aria-label="Master pitch"]')?.value==='7')
 const levels=await p.evaluate(async()=>{
  const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
  const e=new AudioEngine(),rate=44100,b=new AudioBuffer({sampleRate:rate,length:2*rate,numberOfChannels:2})
  const freq=[[219,415],[327,545]],gain=.11
  for(let c=0;c<2;c++)for(let i=0;i<b.length;i++){
   const t=i/rate,on=t>=.24&&t<.84||t>=1.2&&t<1.6
   if(on)b.getChannelData(c)[i]=gain*(Math.sin(freq[c][0]*2*Math.PI*t)+.7*Math.sin(freq[c][1]*2*Math.PI*t))
  }
  e.setBpm(120);e.setArrangement(true,[],[]);e.setAudioClips([{id:'pitch',name:'test',buffer:b,start:0,track:0,offset:0,duration:b.duration,gain:1,region:'playlist'}])
  const coeff=(s,f,start=.41,end=.76)=>{
   let r=0,im=0,n=0
   for(let i=start*rate|0;i<end*rate;i++){r+=s[i]*Math.cos(f*2*Math.PI*i/rate);im+=s[i]*Math.sin(f*2*Math.PI*i/rate);n++}
   return Math.hypot(r,im)*2/n
  }
  const onset=(s,start)=>{
   const chunk=64
   for(let i=start*rate|0;i<s.length-chunk;i+=chunk){
    let sum=0;for(let j=i;j<i+chunk;j++)sum+=s[j]**2
    if(Math.sqrt(sum/chunk)>.012)return i/rate
   }
   return null
  }
  const results=[]
  for(const shift of [0,7,-12,0]){
   e.setMasterPitch(shift)
   const wav=await e.renderWav(rate,0),ratio=2**(shift/12)
   const stats=[0,1].map(c=>{
    const pcm=wav.getChannelData(c)
    return {tone:freq[c].map(f=>coeff(pcm,f*ratio)),wrong:freq[1-c].map(f=>coeff(pcm,f*ratio)),onsets:[onset(pcm,.18),onset(pcm,1.14)]}
   })
   results.push({shift,frames:wav.length,stats})
  }
  return results
 })
 assert.equal(levels[0].frames,88200)
 for(const state of levels)for(const [n,channel] of state.stats.entries()){
  assert.equal(state.frames,levels[0].frames)
  assert.ok(channel.tone.every(v=>v>.015),JSON.stringify(levels))
  assert.ok(channel.wrong.every(v=>v<.005),JSON.stringify(levels))
  for(let j=0;j<2;j++)assert.ok(Math.abs(channel.onsets[j]-levels[0].stats[n].onsets[j])<.025,JSON.stringify(levels))
 }
 assert.deepEqual(levels[3],{...levels[0],shift:0})
 const live=await p.evaluate(async()=>{
  const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
  const e=new AudioEngine()
  const status=[];e.setMasterPitchListener(v=>status.push(v))
  e.setMasterPitch(12)
  const c=await e.initialize()
  const analyser=c.createAnalyser();analyser.fftSize=4096
  e.pitchNode.connect(analyser)
  const mute=c.createGain();mute.gain.value=0;analyser.connect(mute).connect(c.destination)
  const osc=c.createOscillator(),level=c.createGain()
  osc.frequency.value=245;level.gain.value=.18;osc.connect(level).connect(e.master);osc.start()
  await new Promise(resolve=>setTimeout(resolve,350))
  const spectrum=new Float32Array(analyser.frequencyBinCount);analyser.getFloatFrequencyData(spectrum)
  let peak=0;for(let i=1;i<spectrum.length;i++)if(spectrum[i]>spectrum[peak])peak=i
  const frequency=peak*c.sampleRate/analyser.fftSize,connected=e.pitchConnected
  e.setMasterPitch(0)
  const restored=!e.pitchConnected
  osc.stop();e.dispose()
  return {status,connected,restored,frequency}
 })
 assert.ok(live.status.includes('ready')&&live.connected&&live.restored&&Math.abs(live.frequency-490)<15,JSON.stringify(live))
 console.log('PASS live AudioContext pitch and dry bypass',live)
 console.log('PASS Master Pitch UI, reset, undo, project save/reopen, real polyphonic stereo pitch, onset timing and exact render length',JSON.stringify(levels))
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
