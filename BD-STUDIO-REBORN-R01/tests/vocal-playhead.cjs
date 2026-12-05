const assert=require('node:assert/strict')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
const rate=16000
const pcm=Float32Array.from({length:rate*5},(_,i)=>{
 const t=i/rate,bg=.012*Math.sin(2*Math.PI*1570*t)
 return bg+(t<.55||t>4.65?0:.32*Math.sin(2*Math.PI*(t>2?610:220)*t))
})
const raw={rate,channels:[Buffer.from(pcm.buffer).toString('base64')]}
const take={id:'take',name:'Seek fixture',buffer:raw,start:5,track:1,region:'playlist',offset:.250,duration:4.15,playbackRate:1.05,gain:.81,vocalSource:1,pan:-21}
const span=Math.round(take.duration*take.playbackRate*rate)/rate
const fixture={format:'bd-studio-project',name:'Seek fixture',patternName:'Beat',patternId:'beat',master:78,bpm:120,channels:[
 {id:'one',name:'Drum 1',steps:Array(16).fill(false),volume:100,muted:false},
 {id:'two',name:'Drum 2',steps:Array(16).fill(false),volume:100,muted:false}],
 audioClips:[take,{...take,id:'other',name:'Other take',start:16,track:2}]}
const close=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']})
 try{
  const p=await b.newPage({viewport:{width:1380,height:850},acceptDownloads:true});p.setDefaultTimeout(10500)
  await p.addInitScript(()=>{
   const initial=AudioBufferSourceNode.prototype.start
   window.vocalStarts=[]
   AudioBufferSourceNode.prototype.start=function(at,from,...args){
    if(this.loop&&this.buffer?.sampleRate===16000)window.vocalStarts.push({at,from,length:this.loopEnd-this.loopStart})
    return initial.call(this,at,from,...args)
   }
  })
  await p.goto(process.env.BD_BROWSER_BASE||'http://localhost:5173/')
  await p.locator('dialog.bd-startup-intro').waitFor({state:'hidden'})
  const btn=(name)=>p.getByRole('button',{name,exact:true})
  await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'waves.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
  await btn('VIEW').click()
  await p.locator('#studio-menu').getByRole('button',{name:'Vocal Studio',exact:true}).click()
  assert.equal(await btn('Legacy vocal editor').count(),0)
  const choose=p.getByLabel('Choose Playlist take')
  await choose.selectOption('take')
  const wave=p.getByRole('group',{name:'Select range in Seek fixture',exact:true})
  const ruler=p.getByRole('slider',{name:'Vocal playhead',exact:true})
  const cursor=p.getByLabel('Vocal playhead time'),line=wave.locator('.take-wave-playhead')
  const position=async()=>+(await cursor.getAttribute('data-time'))
  const starts=()=>p.evaluate(()=>window.vocalStarts.slice())
  const box=await wave.boundingBox(),mark=box.y+box.height*.52
  assert.ok(await line.isVisible());assert.equal(await position(),0)
  await p.mouse.click(box.x+box.width*.3,mark)
  close(await position(),span*.3,.006)
  assert.equal((await starts()).length,0,'Idle seek must not start audio.')
  const rule=await ruler.boundingBox(),ry=rule.y+rule.height*.52
  await p.mouse.move(rule.x+rule.width*.3,ry);await p.mouse.down();await p.mouse.move(rule.x+rule.width*.49,ry,{steps:8});await p.mouse.up()
  const idleSeek=await position();close(idleSeek,span*.49,.006)
  await p.getByText('Reduces steady noise even while the voice is audible.',{exact:true}).waitFor()
  await btn('Audition Treated').click()
  await p.waitForFunction(()=>window.vocalStarts.length===2)
  let s=await starts()
  close(s[0].from,take.offset+idleSeek,1/rate);close(s[1].from,s[0].from,1/rate);close(s[1].at,s[0].at,.001)
  await p.waitForFunction(at=>+document.querySelector('[aria-label="Vocal playhead time"]').dataset.time>at+.14,idleSeek)
  const serial=await p.getByLabel('Audition elapsed').getAttribute('data-session')
  assert.ok(serial!=='0')
  const clip=await position(),cursorX=box.x+box.width*clip/span
  await p.mouse.move(cursorX,mark);await p.mouse.down();await p.mouse.move(box.x+box.width*.70,mark,{steps:3});await p.mouse.up()
  await p.waitForFunction(()=>window.vocalStarts.length===4)
  s=await starts()
  close(s[2].from,take.offset+span*.70,.01);close(s[3].from,s[2].from,1/rate);close(s[3].at,s[2].at,.001)
  assert.equal(await p.getByLabel('Audition elapsed').getAttribute('data-session'),serial)
  assert.ok(await btn('Silence').isDisabled(),'Dragging the playhead must not create an edit selection.')
  await btn('Stop audition').click()
  const paused=await position();assert.ok(paused>span*.70-.07)
  await p.waitForTimeout(140);close(await position(),paused,1/rate)
  assert.ok(await line.isVisible())
  await btn('Audition Original').click();await p.waitForFunction(()=>window.vocalStarts.length===5)
  s=await starts();close(s[4].from,take.offset+paused,1/rate)
  await p.mouse.click(rule.x+rule.width*.33,ry)
  await p.waitForFunction(()=>window.vocalStarts.length===6)
  s=await starts();close(s[5].from,take.offset+span*.33,.01)
  await p.mouse.click(rule.x+rule.width*.94,ry)
  await p.waitForFunction(()=>window.vocalStarts.length===7)
  const expectedLoopThreshold=span*.90
  await p.waitForFunction(at=>+document.querySelector('[aria-label="Vocal playhead time"]').dataset.time>at,expectedLoopThreshold)
  await p.waitForFunction(()=>+document.querySelector('[aria-label="Vocal playhead time"]').dataset.time<.21)
  await btn('Stop audition').click()
  await ruler.press('Home')
  await btn('Zoom in waveform').click()
  await p.getByLabel('Waveform scroll').press('End')
  assert.ok(await line.isVisible())
  assert.equal(await line.getAttribute('data-edge'),'before')
  const visibleStart=(span-Math.ceil(span*rate/2)/rate)
  await p.mouse.click(rule.x+rule.width*.46,ry)
  close(await position(),visibleStart+.46*(span-visibleStart),.01)
  await ruler.press('Home');assert.equal(await position(),0)
  await ruler.press('Shift+ArrowRight');close(await position(),.1,1/rate)
  await btn('Zoom out waveform').click()
  await p.mouse.move(box.x+box.width*.16,mark);await p.mouse.down();await p.mouse.move(box.x+box.width*.38,mark,{steps:8});await p.mouse.up()
  assert.ok(await btn('Silence').isEnabled());assert.ok(await btn('Delete range').isEnabled())
  if(process.env.BD_VOCAL_PLAYHEAD_SCREENSHOT)await p.locator('.treatment-deck').screenshot({path:process.env.BD_VOCAL_PLAYHEAD_SCREENSHOT})
  await choose.selectOption('other')
  await p.waitForFunction(()=>+document.querySelector('[aria-label="Vocal playhead time"]').dataset.time===0)
  assert.equal(await position(),0)
  console.log('PASS idle click/drag, exact source and processed seek, same graph session, paused retention, looping clock, original seek, zoom/scroll, keyboard, edit selection, independent takes and Legacy button removed.')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
