const assert = require('node:assert/strict')
const test = require('node:test')
const os = require('node:os')
const path = require('node:path')
const { APP_URL, resolveAsset } = require('../electron/app-protocol.cjs')
const fs = require('node:fs/promises')
const { validateRenderInput, trustedFrame, renderAudio, renderInstrument, validateInstrumentInput } = require('../electron/vst-render.cjs')

test('bounds and validates untrusted renderer payloads', () => {
  const valid = { audio: new Uint8Array(8), channels: 2, sampleRate: 44100 }
  assert.equal(validateRenderInput(valid).audio, valid.audio)
  for (const bad of [null, { channels: 3 }, { sampleRate: Infinity }, { sampleRate: 44099.1 },
      { audio: new Uint8Array(0) }, { audio: new Uint8Array(7) }, { audio: [0, 0] },
      { audio: new Uint8Array(8000 * 8 * 181), sampleRate: 8000 }]) {
    assert.throws(() => validateRenderInput(bad === null ? bad : {...valid, ...bad}))
  }
})

test('permits only the local top-level app document', () => {
  const mainFrame = { url: APP_URL }
  const wc = { mainFrame }
  assert.equal(trustedFrame(mainFrame, wc, false), true)
  assert.equal(trustedFrame({ ...mainFrame }, wc, false), false)
  mainFrame.url = 'https://project-bd-6nxc-beta.vercel.app'
  assert.equal(trustedFrame(mainFrame, wc, false), false)
  mainFrame.url = 'http://127.0.0.1:5173'
  assert.equal(trustedFrame(mainFrame, wc, true), true)
  assert.equal(trustedFrame(mainFrame, wc, false), false)
})

test('local app protocol serves only files inside dist', async () => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'bd-protocol-'))
  try {
    const dist = await fs.realpath(await fs.mkdir(path.join(workspace, 'dist'), {recursive:true}))
    const index = path.join(dist, 'index.html')
    const privateFile = path.join(workspace, 'private.txt')
    await fs.writeFile(index, 'studio')
    await fs.writeFile(privateFile, 'private')
    await fs.symlink(privateFile, path.join(dist, 'symlink.txt'))
    assert.equal(await resolveAsset(dist, APP_URL), index)
    assert.equal(await resolveAsset(dist, 'bd-studio://external/index.html'), null)
    assert.equal(await resolveAsset(dist, 'bd-studio://app/symlink.txt'), null)
    assert.equal(await resolveAsset(dist, 'bd-studio://app/..%2fprivate.txt'), null)
  } finally { await fs.rm(workspace, {recursive:true,force:true}) }
})

test('installed scan lists native packages only and selection still requires OS confirmation', async () => {
  const { discoverVst3 } = require('../electron/vst-library.cjs')
  const { attachVstHost } = require('../electron/vst-render.cjs')
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'bd-plugs-')))
  try {
    const installed = path.join(dir,'vendor','Installed Synth.vst3')
    await fs.mkdir(path.join(installed,'Contents','MacOS'),{recursive:true})
    await fs.mkdir(path.join(dir,'Fake.vst3'))
    await fs.symlink(installed,path.join(dir,'Alias.vst3'),'dir')
    const folders = [{root:dir,scope:'User'}]
    const results = await discoverVst3(folders)
    assert.deepEqual(results,[{path:installed,name:'Installed Synth',scope:'User'}])
    let confirmed = 0, allow = false
    const handlers = new Map(), frame = {url:APP_URL}, wc = {mainFrame:frame}, events = {}
    attachVstHost({win:{webContents:wc,on:(name,fn)=>events[name]=fn},dev:false,discover:()=>discoverVst3(folders),
      ipcMain:{handle:(name,fn)=>handlers.set(name,fn),removeHandler:name=>handlers.delete(name)},
      dialog:{showMessageBox:async(_win,opts)=>{confirmed++;assert.match(opts.message,/Installed Synth/);return {response:allow?1:0}}}
    })
    const event = {sender:wc,senderFrame:frame}
    const scan = handlers.get('bd:vst:scan-installed'), choose = handlers.get('bd:vst:choose')
    assert.deepEqual(await scan({...event,senderFrame:{url:'https://example.com'}}),[])
    const [found] = await scan(event)
    assert.deepEqual(Object.keys(found).sort(),['id','name','scope'])
    assert.equal(found.name,'Installed Synth')
    assert.ok((await choose(event,'instrument',installed)).error)
    assert.equal(confirmed,0)
    assert.equal(await choose(event,'instrument',found.id),null)
    allow = true
    assert.equal((await choose(event,'instrument',found.id)).name,'Installed Synth')
    assert.equal(confirmed,2)
    await scan(event)
    assert.ok((await choose(event,'instrument',found.id)).error)
    events.closed()
    assert.equal(handlers.size,0)
  } finally { await fs.rm(dir,{recursive:true,force:true}) }
})

async function withVstFixture(fn) {
  const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'bd-vst-test-')))
  try {
    const bundle = path.join(dir,'Fixture.vst3')
    const module = path.join(bundle,'Contents','x86_64-win','Fixture.vst3')
    await fs.mkdir(path.dirname(module),{recursive:true})
    await fs.writeFile(module, 'test only, not a native module')
    return await fn(bundle,module)
  } finally { await fs.rm(dir,{recursive:true,force:true}) }
}

test('resolves an approved Windows bundle to its x64 module', () => withVstFixture(async (bundle,module) => {
  const {vstModuleForHost}=require('../electron/vst-module.cjs')
  assert.equal(await vstModuleForHost(bundle,'win32','x64'),module)
  assert.equal(await vstModuleForHost(bundle,'darwin','x64'),bundle)
  assert.equal(await vstModuleForHost(bundle,'win32','arm64'),bundle)
  assert.equal(await vstModuleForHost(module,'win32','x64'),module)
}))

test('verifies output byte count and removes temporary audio on failure', () => withVstFixture(async (bundle) => {
  let inputPath
  await assert.rejects(renderAudio(bundle, { audio: new Uint8Array(8), channels: 2, sampleRate: 44100 }, async (args) => {
    [, inputPath] = args
    await fs.writeFile(args[2], new Uint8Array(4))
  }), /invalid audio/)
  await assert.rejects(fs.access(inputPath), { code: 'ENOENT' })
}))

test('real VST3 effects alter the signal and return the input length', { skip: !process.env.BD_TEST_VST3 }, async () => {
  const RATE = 44100
  const frames = RATE * 2
  const samples = new Float32Array(frames * 2)
  for (let i = 0; i < frames; i++) {
    samples[i] = Math.sin(i * 2 * Math.PI * 220 / RATE) * 0.7
    samples[frames + i] = Math.sin(i * 2 * Math.PI * 330 / RATE) * 0.4
  }
  const got = await renderAudio(process.env.BD_TEST_VST3, { audio: new Uint8Array(samples.buffer), channels: 2, sampleRate: RATE })
  const rendered = new Float32Array(got.buffer, got.byteOffset, got.byteLength / 4)
  assert.equal(rendered.length, samples.length)
  assert.ok(rendered.every(Number.isFinite))
  const rms = Math.sqrt(rendered.reduce((sum, v) => sum + v * v, 0) / rendered.length)
  const diff = Math.sqrt(rendered.reduce((sum, v, i) => sum + (v - samples[i]) ** 2, 0) / rendered.length)
  assert.ok(rms > 0.001 && diff > 0.001, `rms=${rms}; difference=${diff}`)
  console.log(`VST3 measured RMS=${rms.toFixed(5)}, RMS difference=${diff.toFixed(5)}, ${frames} stereo frames`)
})

const instrumentPhrase = {bpm:140,tail:1.5,notes:[
  {pitch:48,step:0,length:4,velocity:85},
  {pitch:55,step:0,length:4,velocity:75},
  {pitch:53,step:4.5,length:6,velocity:92},
]}
test('instrument request bounds and returned stereo PCM length', () => withVstFixture(async (bundle,module) => {
  for (const bad of [{notes:[]},{bpm:39},{tail:Infinity},{notes:[{pitch:128,step:0,length:4,velocity:80}]},
       {notes:[{pitch:54,step:63,length:2,velocity:80}]},{notes:[{pitch:54,step:0,length:0,velocity:80}]}]) {
    assert.throws(() => validateInstrumentInput({...instrumentPhrase,...bad}))
  }
  let fixturePath
  const result = await renderInstrument(bundle,instrumentPhrase,async ([mode,plugin,input,output,frames,rate]) => {
    fixturePath=input
    assert.equal(mode,'--instrument')
    assert.equal(plugin,process.platform==='win32'&&process.arch==='x64'?module:bundle)
    assert.equal(rate,'48000')
    assert.deepEqual(JSON.parse(await fs.readFile(input,'utf8')),instrumentPhrase)
    await fs.writeFile(output,Buffer.alloc(+frames*8))
  })
  assert.equal(result.audio.byteLength,Math.ceil((10.5*15/140+1.5)*48000)*8)
  await assert.rejects(fs.access(fixturePath), {code:'ENOENT'})
}))
test('real VST3 instrument renders a stereo note phrase', {skip:!process.env.BD_TEST_INSTRUMENT}, async () => {
  const {audio,sampleRate}=await renderInstrument(process.env.BD_TEST_INSTRUMENT,instrumentPhrase)
  const pcm=new Float32Array(audio.buffer,audio.byteOffset,audio.byteLength/4)
  assert.equal(sampleRate,48000)
  assert.ok(pcm.every(Number.isFinite))
  const rms=Math.sqrt(pcm.reduce((sum,n)=>sum+n*n,0)/pcm.length)
  assert.ok(rms>.001 && rms<1,`RMS ${rms}`)
  console.log(`VST3 instrument ${(pcm.length/2/sampleRate).toFixed(3)}s stereo RMS=${rms.toFixed(5)}`)
})
