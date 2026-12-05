const { app, BrowserWindow, dialog, ipcMain, protocol, net, shell } = require('electron')
const path = require('node:path')
const officialInstrumentUrls = new Set(require('../src/external-instruments.json').map(plugin=>plugin.url))
const { attachVstHost } = require('./vst-render.cjs')
const { attachProjectSave } = require('./project-save.cjs')
const { createProjectOpenQueue } = require('./project-open.cjs')
const projectOpen=createProjectOpenQueue()

const {SCHEME, APP_URL, registerLocalApp} = require('./app-protocol.cjs')
const dev = process.argv.includes('--dev')
protocol.registerSchemesAsPrivileged([{scheme: SCHEME, privileges: {
  standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true
}}])

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1500, height: 940, minWidth: 1050, minHeight: 680,
    backgroundColor: '#101412',
    title: 'BD STUDIO',
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  })
  win.webContents.setWindowOpenHandler(({url}) => {
    if (officialInstrumentUrls.has(url)) void shell.openExternal(url).catch(() => {})
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', event => event.preventDefault())
  attachVstHost({ win, ipcMain, dialog, dev })
  attachProjectSave({ win, ipcMain, dialog, dev })
  projectOpen.attach(win,ipcMain,dev)
  if (dev) win.loadURL('http://127.0.0.1:5173')
  else win.loadURL(APP_URL)
}
const lock = app.requestSingleInstanceLock()
if (!lock) app.quit()
else {
  app.on('open-file',(event,file)=>{event.preventDefault();projectOpen.enqueue(file)})
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) { if (win.isMinimized()) win.restore(); win.focus() }
  })
  app.whenReady().then(() => {
    if (!dev) registerLocalApp(protocol, net, path.resolve(__dirname, '../dist'))
    createWindow()
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
