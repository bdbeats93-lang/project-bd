// Run with Vite: BD_BROWSER_BASE=http://localhost:5173 node tests/vocal-wave-edit.cjs
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
const rate=16000
const pcm=Float32Array.from({length:rate*2},(_,i)=>(i<rate?.4:.27)*Math.sin(Math.PI*2*(i<rate?223:401)*i/rate))
const raw={rate,channels:[Buffer.from(pcm.buffer).toString('base64')]}
const take={id:'take',name:'Wave edit fixture',buffer:raw,start:4,track:1,region:'playlist',offset:.125,duration:1.55,playbackRate:1.1,gain:.81,vocalSource:1,pan:-21}
const fixture={format:'bd-studio-project',name:'Wave edit fixture',patternName:'Beat',patternId:'beat',master:78,bpm:120,channels:[
 {id:'one',name:'Drum 1',steps:Array(16).fill(false),volume:100,muted:false},
 {id:'two',name:'Drum 2',steps:Array(16).fill(false),volume:100,muted:false}],
 audioClips:[take,{...take,id:'other',start:16,track:2}]}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']})
 try{
 const p=await b.newPage({viewport:{width:1658,height:974},acceptDownloads:true});p.setDefaultTimeout(10500)
 await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}))
 await p.goto(process.env.BD_BROWSER_BASE||'http://localhost:5173/')
 await p.locator('dialog.bd-startup-intro').waitFor({state:'hidden'})
 const btn=(name)=>p.getByRole('button',{name,exact:true})
 const open=async data=>p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'waves.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 const save=async()=>{
  const [download]=await Promise.all([p.waitForEvent('download'),btn('Save').click()])
  return JSON.parse(await fs.readFile(await download.path(),'utf8'))
 }
 await open(fixture)
 await btn('VIEW').click()
 await p.locator('#studio-menu').getByRole('button',{name:'Vocal Studio',exact:true}).click()
 const choose=p.getByLabel('Choose Playlist take')
 await choose.selectOption('take')
 const wave=p.getByRole('group',{name:'Select range in Wave edit fixture',exact:true})
 const drag=async(a,b)=>{
  const box=await wave.boundingBox(),y=box.y+box.height/2
  await p.mouse.move(box.x+box.width*a,y);await p.mouse.down();await p.mouse.move(box.x+box.width*b,y,{steps:10})
  await wave.locator('.take-wave-selection').waitFor()
  await p.mouse.up()
 }
 await btn('Zoom in waveform').click()
 assert.equal(await p.getByLabel('Waveform zoom').textContent(),'2×')
 await p.getByLabel('Waveform scroll').press('End')
 await btn('Zoom out waveform').click()
 await drag(.18,.40)
 if(process.env.BD_VOCAL_WAVE_SCREENSHOT)await p.locator('.treatment-deck').screenshot({path:process.env.BD_VOCAL_WAVE_SCREENSHOT})
 await btn('Silence').click()
 assert.ok(await p.getByText('Range silenced in this draft; duration unchanged.').isVisible())
 await p.evaluate(()=>{
  const original=AudioBufferSourceNode.prototype.start;window.vocalWaveAudit=[]
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer?.sampleRate===16000&&this.loop){
    const data=this.buffer.getChannelData(0),start=9000,end=10400
    let peak=0;for(let i=start;i<end;i++)peak=Math.max(peak,Math.abs(data[i]))
    window.vocalWaveAudit.push(peak)
   }
   return original.apply(this,args)
  }
 })
 await btn('Audition Treated').click();await p.waitForFunction(()=>document.querySelector('[aria-label="Audition Treated"]')?.getAttribute('aria-pressed')==='true'||[...document.querySelectorAll('.treatment-audition button')].find(e=>e.textContent.includes('Audition Treated'))?.getAttribute('aria-pressed')==='true')
 await btn('Audition Original').click();await p.waitForFunction(()=>[...document.querySelectorAll('.treatment-audition button')].find(e=>e.textContent.includes('Audition Original'))?.getAttribute('aria-pressed')==='true')
 const audition=await p.evaluate(()=>window.vocalWaveAudit)
 assert.equal(audition[0],0);assert.ok(audition.at(-1)>.25,JSON.stringify(audition))
 await btn('Stop audition').click()
 await drag(.55,.74)
 await btn('Delete range').click()
 await btn('Undo waveform edit').click()
 assert.ok(await p.getByText('Undid the last waveform edit.').isVisible())
 await drag(.55,.74)
 await btn('Delete range').click()
 await btn('Replace in Playlist').click()
 await btn('Restore original').waitFor()
 const result=await save(),saved=result.audioClips.find(c=>c.id==='take')
 assert.equal(saved.vocalWave.edits.length,2)
 const [silent,deleted]=saved.vocalWave.edits
 assert.equal(silent.kind,'silence');assert.equal(deleted.kind,'delete')
 assert.equal(saved.duration,(saved.vocalWave.appliedFrames/rate)/take.playbackRate)
 assert.ok(saved.duration<take.duration-.20)
 for(const k of ['id','start','track','mixerDestination','gain','vocalSource','playbackRate','offset','pan'])assert.equal(saved[k],take[k])
 assert.deepEqual(saved.originalVocalBuffer,raw)
 assert.deepEqual(result.audioClips.find(c=>c.id==='other').buffer,raw)
 const rendered=Buffer.from(saved.buffer.channels[0],'base64')
 const read=(i)=>rendered.readFloatLE(i*4)
 const peak=(first,last)=>{let amp=0;for(let i=first;i<last;i++)amp=Math.max(amp,Math.abs(read(i)));return amp}
 const quiet=peak(silent.start+1800,silent.end-1100),audible=peak(3500,5600)
 assert.ok(quiet<audible*.04&&audible>.04,JSON.stringify({quiet,audible,silent,deleted}))
 await p.keyboard.press('Meta+z');await p.waitForFunction(()=>![...document.querySelectorAll('.treatment-actions button')].some(b=>b.textContent.includes('Restore original')))
 await open(result)
 await choose.selectOption('take')
 await btn('Restore original').click()
 const restored=(await save()).audioClips.find(c=>c.id==='take')
 assert.deepEqual(restored.buffer,raw)
 assert.ok(Math.abs(restored.duration-take.duration)<1/rate)
 assert.equal(restored.vocalWave,undefined)
 const staging=await p.evaluate(async()=>{
  const {applyVocalWaveEdits}=await import('/src/audio/VocalWaveEdits.ts')
  const b=new AudioBuffer({numberOfChannels:1,sampleRate:16000,length:8})
  b.copyToChannel(Float32Array.from([1,2,3,4,5,6,7,8]),0)
  return Array.from(applyVocalWaveEdits(b,[{kind:'silence',start:1,end:3,tail:8},{kind:'delete',start:4,end:6,tail:8}]).getChannelData(0))
 })
 assert.deepEqual(staging,[1,0,0,4,7,8,0,0])
 console.log('PASS actual waveform drag, zoom/scroll, silence/delete, draft Undo, original/processed audition, audible waveform effect, clip routing and neighboring take unchanged, project Undo, save/reopen/restore', {quiet,audible})
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
