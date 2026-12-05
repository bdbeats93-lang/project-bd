// Run with Vite: BD_BROWSER_BASE=http://localhost:5173 node tests/mixer-organization.cjs
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
const rate=16000
const pcm=Float32Array.from({length:rate},(_,i)=>.3*Math.sin(Math.PI*2*223*i/rate))
const raw={rate,channels:[Buffer.from(pcm.buffer).toString('base64')]}
const take={id:'take',name:'Received vocal',buffer:raw,start:4,track:1,region:'playlist',offset:0,duration:1,gain:1,mixerDestination:'clap'}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 const p=await b.newPage({viewport:{width:1658,height:974},acceptDownloads:true});p.setDefaultTimeout(10500)
 await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}))
 await p.goto(process.env.BD_BROWSER_BASE||'http://localhost:5173/')
 await p.locator('dialog.bd-startup-intro').waitFor({state:'hidden'})
 const btn=(name)=>p.getByRole('button',{name,exact:true})
 const strip=id=>p.locator(`[data-mixer-strip="${id}"] .strip-name`)
 const order=()=>p.locator('.mixer-route-layout .strip').evaluateAll(elements=>elements.map(e=>e.dataset.mixerStrip))
 const open=async data=>p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'mixer.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 const save=async()=>{
  const [download]=await Promise.all([p.waitForEvent('download'),btn('Save').click()])
  return JSON.parse(await fs.readFile(await download.path(),'utf8'))
 }
 assert.equal(await strip('kick').textContent(),'Insert 01')
 assert.equal(await strip('clap').textContent(),'Insert 02')
 assert.equal(await strip('vocals').textContent(),'Insert 05')
 if(process.env.BD_MIX_ORG_SCREENSHOT){await btn('Maximize Mixer').click();await p.screenshot({path:process.env.BD_MIX_ORG_SCREENSHOT});await btn('Restore Mixer').click()}
 await btn('Kik step 1').click()
 assert.equal(await strip('kick').textContent(),'Kik')
 await strip('kick').click();await btn('Rename Mixer channel').click()
 await p.getByLabel('Mixer insert name').fill('Main drums')
 await btn('Rename').click()
 assert.equal(await strip('kick').textContent(),'Main drums')
 let fixture=await save()
 const defaults=await p.evaluate(async()=>{const {defaultStrip}=await import('/src/audio/Mixer.ts');return defaultStrip()})
 fixture.mix.kick={...defaults,...fixture.mix.kick,pan:-64,slots:[{kind:'eq',enabled:true,amount:35},{kind:'compressor',enabled:true,amount:65}],routes:{master:74}}
 fixture.mix.clap={...defaults,routes:{kick:61}}
 fixture.lanes=[
 {target:'kick',parameter:'slot:0:eq:band-0-gain',points:[{step:0,value:1}]},
 {target:'kick',parameter:'slot:1:compressor:threshold',points:[{step:0,value:-40}]},
 {target:'clap',parameter:'slot:0:eq:band-0-gain',points:[{step:0,value:4}]}
 ]
 fixture.audioClips=[take]
 fixture.playlistTrackNames[1]='Verse'
 await open(fixture)
 await p.waitForFunction(()=>document.querySelector('[data-mixer-strip="clap"] .strip-name')?.textContent==='Verse')
 const before=await order()
 await strip('kick').click();await p.keyboard.press('Shift+ArrowRight')
 assert.equal((await order())[2],'kick');assert.equal(await strip('kick').getAttribute('aria-pressed'),'true')
 await p.keyboard.press('Meta+z');assert.deepEqual(await order(),before)
 await p.keyboard.press('Meta+Shift+z');assert.equal((await order())[2],'kick')
 await btn('Show insert effects').click()
 assert.equal(await p.getByLabel('Mixer insert channel').inputValue(),'kick')
 await btn('Select effect slot 1').click();await p.keyboard.press('Shift+ArrowDown')
 const fx=(i)=>p.getByLabel('Effect slot '+i,{exact:true})
 assert.equal(await fx(1).inputValue(),'compressor');assert.equal(await fx(2).inputValue(),'eq')
 await btn('Select effect slot 2').waitFor()
 assert.equal(await btn('Select effect slot 2').getAttribute('aria-pressed'),'true')
 await p.keyboard.press('Meta+z');assert.equal(await fx(1).inputValue(),'eq')
 await p.keyboard.press('Meta+Shift+z');assert.equal(await fx(1).inputValue(),'compressor')
 const data=await save()
 assert.equal(data.mix.kick.busName,'Main drums');assert.equal(data.mix.kick.pan,-64)
 assert.equal(data.mix.kick.routes.master,74);assert.equal(data.mix.clap.routes.kick,61)
 assert.equal(data.audioClips.find(c=>c.id==='take').mixerDestination,'clap')
 assert.equal(data.lanes[0].parameter,'slot:1:eq:band-0-gain')
 assert.equal(data.lanes[1].parameter,'slot:0:compressor:threshold')
 assert.equal(data.lanes[2].parameter,'slot:0:eq:band-0-gain')
 await p.reload();await open(data)
 await p.waitForFunction(()=>document.querySelectorAll('.mixer-route-layout .strip')[2]?.dataset.mixerStrip==='kick')
 assert.equal(await strip('kick').textContent(),'Main drums')
 await strip('kick').click();await btn('Show insert effects').click()
 assert.equal(await fx(1).inputValue(),'compressor');assert.equal(await fx(2).inputValue(),'eq')
 console.log('PASS blank names, Rack/clip auto names, manual override, stable Mixer IDs/routing and FX slot/automation reorder, Undo/Redo and save/reopen')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
