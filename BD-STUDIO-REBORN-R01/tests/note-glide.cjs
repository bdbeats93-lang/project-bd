// Run with Vite: BD_BROWSER_BASE=http://localhost:5173 node tests/note-glide.cjs
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 const p=await b.newPage({viewport:{width:1658,height:974},acceptDownloads:true});p.setDefaultTimeout(11000)
 await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}))
 await p.goto(process.env.BD_BROWSER_BASE||'http://localhost:5173/')
 await p.locator('dialog.bd-startup-intro').waitFor({state:'hidden'})
 const btn=(name)=>p.getByRole('button',{name,exact:true})
 const menu=async(name,item)=>{await btn(name).click();await p.locator('#studio-menu').getByRole('button',{name:item,exact:true}).click()}
 await menu('VIEW','Piano Roll')
 const cell=(pitch,step)=>p.locator(`[data-piano-pitch="${pitch}"][data-piano-step="${step}"]`)
 await cell(78,2).click()
 await p.locator('.piano-note-region[data-note-pitch="78"]').dblclick({position:{x:12,y:8}})
 const dialog=p.getByRole('dialog',{name:'Note properties',exact:true});await dialog.waitFor()
 const slide=btn('Slide'),porta=btn('Portamento')
 assert.equal(await slide.getAttribute('aria-pressed'),'false')
 await slide.click()
 assert.equal(await slide.getAttribute('aria-pressed'),'true')
 if(process.env.BD_GLIDE_SCREENSHOT)await dialog.screenshot({path:process.env.BD_GLIDE_SCREENSHOT})
 await porta.click()
 assert.equal(await slide.getAttribute('aria-pressed'),'false')
 assert.equal(await porta.getAttribute('aria-pressed'),'true')
 await btn('Accept').click()
 const note=p.locator('.piano-note-region[data-note-pitch="78"]')
 assert.equal(await note.getAttribute('data-note-glide'),'portamento')
 await p.keyboard.press('Meta+z');assert.equal(await note.getAttribute('data-note-glide'),null)
 await p.keyboard.press('Meta+Shift+z');assert.equal(await note.getAttribute('data-note-glide'),'portamento')
 const [download]=await Promise.all([p.waitForEvent('download'),menu('FILE','Save')])
 const data=JSON.parse(await fs.readFile(await download.path(),'utf8'))
 assert.equal(data.notes.find(n=>n.pitch===78).glide,'portamento')
 await p.reload()
 await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'glide.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 await p.waitForFunction(()=>!!document.querySelector('[data-note-glide="portamento"]'))
 const report=await p.evaluate(async()=>{
  const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
  const {encodeMidi,decodeMidi}=await import('/src/audio/Midi.ts')
  const rate=44100
  const source={pitch:69,step:0,length:8,velocity:85},slide={pitch:81,step:2,length:2,velocity:85,glide:'slide'}
  const starter={...source,length:4},arrival={...slide,step:4,length:5,glide:'portamento'}
  const engine=new AudioEngine()
  engine.setBpm(120)
  engine.setInstrument({instrument:'BD SYNTH',wave:'sine',attack:.004,decay:.045,sustain:.7,release:.012,cutoff:8000,drive:0})
  const sample=new AudioBuffer({sampleRate:rate,length:2*rate,numberOfChannels:1})
  sample.copyToChannel(Float32Array.from({length:sample.length},(_,i)=>.15*Math.sin(440*2*Math.PI*i/rate)),0)
  async function render(notes,song=false,trim=0,sampler=false){
   const channels=[{id:'sample',name:'Pitched sample',steps:Array(16).fill(false),volume:100,muted:false,sample,sampleRootPitch:69}]
   const rows=sampler?notes.map(n=>({...n,channelId:'sample'})):notes
   engine.setChannels(channels);engine.setNotes(rows)
   engine.setArrangement(song,[{id:'p',channels,notes:rows}],[{track:0,bar:0,pattern:'p',trimBeats:trim}])
   return (await engine.renderWav(rate,0)).getChannelData(0)
  }
  const freq=(wave,start,end)=>{
   const hits=[]
   for(let i=start*rate|0;i<end*rate;i++)if(wave[i-1]<0&&wave[i]>=0)hits.push(i-wave[i]/(wave[i]-wave[i-1]))
   return (hits.length-1)*rate/(hits.at(-1)-hits[0])
  }
  const trace=[]
  for(const [song,sampler] of [[false,false],[true,false],[false,true],[true,true]]){
   const pcm=await render([source,slide],song,0,sampler)
   trace.push([song,sampler,freq(pcm,.09,.19),freq(pcm,.35,.40),freq(pcm,.58,.68)])
  }
  const port=[]
  for(const song of [false,true]){
   const pcm=await render([starter,arrival],song)
   port.push([song,freq(pcm,.53,.555),freq(pcm,.7,.8)])
  }
  const trimmed=await render([source,slide],true,1.12)
  const only=await render([slide])
  const standard=decodeMidi(encodeMidi([source,slide],120)).notes
  return {trace,port,trimmed:freq(trimmed,.1,.25),silent:only.every(v=>v===0),standard}
 })
 for(const [song,sampler,low,mid,high] of report.trace){
  assert.ok(Math.abs(low-440)<12&&mid>470&&mid<800&&Math.abs(high-880)<15,JSON.stringify(report))
 }
 for(const [song,early,settled] of report.port)assert.ok(early>460&&early<690&&Math.abs(settled-880)<15,JSON.stringify(report))
 assert.ok(Math.abs(report.trimmed-880)<15,JSON.stringify(report))
 assert.equal(report.silent,true);assert.equal(report.standard.length,1)
 console.log('PASS real Piano Roll glide dialog, exclusive flags and Undo/Redo, save/reopen, PAT/Song synth+sample glides, silent targets, trimmed clips, adjacent portamento, no target false notes in MIDI',JSON.stringify(report))
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
