const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {APP_URL}=require('../electron/app-protocol.cjs')
const {attachProjectSave}=require('../electron/project-save.cjs')
;(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bd-project-save-')),dest=path.join(root,'saved.bdstudio.json')
 try{
  let handler,onClosed,removed=false,chosen=false
  const frame={url:APP_URL},webContents={mainFrame:frame},win={webContents,once:(event,fn)=>{assert.equal(event,'closed');onClosed=fn}}
  const ipcMain={handle:(ch,fn)=>{assert.equal(ch,'bd:project:save');handler=fn},removeHandler:()=>{removed=true}}
  const dialog={showSaveDialog:async(w,options)=>{assert.equal(w,win);assert.equal(options.defaultPath,'Demo.bdstudio.json');return chosen?{canceled:false,filePath:dest}:{canceled:true}}}
  attachProjectSave({win,ipcMain,dialog,dev:false})
  const event={sender:webContents,senderFrame:frame},data='{"format":"bd-studio-project"}'
  await assert.rejects(handler({...event,senderFrame:{url:APP_URL}},'Demo.bdstudio.json',data),/only available/)
  await assert.rejects(handler(event,'../Demo.bdstudio.json',data),/Invalid/)
  assert.equal(await handler(event,'Demo.bdstudio.json',data),false)
  assert.deepEqual(await fs.readdir(root),[])
  chosen=true
  await fs.writeFile(dest,'old')
  assert.equal(await handler(event,'Demo.bdstudio.json',data),true)
  assert.equal(await fs.readFile(dest,'utf8'),data)
  assert.deepEqual(await fs.readdir(root),['saved.bdstudio.json'])
  onClosed();assert.equal(removed,true)
  console.log('PASS native project save: trusted renderer only, uses the chooser destination, cancel keeps disk unchanged, atomic replacement.')
 } finally {await fs.rm(root,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exit(1)})
