const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { APP_URL } = require('./app-protocol.cjs')
const {stampMacProjectIcon}=require('./project-icon.cjs')

function attachProjectSave({win,ipcMain,dialog,dev}){
 const channel='bd:project:save'
 ipcMain.handle(channel,async (event,filename,content)=>{
  const frame=event.senderFrame, trusted=frame&&event.sender===win.webContents&&frame===win.webContents.mainFrame&&
    (dev ? /^http:\/\/127\.0\.0\.1:5173\/(?:[?#].*)?$/.test(frame.url) : frame.url===APP_URL)
  if(!trusted)throw Error('Project save is only available to BD STUDIO.')
  if(typeof filename!=='string'||filename.length>160||!filename.endsWith('.bdstudio')||/[\x00-\x1f<>:"/\\|?*]/.test(filename)||
    typeof content!=='string'||content.length>512*1024*1024||!content.startsWith('{'))throw Error('Invalid project file.')
  const {canceled,filePath}=await dialog.showSaveDialog(win,{
   title:'Save BD STUDIO project',defaultPath:filename,filters:[{name:'BD STUDIO project',extensions:['bdstudio']}],
  })
  if(canceled||!filePath)return false
  // Write beside the selected destination, then replace atomically. No paths come from the renderer.
  const temp=path.join(path.dirname(filePath),'.bd-studio-'+randomUUID()+'.tmp')
  try{await fs.writeFile(temp,content,{encoding:'utf8',mode:0o600,flag:'wx'});if(path.extname(filePath).toLowerCase()==='.bdstudio')await stampMacProjectIcon(temp);await fs.rename(temp,filePath)}
  finally{await fs.unlink(temp).catch(()=>{})}
  return true
 })
 win.once('closed',()=>ipcMain.removeHandler(channel))
}
module.exports={attachProjectSave}
