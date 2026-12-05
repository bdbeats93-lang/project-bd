/*
 End-to-end Chromium test: editable native patterns → Playlist → simulated
 mic → Vocal Treatment + route → portable project → explicit WAV + stems.
 BD_SESSION_OUT optionally keeps the clean instrumental project and WAV.
*/
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')

const wavHeader=(length,rate,channels,bits)=>{
 const b=Buffer.alloc(44)
 b.write('RIFF',0);b.writeUInt32LE(length+36,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20)
 b.writeUInt16LE(channels,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*channels*bits/8,28)
 b.writeUInt16LE(channels*bits/8,32);b.writeUInt16LE(bits,34);b.write('data',36);b.writeUInt32LE(length,40);return b
}
async function micFixture(file){
 const rate=48000,pcm=Buffer.alloc(rate*8)
 for(let i=0;i<pcm.length/2;i++){
  const t=i/rate,envelope=t<.18||t>3.9?0:.48*Math.max(0,Math.sin(2*Math.PI*2.35*(t-.18)))**.6
  const p=t*331+.066*Math.sin(2*Math.PI*5*t)
  const value=envelope*(Math.sin(p*2*Math.PI)+.28*Math.sin(p*4*Math.PI)+.14*Math.sin(p*6*Math.PI))+.018*Math.sin(2*Math.PI*50*t)
  pcm.writeInt16LE(Math.round(18000*value),i*2)
 }
 await fs.writeFile(file,Buffer.concat([wavHeader(pcm.length,rate,1,16),pcm]))
}
function inspectWav(b,windows){
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE')
 const channels=b.readUInt16LE(22),rate=b.readUInt32LE(24),bits=b.readUInt16LE(34),frameBytes=b.readUInt16LE(32),count=b.readUInt32LE(40)/frameBytes
 assert.equal(channels,2);assert.ok(bits===24||bits===16)
 const bytes=bits/8
 let peak=0,difference=0,clips=0
 const ms=windows.map(([a,z])=>[a*rate|0,z*rate|0,0,0])
 for(let i=0;i<count;i++){
  const l=b.readIntLE(44+frameBytes*i,bytes)/2**(bits-1),r=b.readIntLE(44+frameBytes*i+bytes,bytes)/2**(bits-1)
  peak=Math.max(peak,Math.abs(l),Math.abs(r));difference+=Math.abs(l-r);if(Math.max(Math.abs(l),Math.abs(r))>.999)clips++
  for(const band of ms){if(i>=band[0]&&i<band[1]){band[2]+=(l*l+r*r)/2;band[3]++}}
 }
 return {rate,bits,peak,clips,seconds:count/rate,stereo:difference/count,windows:ms.map(([,,p,n])=>Math.sqrt(p/Math.max(1,n)))}
}
function zipEntries(b){
 const result={}
 let at=0
 while(at+30<b.length&&b.readUInt32LE(at)===0x04034b50){
  assert.equal(b.readUInt16LE(at+8),0)
  const length=b.readUInt32LE(at+18),nameLen=b.readUInt16LE(at+26),extra=b.readUInt16LE(at+28)
  const name=b.toString('utf8',at+30,at+30+nameLen)
  const start=at+30+nameLen+extra
  result[name]=b.subarray(start,start+length);at=start+length
 }
 return result
}
const bpm=130,beat=60/bpm
function makeProject(blank){
 const stock=blank.channels.slice(0,4).map((c,i)=>({...c,volume:[68,49,56,31][i]}))
 const extra=[
  {id:'phase-keys',name:'Ember Felt',instrumentPresetId:'ember-felt',volume:61,pan:-12},
  {id:'phase-pad',name:'Cyan Haze',instrumentPresetId:'cyan-haze',volume:39,pan:18},
  {id:'phase-bass',name:'Midnight Floor',instrumentPresetId:'midnight-floor',volume:66},
  {id:'phase-lead',name:'Smoke Pluck',instrumentPresetId:'smoke-pluck',volume:42,pan:26},
 ]
 const patterns=['Intro · F♯m','Groove · Dmaj7','Turn · Aadd9','Outro · E6'].map((name,k)=>{
  const chords=[[54,57,61,64],[50,54,57,61],[57,61,64,71],[52,56,59,61]]
  const lead=[[73,76,69,68],[69,73,71,66],[76,73,71,69],[71,68,66,64]][k]
  const bass=[30,26,33,28][k]
  const note=(id,pitch,step,length,velocity,pan=0)=>({channelId:id,pitch,step,length,velocity,pan,volume:100})
  const keys=chords[k].flatMap((pitch,i)=>[
   note('phase-keys',pitch,.3*i,12.4-i*.2,72-i*5),note('phase-keys',pitch,17+.28*i,9.3,64-i*4),
  ])
  const pad=chords[k].map((p,i)=>note('phase-pad',p+12,1+i*.08,k===3?19:27,40+i*3))
  const melody=lead.map((p,i)=>note('phase-lead',p,[5.08,11.06,22.09,27.12][i],k===3?1.7:2.28,62-i*4,(i%2?7:-9)))
  const bassNotes=k===0?[]:[[0,6.6,bass],[10,4.6,bass],[16,5.25,bass],[24,k===3?3.8:5.7,bass+(k===2?7:0)]].map(([step,len,n],i)=>note('phase-bass',n,step,len,75-i*4))
  const drumSteps=k===0?[[],[],[],[14,22,28,30]]:k===3?[[0,10,16],[8,24],[8,24],[2,4,7,10,14,18,22,25]]:[[0,6,10,16,23,26],[8,24],[8,24],[2,4,7,10,12,14,18,20,22,25,28,30,31]]
  return {id:'phase-'+k,name,notes:[...keys,...pad,...melody,...bassNotes],channels:[...stock,...extra].map((c,i)=>({...c,muted:false,
   steps:Array.from({length:32},(_,j)=>!!drumSteps[i]?.includes(j)),stepVelocity:Array.from({length:32},(_,j)=>i===3?[72,42,58,47][j%4]:j%8===0?92:72)}))}
 })
 const strip=(level=100,pan=0,slots=[])=>({level,pan,slots,mute:false,solo:false,low:0,mid:0,high:0,compressor:false,reverb:0,delay:0,limiter:false})
 const insert=(kind,extra)=>({kind,amount:50,enabled:true,...extra})
 return {...blank,name:'BD STUDIO - Midnight Session',bpm,master:81,playbackMode:'song',patternId:patterns[1].id,patternName:patterns[1].name,
  channels:patterns[1].channels,notes:patterns[1].notes,bank:patterns.filter((_,k)=>k!==1),
  clips:patterns.map((p,k)=>({id:'m-'+k,pattern:p.id,bar:k*2,track:0})),audioClips:[],
  playlistTrackNames:['Midnight Session','Texture','Drum variations','Ad-libs','Vocal test','','',''],
  mix:{...blank.mix,master:{...strip(95),limiter:true},
   kick:strip(76),snare:strip(65,-3),clap:strip(68,6),hat:strip(57),
   'phase-keys':strip(88,0,[insert('bdProFilter',{bdProFilter:{mode:'highpass',cutoff:85,poles:2,mix:100}})]),
   'phase-pad':strip(70,0,[insert('reverb',{amount:19,preDelay:18,decay:1.75,damping:8500})]),
   'phase-bass':strip(83,0),'phase-lead':strip(65),
   'bus-default-30':{...strip(74,0,[insert('bdProFilter',{bdProFilter:{mode:'highpass',cutoff:116,poles:4,mix:100}})]),busName:'QA Vocal Bus'}},
 }
}
;(async()=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'bd-production-'))
 const microphone=path.join(folder,'simulated-microphone.wav')
 await micFixture(microphone)
 const b=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+microphone]})
 try{
  const p=await b.newPage({viewport:{width:1658,height:974},acceptDownloads:true});p.setDefaultTimeout(16000)
  await p.addInitScript(()=>{
   Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})
   const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
   window.testMicTracks=[]
   navigator.mediaDevices.getUserMedia=async opt=>{const stream=await capture(opt);window.testMicTracks.push(...stream.getAudioTracks());return stream}
  })
  const errors=[];p.on('pageerror',e=>errors.push(String(e)))
  const landing=process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/'
  await p.goto(landing);await p.locator('.bd-startup-intro').waitFor({state:'hidden'})
  const button=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
  const menu=async(name,item)=>{await button(name).click();await button(item,p.locator('#studio-menu')).click()}
  const save=async()=>{const [dl]=await Promise.all([p.waitForEvent('download'),menu('FILE','Save')]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'))}
  const load=async data=>p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'session.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  const mode=()=>p.locator('.mode-switch .active').textContent()
  const fresh=await save()
  assert.equal(await p.locator('.mixer-route-layout .strip').count(),31)
  const fixture=makeProject(fresh)
  // Older version fixtures lack playbackMode: opening an arrangement must now lead with SONG.
  const legacy={...fixture};delete legacy.playbackMode
  await load(legacy)
  await p.getByText(fixture.name,{exact:true}).first().waitFor()
  await p.waitForFunction(()=>document.querySelector('.mode-switch .active')?.textContent==='SONG')
  await menu('VIEW','Playlist')
  assert.equal(await p.locator('.playlist-pattern-clip').count(),4)
  const openExport=async()=>{await menu('FILE','BD Export Pro…');return p.getByRole('dialog',{name:'BD EXPORT PRO',exact:true})}
  const render=async(dialog, timeout=25000)=>{
   try{
    const [dl]=await Promise.all([p.waitForEvent('download',{timeout}),button('RENDER / DOWNLOAD',dialog).click()])
    return fs.readFile(await dl.path())
   }catch(error){throw new Error('Export status: '+await dialog.getByRole('status').textContent(),{cause:error})}
  }
  const clean=await save()
  assert.equal(clean.playbackMode,'song')
  await button('PAT').click() // the export must still default to the full arranged song
  let panel=await openExport()
  assert.equal(await panel.getByLabel('Render scope').inputValue(),'playlist')
  await panel.getByLabel('Sample rate').selectOption({value:'48000'})
  await panel.getByLabel('Effect tail (seconds)').fill('.75')
  let cleanWav=await render(panel)
  const cleanInfo=inspectWav(cleanWav,[[.15,3.55],[4,7],[8,10.8],[11.3,14.4]])
  assert.equal(cleanInfo.rate,48000);assert.equal(cleanInfo.bits,24);assert.equal(cleanInfo.clips,0)
  assert.ok(Math.abs(cleanInfo.seconds-(32*beat+.75))<.002,cleanInfo.seconds)
  assert.ok(cleanInfo.peak>.16&&cleanInfo.peak<.96&&cleanInfo.stereo>.003,JSON.stringify(cleanInfo))
  assert.ok(cleanInfo.windows.every(v=>v>.015),JSON.stringify(cleanInfo))
  assert.equal(await mode(),'PAT','Export must not change the transport mode.')
  await panel.getByLabel('Render scope').selectOption({value:'pattern'})
  const patternInfo=inspectWav(await render(panel),[[.15,3.5]])
  assert.ok(Math.abs(patternInfo.seconds-(8*beat+.75))<.002)
  await button('Close window',panel).click()
  if(process.env.BD_SESSION_OUT){
   await fs.mkdir(process.env.BD_SESSION_OUT,{recursive:true})
   await fs.writeFile(path.join(process.env.BD_SESSION_OUT,'BD STUDIO - Midnight Session.bdstudio'),JSON.stringify({...clean,mix:{...clean.mix,'bus-default-30':{...clean.mix['bus-default-30'],busName:'Vocal Bus'}}},null,2))
   await fs.writeFile(path.join(process.env.BD_SESSION_OUT,'BD STUDIO - Midnight Session.wav'),cleanWav)
  }
  // Recording starts on cue using the browser media stack, not a preseeded clip.
  const recorder=p.getByRole('region',{name:'Playlist vocal recorder'})
  await recorder.getByLabel('Vocal recording bus').selectOption({value:'1'})
  await recorder.getByLabel('Recording start bar').selectOption({value:'4'})
  await recorder.getByLabel('Recording start beat').selectOption({value:'1'})
  assert.deepEqual(await Promise.all(['Vocal recording bus','Recording start bar','Recording start beat'].map(n=>recorder.getByLabel(n).inputValue())),['1','4','1'])
  await button('Record vocals',recorder).click();await button('Stop take',recorder).waitFor()
  await p.waitForTimeout(1380)
  await button('Stop take',recorder).click()
  const clip=p.locator('.playlist-audio-clip')
  await clip.waitFor();await p.waitForFunction(()=>window.testMicTracks.length===1&&window.testMicTracks.every(t=>t.readyState==='ended'))
  const recorded=await save(),raw=recorded.audioClips[0]
  assert.equal(recorded.audioClips.length,1);assert.equal(raw.start,17);assert.equal(raw.vocalSource,1)
  assert.ok(raw.duration>.8)
  await clip.dblclick({position:{x:7,y:5}})
  const inspector=p.getByRole('dialog',{name:/Audio Clip · Doubles/})
  await inspector.getByLabel('Mixer destination').selectOption({value:'bus-default-30'})
  await button('Treat in Vocal Studio',inspector).click()
  const treatment=p.getByRole('region',{name:'Vocal treatment',exact:true})
  await treatment.getByRole('slider',{name:'Output ceiling',exact:true}).fill('-6')
  await button('Replace in Playlist',treatment).click()
  await button('Restore original',treatment).waitFor()
  await button('Playlist',treatment).click()
  const final=await save(),take=final.audioClips[0]
  assert.equal(take.id,raw.id);assert.equal(take.start,raw.start);assert.equal(take.track,raw.track);assert.equal(take.mixerDestination,'bus-default-30')
  assert.notDeepEqual(take.buffer,raw.buffer);assert.deepEqual(take.originalVocalBuffer,raw.buffer)
  await p.reload();await p.locator('.bd-startup-intro').waitFor({state:'hidden'})
  await load(final);await p.getByText(fixture.name,{exact:true}).first().waitFor()
  assert.equal(await mode(),'SONG')
  assert.equal((await save()).audioClips[0].mixerDestination,'bus-default-30')
  panel=await openExport()
  await panel.getByLabel('Sample rate').selectOption({value:'48000'});await panel.getByLabel('Effect tail (seconds)').fill('0')
  const fullInfo=inspectWav(await render(panel),[[.15,3.5],[7.95,8.86],[11.3,14.4]])
  assert.ok(fullInfo.peak>.16&&fullInfo.clips===0);assert.ok(fullInfo.windows.every(v=>v>.01))
  await panel.getByLabel('Render target').selectOption({value:'stems'})
  console.log('PASS production mix, real MediaRecorder with synthetic input, restoration, route, re-open. Rendering stems…')
  const stems=zipEntries(await render(panel,95000))
  const stemName=Object.keys(stems).find(n=>n.includes('QA Vocal Bus'))
  assert.ok(stemName,JSON.stringify(Object.keys(stems)))
  const vocalInfo=inspectWav(stems[stemName],[[0,7.6],[8.02,8.8],[10,14.4]])
  assert.ok(vocalInfo.windows[1]>.01&&vocalInfo.windows[0]<.0005&&vocalInfo.windows[2]<.0005,JSON.stringify(vocalInfo))
  assert.ok(Object.entries(stems).some(([n,v])=>n.includes('Midnight Floor')&&inspectWav(v,[[4,7]]).windows[0]>.009))
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({cleanInfo,patternInfo,fullInfo,stems:Object.keys(stems).length,vocalRMS:vocalInfo.windows[1],recordedDuration:raw.duration},null,2))
  console.log('PASS production session: 8 bars, drums+keys+pad+808, clean save, full independent export scope, alternate PAT export, cue recording, microphone release, restoration, route, reopen, stereo WAV and real isolated stems.')
 } finally {await b.close();await fs.rm(folder,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exit(1)})
