const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {EventEmitter}=require('node:events')
const {chromium}=require(process.env.BD_PLAYWRIGHT_MODULE||'playwright')
const {createProjectOpenQueue}=require('../electron/project-open.cjs')
const {APP_URL}=require('../electron/app-protocol.cjs')
;(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bd-association-')),pfile=path.join(root,'Finder Launch.bdstudio')
 try{
  const fresh={format:'bd-studio-project',name:'Finder Launch',master:78,bpm:120,channels:[{id:'kick',name:'Kik',steps:Array(16).fill(false),volume:70}]}
  await fs.writeFile(pfile,JSON.stringify(fresh))
  const queue=createProjectOpenQueue(),win=new EventEmitter()
  let handler,wake=0
  win.isDestroyed=()=>false
  win.webContents={isDestroyed:()=>false,mainFrame:{url:APP_URL},send:c=>{assert.equal(c,'bd:project:open-ready');wake++}}
  const ipc={handle:(ch,fn)=>{assert.equal(ch,'bd:project:take-open');handler=fn},removeHandler:()=>{}}
  queue.enqueue('not-an-absolute-path.bdstudio')
  queue.enqueue(pfile+'.json')
  queue.enqueue(pfile)
  queue.attach(win,ipc,false)
  const event={sender:win.webContents,senderFrame:win.webContents.mainFrame}
  await assert.rejects(handler({...event,senderFrame:{url:APP_URL}}),/only available/)
  assert.equal((await handler(event)).content,JSON.stringify(fresh))
  assert.equal(await handler(event),null)
  queue.enqueue(pfile);assert.equal(wake,1)
  assert.equal((await handler(event)).name,'Finder Launch.bdstudio')
  win.emit('closed')
  const browser=await chromium.launch({executablePath:process.env.BD_CHROMIUM,args:['--no-sandbox']})
  try{
   const p=await browser.newPage({acceptDownloads:true});p.setDefaultTimeout(13000)
   await p.addInitScript(data=>{
    Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})
    let registrations=0
    Object.defineProperty(window,'launchQueue',{configurable:true,value:{setConsumer(fn){
     registrations++
     if(registrations===1)fn({files:[{name:'Finder Launch.bdstudio',getFile:async()=>new File([JSON.stringify(data)],'Finder Launch.bdstudio')}]})
    }}})
   },fresh)
   await p.goto(process.env.BD_BROWSER_BASE||'http://127.0.0.1:5173/')
   await p.getByText('Finder Launch',{exact:true}).first().waitFor()
   await p.locator('.bd-startup-intro').waitFor({state:'hidden'})
   const declared=await p.evaluate(async()=>{
    const url=document.querySelector('link[rel=manifest]').href
    const m=await (await fetch(url)).json()
    const files=[]
    for(const entry of m.icons){const res=await fetch(new URL(entry.src,url));const img=await createImageBitmap(await res.blob());files.push([img.width,img.height]);img.close()}
    return {accept:m.file_handlers[0].accept,mode:m.display,files,urls:m.file_handlers[0].icons.map(x=>x.src)}
   })
   assert.deepEqual(declared.accept,{'application/vnd.bdstudio.project+json':['.bdstudio']})
   assert.equal(declared.mode,'standalone');assert.deepEqual(declared.files,[[192,192],[512,512]])
   assert.ok(declared.urls.every(f=>f.includes('inferno')))
   const s=await p.context().newCDPSession(p)
   const {manifestErrors}=await s.send('Page.getAppManifest').catch(()=>({manifestErrors:[]}))
   if(manifestErrors)assert.deepEqual(manifestErrors,[])
   const button=(name,scope=p)=>scope.getByRole('button',{name,exact:true})
   await button('FILE').click()
   const [file]=await Promise.all([p.waitForEvent('download'),button('Save',p.locator('#studio-menu')).click()])
   assert.equal(file.suggestedFilename(),'Finder Launch.bdstudio')
   const saved=JSON.parse(await fs.readFile(await file.path(),'utf8'))
   assert.equal(saved.format,'bd-studio-project')
   await p.locator('input[accept*=".bdstudio"]').setInputFiles({name:'Legacy.bdstudio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...saved,name:'Legacy accepted'}))})
   await p.getByText('Legacy accepted',{exact:true}).first().waitFor()
   console.log('PASS dedicated extension, real manifest and artwork, simulated OS Launch Queue, trusted desktop queue, Save download and legacy JSON import.')
  }finally{await browser.close()}
 } finally {await fs.rm(root,{force:true,recursive:true})}
})().catch(err=>{console.error(err);process.exit(1)})
