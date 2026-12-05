const fs=require('node:fs/promises')
const path=require('node:path')
const {APP_URL}=require('./app-protocol.cjs')

function createProjectOpenQueue(){
 const pending=[]
 let target
 const signal=()=>{if(target&&!target.isDestroyed()&&!target.webContents.isDestroyed())target.webContents.send('bd:project:open-ready')}
 return {
  enqueue(file){
   if(typeof file!=='string'||!path.isAbsolute(file)||!file.toLowerCase().endsWith('.bdstudio')||pending.length>=8)return
   pending.push(file);signal()
  },
  attach(win,ipcMain,dev){
   target=win
   ipcMain.handle('bd:project:take-open',async event=>{
    const frame=event.senderFrame
    if(!frame||event.sender!==win.webContents||frame!==win.webContents.mainFrame||
       !(dev?/^http:\/\/127\.0\.0\.1:5173\/(?:[?#].*)?$/.test(frame.url):frame.url===APP_URL))throw Error('Project launch is only available to BD STUDIO.')
    const file=pending.shift()
    if(!file)return null
    const handle=await fs.open(file,'r')
    try{
     const stat=await handle.stat()
     if(!stat.isFile()||stat.size>128*1024*1024)throw Error('Unsupported or too large project file.')
     const content=await handle.readFile('utf8')
     if(content.length>128*1024*1024||!content.trimStart().startsWith('{'))throw Error('Invalid project file.')
     return {name:path.basename(file),content}
    }finally{await handle.close()}
   })
   win.once('closed',()=>{
    if(target===win)target=undefined
    ipcMain.removeHandler('bd:project:take-open')
   })
  }
 }
}
module.exports={createProjectOpenQueue}
