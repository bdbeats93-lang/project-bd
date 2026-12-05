const assert=require('node:assert/strict')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']})
 try {
  const p=await b.newPage({viewport:{width:1052,height:974}})
  await p.goto(process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/')
  await p.locator('.bd-startup-intro').waitFor({state:'hidden'})
  const control=p.getByRole('button',{name:'Master clipping monitor, click to clear peak hold'})
  assert.equal(await control.isVisible(),true)
  await p.getByRole('button',{name:'Play / Pause',exact:true}).click()
  await p.waitForFunction(()=>document.querySelector('.transport-clip-monitor')?.getAttribute('data-state')==='ready')
  assert.equal(await control.getAttribute('data-over'),'false')
  await control.click()
  await p.getByRole('button',{name:'Stop',exact:true}).click()
  const rate=44100,n=rate/4|0
  const samples=direction=>{const x=Buffer.alloc(n*4);for(let i=0;i<n;i++)x.writeFloatLE(.86*direction*Math.sin(i*Math.PI/12),i*4);return x.toString('base64')}
  const project={format:'bd-studio-project',name:'Clipping Demo',master:100,bpm:120,patternName:'Test',patternId:'test',channels:[{id:'kick',name:'Kik',steps:Array(16).fill(false),volume:80}],notes:[],
   audioClips:[{id:'audio',name:'Stereo pulse',region:'playlist',start:0,track:0,offset:0,duration:n/rate,gain:1.75,buffer:{rate,channels:[samples(1),samples(-1)]}}]}
  await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'clip-monitor.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))})
  await p.getByText('Clipping Demo',{exact:true}).first().waitFor()
  await p.getByRole('button',{name:'SONG',exact:true}).click()
  await p.getByRole('button',{name:'Play / Pause',exact:true}).click()
  await p.waitForFunction(()=>document.querySelector('.transport-clip-monitor')?.getAttribute('data-over')==='true')
  await p.getByRole('button',{name:'Stop',exact:true}).click()
  assert.equal(await control.getAttribute('data-over'),'true','The red clip hold must survive Stop')
  await control.click()
  assert.equal(await control.getAttribute('data-over'),'false')
  // Test exact audio samples, including one over-range sample present in only one
  // side of the final stereo signal and a normal sustained peak.
  const metrics=await p.evaluate(async()=>{
   const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
   const e=new AudioEngine(),ctx=await e.initialize()
   async function until(f){const stop=performance.now()+4000;while(!f()){if(performance.now()>stop)throw Error(JSON.stringify(e.masterClipReading()));await new Promise(r=>setTimeout(r,25))}}
   const result=[]
   await until(()=>e.masterClipReading().state==='ready')
   for(const shifted of [false,true]){
    if(shifted){e.setMasterPitch(7);await until(()=>e.pitchStatus==='ready')}
    const buf=ctx.createBuffer(2,8192,ctx.sampleRate)
    buf.getChannelData(0).fill(.25)
    const source=ctx.createBufferSource();source.buffer=buf
    source.connect(shifted?e.pitchOutput:e.speakerOutput)
    source.start()
    await until(()=>e.masterClipReading().held>.2)
    result.push(e.masterClipReading());await new Promise(r=>setTimeout(r,240))
    e.clearMasterClipReading()
   }
   const tiny=ctx.createBuffer(2,128,ctx.sampleRate);tiny.getChannelData(1)[31]=1.25
   const burst=ctx.createBufferSource();burst.buffer=tiny;burst.connect(e.speakerOutput);burst.start(ctx.currentTime+.09)
   await until(()=>e.masterClipReading().over)
   await new Promise(r=>setTimeout(r,190))
   result.push(e.masterClipReading())
   e.clearMasterClipReading();await new Promise(r=>setTimeout(r,190))
   result.push(e.masterClipReading())
   e.dispose()
   return result
  })
  assert.ok(metrics[0].held>.24&&metrics[0].held<.27&&!metrics[0].over)
  assert.ok(metrics[1].held>.20&&!metrics[1].over)
  assert.ok(metrics[2].held>=1.25&&metrics[2].peak===0&&metrics[2].over)
  assert.equal(metrics[3].held,0);assert.equal(metrics[3].over,false)
  console.log('PASS top transport indicator, clean output, post-Master Pitch tap, one-sample right-channel overload latch, reset',metrics)
 } finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
