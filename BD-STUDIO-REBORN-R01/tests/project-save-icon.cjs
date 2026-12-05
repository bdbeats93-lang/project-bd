const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const {attachProjectSave}=require('../electron/project-save.cjs')
const {resourceForkForIcon}=require('../electron/project-icon.cjs')

;(async()=>{
 const icon=await fs.readFile(path.join(__dirname,'../electron/inferno-project.icns'))
 const resource=resourceForkForIcon(icon)
 assert.deepEqual(resource.subarray(260,260+icon.length),icon)
 assert.equal(resource.readInt16BE(resource.readUInt32BE(4)+38),-16455)
 assert.throws(()=>resourceForkForIcon(Buffer.from('not an icon')),/Invalid/)
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bd-save-icon-'))
 try{
  const frame={url:'bd-studio://app/index.html'}
  const win={webContents:{mainFrame:frame},once:()=>{}}
  const event={sender:win.webContents,senderFrame:frame}
  let handle, out=path.join(dir,'Iconizado.bdstudio')
  attachProjectSave({win,ipcMain:{handle:(_,fn)=>handle=fn},dialog:{showSaveDialog:async()=>({filePath:out})}})
  const json=JSON.stringify({format:'bd-studio-project',name:'INFERNO ao guardar',bpm:127})
  assert.equal(await handle(event,'Iconizado.bdstudio',json),true)
  assert.equal(await fs.readFile(out,'utf8'),json)
  if(process.platform==='darwin'){
   const attrs=(f)=>execFileSync('/usr/bin/xattr',[f],{encoding:'utf8'})
   const info=execFileSync('/usr/bin/xattr',['-px','com.apple.FinderInfo',out],{encoding:'utf8'}).replace(/\s/g,'')
   assert.equal(info.slice(16,20),'0400')
   assert.deepEqual(await fs.readFile(out+'/..namedfork/rsrc'),resource)
   out=path.join(dir,'Controlo.json')
   assert.equal(await handle(event,'Controlo.bdstudio',json),true)
   assert.equal(await fs.readFile(out,'utf8'),json)
   assert.doesNotMatch(attrs(out),/com\.apple\.(FinderInfo|ResourceFork)/)
  }
  await assert.rejects(handle({...event,senderFrame:{url:'https://example.com/'}},'Proibido.bdstudio',json),/only available/)
  console.log('Project save icon checks passed.')
 }finally{await fs.rm(dir,{force:true,recursive:true})}
})().catch(err=>{console.error(err);process.exitCode=1})
