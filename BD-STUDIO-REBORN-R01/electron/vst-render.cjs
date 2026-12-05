const { spawn } = require('node:child_process')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { APP_URL } = require('./app-protocol.cjs')
const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = require('node:fs').constants
const { randomUUID } = require('node:crypto')
const { vstModuleForHost } = require('./vst-module.cjs')
const { startNativeLive,validMidi } = require('./vst-live.cjs')
const { discoverVst3 } = require('./vst-library.cjs')

const hostEnvKeys = ['PATH', 'Path', 'HOME', 'USERPROFILE', 'SystemRoot', 'WINDIR', 'APPDATA', 'LOCALAPPDATA', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'DISPLAY', 'WAYLAND_DISPLAY', 'XDG_RUNTIME_DIR', 'XAUTHORITY']
const hostEnv = Object.fromEntries(hostEnvKeys.filter(key=>process.env[key]).map(key=>[key, process.env[key]]))

const MAX_PRESET_BYTES = 16 * 1024 * 1024
function validateVstPreset(bytes){
  if(bytes.length<56||bytes.length>MAX_PRESET_BYTES||bytes.toString('ascii',0,4)!=='VST3')return false
  if(!/^[a-fA-F0-9]{32}$/.test(bytes.toString('ascii',8,40)))return false
  const offset=Number(bytes.readBigUInt64LE(40))
  if(!Number.isSafeInteger(offset)||offset<48||offset+8>bytes.length||bytes.toString('ascii',offset,offset+4)!=='List')return false
  const count=bytes.readUInt32LE(offset+4)
  if(count<1||count>256||offset+8+20*count>bytes.length)return false
  let hasComponent=false
  for(let i=0;i<count;i++){
    const at=offset+8+i*20, first=Number(bytes.readBigUInt64LE(at+4)), n=Number(bytes.readBigUInt64LE(at+12))
    if(!Number.isSafeInteger(first)||!Number.isSafeInteger(n)||first<48||n<0||first+n>offset)return false
    if(bytes.toString('ascii',at,at+4)==='Comp'&&n>0)hasComponent=true
  }
  return hasComponent
}
const MAX_PROJECT_PRESET_BYTES=2*1024*1024
function parseProjectVst(value){
  if(!value||value.version!==1||typeof value.pluginFile!=='string'||value.pluginFile.length>180||
     !/\.vst3$/i.test(value.pluginFile)||/[\/\\:\x00-\x1f\x7f]/.test(value.pluginFile)||
     typeof value.presetName!=='string'||value.presetName.length>160||/[\x00-\x1f\x7f]/.test(value.presetName)||
     typeof value.presetBase64!=='string'||value.presetBase64.length>Math.ceil(MAX_PROJECT_PRESET_BYTES/3)*4||
     !/^[A-Za-z0-9+/]*={0,2}$/.test(value.presetBase64)||value.presetBase64.length%4!==0)return null
  const preset=value.presetBase64?Buffer.from(value.presetBase64,'base64'):null
  if(preset&&(preset.length>MAX_PROJECT_PRESET_BYTES||preset.toString('base64')!==value.presetBase64||!validateVstPreset(preset)))return null
  return {pluginFile:value.pluginFile,presetName:value.presetName,preset}
}
const MAX_BYTES = 64 * 1024 * 1024
const MAX_SECONDS = 180

function validateRenderInput(request) {
  const { audio, channels, sampleRate } = request ?? {}
  if (!(audio instanceof Uint8Array) || (channels !== 1 && channels !== 2)
      || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000
      || !audio.byteLength || audio.byteLength > MAX_BYTES || audio.byteLength % (4 * channels) !== 0
      || audio.byteLength / (4 * channels * sampleRate) > MAX_SECONDS) {
    throw new Error('Choose a mono or stereo audio clip under 180 seconds and 64 MiB.')
  }
  return { audio, channels, sampleRate }
}

function validateInstrumentInput(request) {
  const { notes, bpm, tail } = request ?? {}
  if (!Array.isArray(notes) || !notes.length || notes.length > 1024
      || !Number.isFinite(bpm) || bpm < 40 || bpm > 300
      || !Number.isFinite(tail) || tail < 0 || tail > 4
      || notes.some(n => !n || !Number.isInteger(n.pitch) || n.pitch < 0 || n.pitch > 127
          || !Number.isFinite(n.step) || n.step < 0 || n.step >= 64
          || !Number.isFinite(n.length) || n.length <= 0 || n.step + n.length > 64.000001
          || !Number.isFinite(n.velocity) || n.velocity <= 0 || n.velocity > 100)) {
    throw new Error('Choose a Piano Roll with playable notes within 16 beats.')
  }
  return { bpm, tail, notes: notes.map(({step,length,pitch,velocity}) => ({step,length,pitch,velocity})) }
}

function trustedFrame(frame, webContents, dev) {
  if (!frame || frame !== webContents.mainFrame) return false
  try {
    const url = new URL(frame.url)
    return dev ? url.origin === 'http://127.0.0.1:5173'
      : url.href === APP_URL
  } catch { return false }
}

function selectVstPython() {
  if (process.env.BD_STUDIO_PYTHON) return process.env.BD_STUDIO_PYTHON
  if (process.platform === 'darwin') {
    const managed = path.join(os.homedir(), 'Library', 'Application Support', 'BD STUDIO', 'VST3 Runtime', 'bin', 'python3.12')
    try { require('node:fs').accessSync(managed, require('node:fs').constants.X_OK); return managed } catch {}
  }
  if (process.platform === 'win32') {
    const root = require('./win-vst-runtime.cjs').managedRoot()
    const managed = root && path.join(root,'python.exe')
    try { if (managed && require('node:fs').statSync(managed).isFile()) return managed } catch {}
    return 'python.exe'
  }
  return 'python3'
}
function runHost(args, executable = selectVstPython()) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, ['-I','-B', path.join(__dirname, 'vst-render.py'), ...args], {
      shell: false, windowsHide: true, cwd: os.tmpdir(),
      env: hostEnv,
      stdio: ['ignore', 'ignore', 'pipe']
    })
    let err = '', timedOut = false
    const timeout = setTimeout(() => { timedOut = true; child.kill('SIGKILL') }, 90_000)
    child.stderr.on('data', chunk => { if (err.length < 4096) err += chunk.toString().slice(0, 4096 - err.length) })
    child.on('error', () => { clearTimeout(timeout); reject(new Error('Python 3 could not start. See the BD Studio desktop VST3 setup guide.')) })
    child.on('close', (code) => {
      clearTimeout(timeout)
      if (timedOut) reject(new Error('The VST3 render timed out after 90 seconds.'))
      else if (code === 2 || err.includes('BD_VST_DEPENDENCY')) reject(new Error('Install Pedalboard for the Python 3 interpreter used by BD Studio. See the desktop VST3 setup guide.'))
      else if (code === 0) resolve()
      else if (code === 3) reject(new Error('Select a VST3 instrument, not an audio effect.'))
      else if (code === 4) reject(new Error('The instrument returned silence. It may need a default patch, authorization, or a supported native host.'))
      else reject(new Error(args[0] === '--instrument' ? 'This VST3 instrument could not render. Check installation, activation and platform support.' : 'This VST3 could not render. Check that it is an audio effect compatible with your system and supports the clip’s channel layout.'))
    })
  })
}

async function readPcm(output, bytes) {
  const handle = await fs.open(output, O_RDONLY | (O_NOFOLLOW || 0) | (O_NONBLOCK || 0))
  try {
    const result = await handle.stat()
    if (!result.isFile() || result.size !== bytes) throw new Error('The VST3 returned invalid audio.')
    const rendered = Buffer.alloc(bytes)
    let total = 0
    while (total < bytes) {
      const { bytesRead } = await handle.read(rendered, total, bytes - total, total)
      if (!bytesRead) throw new Error('The VST3 returned incomplete audio.')
      total += bytesRead
    }
    return new Uint8Array(rendered.buffer, rendered.byteOffset, rendered.byteLength)
  } finally { await handle.close() }
}

async function renderInstrument(pluginPath, request, host = runHost, preset) {
  const clip = validateInstrumentInput(request)
  const sampleRate = 48000
  const frames = Math.max(1, Math.ceil((Math.max(...clip.notes.map(n => n.step + n.length)) * 15 / clip.bpm + clip.tail) * sampleRate))
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bd-vst-'))
  try {
    const input = path.join(dir,'notes.json'), output = path.join(dir,'output.pcm')
    await fs.writeFile(input, JSON.stringify(clip), { flag:'wx', mode:0o600 })
    const args = ['--instrument', await vstModuleForHost(pluginPath), input, output, String(frames), String(sampleRate)]
    if (preset) {
      const stateFile = path.join(dir,'state.vstpreset'); await fs.writeFile(stateFile,preset,{flag:'wx',mode:0o600}); args.push(stateFile)
    }
    await host(args)
    return { audio: await readPcm(output, frames * 8), sampleRate }
  } finally { await fs.rm(dir, {recursive:true,force:true}) }
}

async function renderAudio(pluginPath, request, host = runHost) {
  const { audio, channels, sampleRate } = validateRenderInput(request)
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bd-vst-'))
  try {
    const input = path.join(dir, 'input.pcm'), output = path.join(dir, 'output.pcm')
    await fs.writeFile(input, audio, { flag: 'wx', mode: 0o600 })
    await host([await vstModuleForHost(pluginPath), input, output, String(channels), String(sampleRate)])
    return await readPcm(output, audio.byteLength)
  } finally { await fs.rm(dir, { recursive: true, force: true }) }
}

async function runEditor(session) {
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bd-vst-editor-'))
  try {
    const input=path.join(temp,'input.vstpreset'), output=path.join(temp,'output.vstpreset')
    if (session.preset) await fs.writeFile(input,session.preset,{flag:'wx',mode:0o600})
    if (session.cancelled) throw new Error('Editor cancelled.')
    const module=await vstModuleForHost(session.path)
    await new Promise((resolve,reject)=>{
      const child=spawn(selectVstPython(),['-I','-B', path.join(__dirname,'vst-render.py'),'--editor',module,input,output], {
        cwd:temp,env:hostEnv,shell:false,windowsHide:true,stdio:['ignore','pipe','ignore']
      })
      session.child=child
      let buffer=''
      child.stdout.on('data',part=>{
        buffer=(buffer+part.toString('utf8')).slice(-2048)
        if(/(?:^|\n)BD_NATIVE_EDITOR_VISIBLE\r?\n/.test(buffer)) session.editorVisible=true
      })
      child.once('error',()=>reject(new Error('Could not launch the native VST3 editor.')))
      child.once('close',code=>code===0 ? resolve() : reject(new Error('The native VST3 editor closed unexpectedly or is not supported.')))
    })
    const handle=await fs.open(output,O_RDONLY|(O_NOFOLLOW||0)|(O_NONBLOCK||0))
    try {
      const stat=await handle.stat()
      if(!stat.isFile()||stat.size<48||stat.size>MAX_PRESET_BYTES) throw new Error('The VST3 editor returned an invalid preset.')
      const result=await handle.readFile()
      if(result.length!==stat.size||result.toString('ascii',0,4)!=='VST3') throw new Error('Invalid VST3 preset.')
      return result
    } finally { await handle.close() }
  } finally { session.child=null; await fs.rm(temp,{recursive:true,force:true}) }
}

function attachVstHost({ win, ipcMain, dialog, dev, discover = discoverVst3 }) {
  const pluginSession = new Map(), candidates = new Map()
  let liveSession=null,liveStarting=false
  function stopLive(){if(liveSession){liveSession.host.close();liveSession=null}}
  let scanning = false
  let busy = false
  let choosing = false
  const allowed = event => event.sender === win.webContents && trustedFrame(event.senderFrame, win.webContents, dev)
  const handlers = {
    'bd:vst:scan-installed': async event => {
      if (!allowed(event) || scanning || choosing || busy) return []
      scanning = true
      try {
        const found = await discover()
        candidates.clear()
        return found.map(({path:canonical,name,scope})=>{
          const id = randomUUID()
          candidates.set(id,canonical)
          return {id,name,scope}
        })
      } finally { scanning = false }
    },
    'bd:vst:choose': async (event, kind, candidateId) => {
      const type = kind === 'instrument' ? 'instrument' : 'effect'
      if (!allowed(event) || busy || choosing || scanning) return null
      choosing = true
      try {
        let selected
        if (candidateId !== undefined) {
          selected = typeof candidateId === 'string' && candidates.get(candidateId)
          if (!selected || type !== 'instrument') return {error:'Scan again and choose an installed VST3.'}
        } else {
          const result = await dialog.showOpenDialog(win, {
            title: 'Choose a trusted VST3 ' + type,
            defaultPath: process.platform === 'darwin' ? '/Library/Audio/Plug-Ins/VST3' : undefined,
            properties: process.platform === 'darwin' ? ['openFile', 'openDirectory'] : process.platform === 'linux' ? ['openDirectory'] : ['openFile'],
            filters: [{name:'VST3 ' + type,extensions:['vst3']}]
          })
          if (result.canceled || !result.filePaths[0]) return null
          selected = result.filePaths[0]
        }
        if (path.extname(selected).toLowerCase() !== '.vst3') return {error:'Select the .vst3 plug-in itself, not the containing folder.'}
        const canonical = await fs.realpath(selected)
        const info = await fs.stat(canonical)
        if ((candidateId !== undefined && canonical !== selected) || path.extname(canonical).toLowerCase() !== '.vst3' ||
            !(info.isFile() || info.isDirectory())) return {error:'This is not a supported .vst3 plug-in path.'}
        // Directory bundles and binaries are approved through a native-only confirmation.
        const consent = await dialog.showMessageBox(win, {
          type: 'warning', buttons: ['Cancel', 'Trust plug-in for this session'],
          defaultId: 0, cancelId: 0, message: `Load ${path.basename(canonical)}?`,
          detail: 'VST3 plug-ins run native code with your account’s permissions. Only approve plug-ins you installed from a source you trust.'
        })
        if (consent.response !== 1) return null
        const id = randomUUID()
        const existing=[...pluginSession].find(([,entry])=>entry.path===canonical && entry.type===type)
        if(existing) return {id:existing[0],name:path.basename(canonical).slice(0,-5)}
        if(pluginSession.size>=32) return {error:'Too many plug-ins opened this session. Restart BD Studio to clear the list.'}
        pluginSession.set(id, { path:canonical, type })
        return { id, name: path.basename(canonical).slice(0, -5) }
      } catch { return { error: 'Could not open the selected .vst3 plug-in path.' } }
      finally { choosing = false }
    },
    'bd:vst:start-live': async(event,id)=>{
      if(!allowed(event)||liveStarting) return {error:'Live VST3 unavailable.'}
      const entry=typeof id==='string'&&pluginSession.get(id)
      if(!entry||entry.type!=='instrument'||entry.editorOpen||busy||choosing)
        return {error:'Select a trusted instrument and close its editor before live preview.'}
      liveStarting=true
      stopLive()
      try {
        if(await fs.realpath(entry.path)!==entry.path)return {error:'Select the plug-in again.'}
        const host=await startNativeLive(entry,selectVstPython(),hostEnv)
        if(entry.cancelled){host.close();return {error:'Live VST3 cancelled.'}}
        liveSession={id,host};return {ok:true}
      } catch(e){return {error:'Could not start live VST3 preview.'}}
      finally{liveStarting=false}
    },
    'bd:vst:live-block': async(event,id,events,reset)=>{
      if(!allowed(event)||!liveSession||id!==liveSession.id||!validMidi(events)||typeof reset!=='boolean')return {error:'Invalid live MIDI request.'}
      try{return {audio:await liveSession.host.process(events,reset)}}
      catch{return {error:'Live plug-in stopped producing audio.'}}
    },
    'bd:vst:stop-live':(event,id)=>{
      if(allowed(event)&&liveSession?.id===id)stopLive()
    },
    'bd:vst:project-state': async(event,id)=>{
      if(!allowed(event))return {error:'Desktop VST3 unavailable.'}
      const entry=typeof id==='string'&&pluginSession.get(id)
      if(!entry||entry.type!=='instrument')return {error:'The saved instrument session is no longer available.'}
      if(entry.editorOpen)return {error:'Close the VST3 editor before saving its settings.'}
      if(entry.preset&&entry.preset.length>MAX_PROJECT_PRESET_BYTES)return {error:'The VST3 preset is too large to embed in this project.'}
      return {version:1,pluginFile:path.basename(entry.path),presetName:entry.presetName||'',presetBase64:entry.preset?.toString('base64')||''}
    },
    'bd:vst:restore-project': async(event,projectBinding)=>{
      if(!allowed(event)||busy||choosing||liveStarting||scanning)return {error:'The VST3 host is busy or unavailable.'}
      const descriptor=parseProjectVst(projectBinding)
      if(!descriptor)return {error:'The saved VST3 settings are invalid.'}
      choosing=true
      try{
        const matches=(await discover()).filter(item=>path.basename(item.path)===descriptor.pluginFile)
        if(matches.length!==1)return {error:matches.length?'More than one copy of this VST3 is installed. Select it manually.':'The project VST3 is not installed on this computer.'}
        const canonical=await fs.realpath(matches[0].path)
        if(canonical!==matches[0].path||path.basename(canonical)!==descriptor.pluginFile)return {error:'The project VST3 path changed.'}
        const consent=await dialog.showMessageBox(win,{type:'warning',buttons:['Cancel','Trust plug-in for this session'],defaultId:0,cancelId:0,
          message:'Restore '+descriptor.pluginFile+'?',
          detail:'Only continue if you trust this plug-in and the project. Its saved preset may reference sample libraries on your computer. Opening a project never loads plug-ins automatically.'})
        if(consent.response!==1)return null
        const pair=[...pluginSession].find(([,e])=>e.path===canonical&&e.type==='instrument')
        if(pair?.[1].editorOpen)return {error:'Close the plug-in editor before restoring.'}
        if(!pair&&pluginSession.size>=32)return {error:'The plug-in session list is full.'}
        const id=pair?.[0]||randomUUID()
        const entry=pair?.[1]||{path:canonical,type:'instrument'}
        if(liveSession?.id===id)stopLive()
        entry.preset=descriptor.preset||undefined
        entry.presetName=descriptor.presetName
        pluginSession.set(id,entry)
        return {id,name:path.basename(canonical,'.vst3')}
      }catch{return {error:'Could not restore the project VST3.'}}
      finally{choosing=false}
    },
    'bd:vst:load-preset': async(event,id)=>{
      if(!allowed(event)||busy||choosing||liveStarting)return {error:'Finish the current operation before loading a preset.'}
      const entry=typeof id==='string'&&pluginSession.get(id)
      if(!entry||entry.type!=='instrument'||entry.editorOpen)return {error:'Select a trusted instrument and close its editor first.'}
      choosing=true
      try{
        const selection=await dialog.showOpenDialog(win,{title:'Choose a VST3 preset for '+path.basename(entry.path,'.vst3'),properties:['openFile'],filters:[{name:'VST3 preset',extensions:['vstpreset']}]})
        if(selection.canceled||!selection.filePaths[0])return null
        const file=selection.filePaths[0]
        if(path.extname(file).toLowerCase()!=='.vstpreset')return {error:'Choose a .vstpreset file made for this instrument.'}
        const handle=await fs.open(file,O_RDONLY|(O_NOFOLLOW||0)|(O_NONBLOCK||0))
        let preset
        try{
          const info=await handle.stat()
          if(!info.isFile()||info.size<56||info.size>MAX_PRESET_BYTES)return {error:'Invalid VST3 preset size.'}
          preset=Buffer.alloc(info.size)
          let read=0
          while(read<preset.length){
            const result=await handle.read(preset,read,preset.length-read,read)
            if(!result.bytesRead)return {error:'Incomplete VST3 preset.'}
            read+=result.bytesRead
          }
        }finally{await handle.close()}
        if(!validateVstPreset(preset))return {error:'Invalid VST3 preset file.'}
        if(entry.cancelled)return {error:'The plug-in session was closed.'}
        if(liveSession?.id===id)stopLive()
        entry.preset=preset
        entry.presetName=path.basename(file).slice(0,160)
        return {ok:true,name:entry.presetName}
      }catch{return {error:'Could not read the selected VST3 preset.'}}
      finally{choosing=false}
    },
    'bd:vst:editor-state': (event,id) => {
      if(!allowed(event)) return null
      const session=typeof id==='string' && pluginSession.get(id)
      if(!session || session.type!=='instrument') return null
      return {open:!!session.editorOpen,visible:!!session.editorOpen&&!!session.editorVisible,retained:!!session.preset,presetName:session.presetName||''}
    },
    'bd:vst:open-editor': async (event,id) => {
      if (!allowed(event)) return {error:'Desktop VST3 editor unavailable.'}
      const session=typeof id==='string' && pluginSession.get(id)
      if(!session || session.type!=='instrument' || busy || choosing) return {error:'Select a trusted VST3 instrument first.'}
      if(session.editorOpen) return {error:'This plug-in editor is already open.'}
      if([...pluginSession.values()].filter(e=>e.editorOpen).length>=4) return {error:'Close a plug-in editor before opening another.'}
      session.editorOpen=true
      session.editorVisible=false
      try {
        if(await fs.realpath(session.path)!==session.path) return {error:'The selected plug-in changed. Select it again.'}
        const state=await runEditor(session)
        if(!session.cancelled){session.preset=state;session.presetName=''}
        return {ok:true}
      } catch(error) {
        return {error:typeof error?.message==='string'&&!error.code?error.message:'Could not open the native VST3 editor.'}
      } finally {session.editorOpen=false}
    },
    'bd:vst:render': (event,id,request) => renderApproved(event,id,request,'effect'),
    'bd:vst:instrument': (event,id,request) => renderApproved(event,id,request,'instrument'),
  }
  async function renderApproved(event,id,request,type) {
    if (!allowed(event)) return { error: 'The desktop VST3 host is unavailable here.' }
    const session = typeof id === 'string' && pluginSession.get(id)
    if (!session || session.type !== type || busy || choosing) return { error: 'Select a trusted VST3 ' + type + ' or wait for the current render.' }
    if(session.editorOpen) return {error:'Close this plug-in window to use its settings for rendering.'}
    busy = true
    try {
      if (await fs.realpath(session.path) !== session.path) return { error: 'The selected plug-in changed. Select it again.' }
      return type === 'instrument' ? await renderInstrument(session.path, request, runHost, session.preset)
        : { audio: await renderAudio(session.path, request) }
    } catch (error) {
      return { error: typeof error?.message === 'string' && !error.code ? error.message : 'The desktop VST3 could not render.' }
    } finally { busy = false }
  }
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, handler)
  win.on('closed', () => {
    for (const entry of pluginSession.values()) {entry.cancelled=true; if(entry.child) entry.child.kill()}
    pluginSession.clear()
    candidates.clear()
    stopLive()
    for (const channel of Object.keys(handlers)) ipcMain.removeHandler(channel)
  })
}

module.exports = { parseProjectVst, validateVstPreset, attachVstHost, validateRenderInput, trustedFrame, renderAudio, renderInstrument, validateInstrumentInput }
