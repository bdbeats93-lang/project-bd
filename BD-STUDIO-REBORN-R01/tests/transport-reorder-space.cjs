const assert=require('node:assert/strict')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']})
 try {
  const p=await b.newPage({viewport:{width:1658,height:974}})
  p.setDefaultTimeout(11000)
  await p.goto(process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/')
  await p.locator('.bd-startup-intro').waitFor({state:'hidden'})
  const button=n=>p.getByRole('button',{name:n,exact:true})
  const chip=button('Play / Pause')
  const rate=16000,pcm=Float32Array.from({length:rate*16},(_,i)=>.15*Math.sin(i/rate*Math.PI*2*181))
  const fixture={format:'bd-studio-project',version:11,name:'Live reorder check',patternName:'Pattern 1',patternId:'pattern',bpm:120,master:78,neutralMixerNames:true,
   channels:[{id:'kick',name:'Kik',steps:Array(16).fill(false),volume:70},{id:'clap',name:'Clap',steps:Array(16).fill(false),volume:80}],notes:[],
   audioClips:[{id:'test',name:'Tone',region:'playlist',start:0,track:0,offset:0,duration:16,gain:1,buffer:{rate,channels:[Buffer.from(pcm.buffer).toString('base64')]}}],
   mix:{kick:{level:100,pan:0,mute:false,solo:false,low:0,mid:0,high:0,compressor:false,reverb:0,delay:0,limiter:false,slots:[{kind:'gain',enabled:true,amount:50},{kind:'filter',enabled:true,amount:65}]}}}
  await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'reorder.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
  await p.getByText('Live reorder check',{exact:true}).first().waitFor()
  await p.evaluate(async()=>{
    const {AudioEngine}=await import('/src/audio/AudioEngine.ts')
    window.reorderTest={stops:0}
    const stop=AudioEngine.prototype.stop
    AudioEngine.prototype.stop=function(...args){window.reorderTest.stops++;return stop.apply(this,args)}
  })
  const stops=()=>p.evaluate(()=>window.reorderTest.stops)
  const waitPlaying=on=>p.waitForFunction(on=>document.querySelector('.transport-btn[title="Play / Pause"]').getAttribute('aria-pressed')===String(on),on)
  const strip=id=>p.locator(`[data-mixer-strip="${id}"] .strip-name`)
  await button('SONG').click()
  await chip.click();await waitPlaying(true)
  const before=await stops()
  await strip('kick').click()
  await p.keyboard.press('Shift+ArrowRight')
  assert.equal(await p.locator('.strip').nth(2).getAttribute('data-mixer-strip'),'kick')
  await button('Show insert effects').click()
  await button('Select effect slot 1').click()
  await p.keyboard.press('Shift+ArrowDown')
  assert.equal(await p.getByLabel('Effect slot 1',{exact:true}).inputValue(),'filter')
  assert.equal(await stops(),before,'Moving an FX must not stop audio playback')
  await waitPlaying(true)
  const selected=button('Select effect slot 2')
  await selected.focus()
  await p.keyboard.press('Space');await waitPlaying(false)
  assert.equal(await selected.getAttribute('aria-pressed'),'true')
  await p.keyboard.press('Space');await waitPlaying(true)
  assert.equal(await selected.getAttribute('aria-pressed'),'true')
  const after=await stops()
  await button('Select Playlist track 1').click()
  await p.keyboard.press('Shift+ArrowDown')
  assert.equal(await p.locator('[data-playlist-track="1"] .playlist-audio-clip').count(),1)
  await waitPlaying(true)
  assert.equal(await stops(),after,'Moving a Playlist lane must not stop audio playback')
  // When focused on an FX chooser or a gain/mixer control, Space still drives transport.
  await p.getByLabel('Effect slot 2',{exact:true}).focus()
  await p.keyboard.press('Space');await waitPlaying(false)
  assert.equal(await p.getByLabel('Effect slot 2',{exact:true}).inputValue(),'gain')
  const search=p.getByPlaceholder('Search sounds and files')
  await search.fill('Vocal');await search.press('End');await search.press('Space');await search.press('A')
  assert.equal(await search.inputValue(),'Vocal A')
  await waitPlaying(false)
  console.log('PASS Mixer strips, FX and Playlist lanes reorder without stopping; selected FX and select menu Space exclusively Play/Pause; text fields still enter a space')
 } finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)})
