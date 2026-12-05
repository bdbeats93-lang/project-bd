const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {APP_URL}=require('../electron/app-protocol.cjs')
const {attachVstHost,parseProjectVst,validateVstPreset}=require('../electron/vst-render.cjs')
const {validMidi}=require('../electron/vst-live.cjs')

function fixture() {
 const b=Buffer.alloc(77)
 b.write('VST3',0);b.writeUInt32LE(1,4);b.write('ABCDEF0123456789ABCDEF0123456789',8);b.writeBigUInt64LE(49n,40)
 b[48]=42;b.write('List',49);b.writeUInt32LE(1,53);b.write('Comp',57);b.writeBigUInt64LE(48n,61);b.writeBigUInt64LE(1n,69)
 return b
}
test('preset bounds, exact bytes and MIDI block validation',()=>{
 const bytes=fixture(),binding={version:1,pluginFile:'Trusted.vst3',presetName:'Keys',presetBase64:bytes.toString('base64')}
 assert.ok(validateVstPreset(bytes));assert.deepEqual(parseProjectVst(binding).preset,bytes)
 for(const pluginFile of ['../../Trusted.vst3','/tmp/Trusted.vst3','C:\\\\Trusted.vst3','Trusted.component'])
  assert.equal(parseProjectVst({...binding,pluginFile}),null)
 const malformed=Buffer.from(bytes);malformed.writeBigUInt64LE(500n,40)
 assert.equal(parseProjectVst({...binding,presetBase64:malformed.toString('base64')}),null)
 assert.equal(parseProjectVst({...binding,presetBase64:'a'.repeat(2800000)}),null)
 assert.ok(validMidi([[144,64,100,600]]));assert.ok(!validMidi([[144,64,100,1024]]))
 assert.ok(!validMidi([[176,127,0,0]]))
})
test('restoring project state requires trusted local frame and fresh approval',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bd-vst-test-'))
 try{
  const bundle=path.join(await fs.realpath(temp),'Trusted.vst3');await fs.mkdir(bundle)
  const frame={url:APP_URL},webContents={mainFrame:frame},event={sender:webContents,senderFrame:frame}
  let approve=false,asked=0,scans=0,close
  const routes=new Map(),binding={version:1,pluginFile:'Trusted.vst3',presetName:'Keys',presetBase64:fixture().toString('base64')}
  attachVstHost({win:{webContents,on:(_,f)=>close=f},ipcMain:{handle:(k,v)=>routes.set(k,v),removeHandler:k=>routes.delete(k)},dialog:{showMessageBox:async()=>{asked++;return {response:approve?1:0}}},dev:false,discover:async()=>{scans++;return [{path:bundle}]}})
  const restore=routes.get('bd:vst:restore-project')
  assert.equal(asked,0);assert.equal(scans,0)
  assert.ok((await restore({...event,sender:{}},binding)).error);assert.equal(scans,0)
  assert.equal(await restore(event,binding),null);assert.equal(asked,1)
  approve=true
  const selected=await restore(event,binding)
  assert.ok(selected.id);assert.equal(asked,2)
  assert.deepEqual(await routes.get('bd:vst:project-state')(event,selected.id),binding)
  close();assert.equal(routes.size,0)
 }finally{await fs.rm(temp,{recursive:true,force:true})}
})

