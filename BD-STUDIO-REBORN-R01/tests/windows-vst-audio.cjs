const test=require('node:test')
const assert=require('node:assert/strict')
const {stat}=require('node:fs/promises')
const {startNativeLive}=require('../electron/vst-live.cjs')
const {renderInstrument}=require('../electron/vst-render.cjs')
const {managedRoot}=require('../electron/win-vst-runtime.cjs')
const path=require('node:path')

function signal(bytes){
 const f=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
 let l=0,r=0,peak=0
 for(let n=0;n<f.length;n++){
  assert.ok(Number.isFinite(f[n]))
  const p=Math.abs(f[n]);peak=Math.max(peak,p)
  if(n<f.length/2)l=Math.max(l,p);else r=Math.max(r,p)
 }
 return {peak,l,r}
}
test('Windows native OB-Xf produces stereo live MIDI and starts again after Stop', {timeout:90000}, async()=>{
 assert.equal(process.platform,'win32')
 assert.equal(process.arch,'x64')
 const plugin=process.env.BD_QA_OBXF
 const root=managedRoot()
 assert.ok(root)
 const python=path.join(root,'python.exe')
 assert.ok(plugin&&python)
 assert.ok(python.includes('VST3 Runtime'), 'Expected the private runtime, not system Python')
 assert.ok((await stat(python)).isFile())
 assert.ok((await stat(plugin)).isDirectory()||(await stat(plugin)).isFile())
 const live=await startNativeLive({path:plugin},python,process.env,line=>console.log('Native worker:',line))
 try{
  const first=await live.process([[144,60,95,320]],true)
  assert.equal(first.byteLength,8192)
  const tone=signal(await live.process([],false));assert.ok(tone.l>.01&&tone.r>.01)
  for(let n=0;n<6;n++)await live.process([],false)
  const noteOff=signal(await live.process([[128,60,0,50]],false))
  const stop=signal(await live.process([],true));assert.ok(stop.peak<1e-5)
  await live.process([[144,67,85,160]],false)
  const again=signal(await live.process([],false));assert.ok(again.l>.01&&again.r>.01)
  console.log(JSON.stringify({mode:'Windows VST3 live',sampleRate:48000,channelCount:2,tone,noteOff,stop,again}))
 }finally{live.close()}
 const bounced=await renderInstrument(plugin,{bpm:126,tail:.5,notes:[{pitch:60,step:0,length:4,velocity:85},{pitch:67,step:4,length:4,velocity:85}]})
 assert.equal(bounced.sampleRate,48000)
 const measured=signal(bounced.audio)
 assert.ok(measured.l>.01&&measured.r>.01)
 console.log(JSON.stringify({mode:'Offline stereo render',sampleRate:48000,frames:bounced.audio.byteLength/8,measured}))
})
