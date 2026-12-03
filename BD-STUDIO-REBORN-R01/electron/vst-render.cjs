const { spawn } = require('node:child_process')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { APP_URL } = require('./app-protocol.cjs')
const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = require('node:fs').constants
const { randomUUID } = require('node:crypto')

const hostEnvKeys = ['PATH', 'Path', 'HOME', 'USERPROFILE', 'SystemRoot', 'WINDIR', 'APPDATA', 'LOCALAPPDATA', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'DISPLAY', 'WAYLAND_DISPLAY', 'XDG_RUNTIME_DIR', 'XAUTHORITY']
const hostEnv = Object.fromEntries(hostEnvKeys.filter(key=>process.env[key]).map(key=>[key, process.env[key]]))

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

function trustedFrame(frame, webContents, dev) {
  if (!frame || frame !== webContents.mainFrame) return false
  try {
    const url = new URL(frame.url)
    return dev ? url.origin === 'http://127.0.0.1:5173'
      : url.href === APP_URL
  } catch { return false }
}

function runHost(args, executable = process.env.BD_STUDIO_PYTHON || 'python3') {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, ['-I', path.join(__dirname, 'vst-render.py'), ...args], {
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
      else reject(new Error('This VST3 could not render. Check that it is an audio effect compatible with your system and supports the clip’s channel layout.'))
    })
  })
}

async function renderAudio(pluginPath, request, host = runHost) {
  const { audio, channels, sampleRate } = validateRenderInput(request)
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bd-vst-'))
  try {
    const input = path.join(dir, 'input.pcm'), output = path.join(dir, 'output.pcm')
    await fs.writeFile(input, audio, { flag: 'wx', mode: 0o600 })
    await host([pluginPath, input, output, String(channels), String(sampleRate)])
    const handle = await fs.open(output, O_RDONLY | (O_NOFOLLOW || 0) | (O_NONBLOCK || 0))
    try {
      const result = await handle.stat()
      if (!result.isFile() || result.size !== audio.byteLength) throw new Error('The VST3 returned invalid audio.')
      const rendered = Buffer.alloc(audio.byteLength)
      let total = 0
      while (total < rendered.length) {
        const { bytesRead } = await handle.read(rendered, total, rendered.length - total, total)
        if (!bytesRead) throw new Error('The VST3 returned incomplete audio.')
        total += bytesRead
      }
      return new Uint8Array(rendered.buffer, rendered.byteOffset, rendered.byteLength)
    } finally { await handle.close() }
  } finally { await fs.rm(dir, { recursive: true, force: true }) }
}

function attachVstHost({ win, ipcMain, dialog, dev }) {
  const pluginSession = new Map()
  let busy = false
  let choosing = false
  const allowed = event => event.sender === win.webContents && trustedFrame(event.senderFrame, win.webContents, dev)
  const handlers = {
    'bd:vst:choose': async (event) => {
      if (!allowed(event) || busy || choosing) return null
      choosing = true
      try {
        const result = await dialog.showOpenDialog(win, {
          title: 'Choose a trusted VST3 effect',
          defaultPath: process.platform === 'darwin' ? '/Library/Audio/Plug-Ins/VST3' : undefined,
          properties: process.platform === 'darwin' ? ['openFile', 'openDirectory'] : process.platform === 'linux' ? ['openDirectory'] : ['openFile'],
          filters: [{ name: 'VST3 audio effect', extensions: ['vst3'] }]
        })
        if (result.canceled || !result.filePaths[0]) return null
        const selected = result.filePaths[0]
        if (path.extname(selected).toLowerCase() !== '.vst3') return { error: 'Select the .vst3 plug-in itself, not the containing folder.' }
        const canonical = await fs.realpath(selected)
        const info = await fs.stat(canonical)
        if (path.extname(canonical).toLowerCase() !== '.vst3' || !(info.isFile() || info.isDirectory())) return { error: 'This is not a supported .vst3 plug-in path.' }
        // Directory bundles and binaries are approved through a native-only confirmation.
        const consent = await dialog.showMessageBox(win, {
          type: 'warning', buttons: ['Cancel', 'Trust plug-in for this session'],
          defaultId: 0, cancelId: 0, message: `Load ${path.basename(canonical)}?`,
          detail: 'VST3 plug-ins run native code with your account’s permissions. Only approve plug-ins you installed from a source you trust.'
        })
        if (consent.response !== 1) return null
        const id = randomUUID()
        pluginSession.clear()
        pluginSession.set(id, canonical)
        return { id, name: path.basename(canonical).slice(0, -5) }
      } catch { return { error: 'Could not open the selected .vst3 plug-in path.' } }
      finally { choosing = false }
    },
    'bd:vst:render': async (event, id, request) => {
      if (!allowed(event)) return { error: 'The desktop VST3 host is unavailable here.' }
      const plugin = typeof id === 'string' && pluginSession.get(id)
      if (!plugin || busy || choosing) return { error: 'Select a trusted VST3 effect or wait for the current render.' }
      busy = true
      try {
        if (await fs.realpath(plugin) !== plugin) return { error: 'The selected plug-in changed. Select it again.' }
        return { audio: await renderAudio(plugin, request) }
      } catch (error) {
        return { error: typeof error?.message === 'string' && !error.code ? error.message : 'The desktop VST3 could not render the clip.' }
      } finally { busy = false }
    }
  }
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.handle(channel, handler)
  win.on('closed', () => {
    pluginSession.clear()
    for (const channel of Object.keys(handlers)) ipcMain.removeHandler(channel)
  })
}

module.exports = { attachVstHost, validateRenderInput, trustedFrame, renderAudio }
