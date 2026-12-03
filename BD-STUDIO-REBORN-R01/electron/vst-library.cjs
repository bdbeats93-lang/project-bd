const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')

function macFolders() {
  return process.platform === 'darwin' ? [
    {root:path.join(os.homedir(),'Library/Audio/Plug-Ins/VST3'), scope:'User'},
    {root:'/Library/Audio/Plug-Ins/VST3', scope:'System'}
  ] : []
}

// Names only. Scanning never loads plug-in code or follows links.
async function discoverVst3(folders = macFolders()) {
  const results = []
  for (const {root,scope} of folders) {
    try {
      if (!(await fs.lstat(root)).isDirectory()) continue
      const pending = [[await fs.realpath(root),0]]
      let visited = 0
      while (pending.length && visited < 2048 && results.length < 256) {
        const [dir,depth] = pending.shift()
        if (await fs.realpath(dir).catch(() => null) !== dir) continue
        const entries = await fs.opendir(dir).catch(() => null)
        if (!entries) continue
        for await (const entry of entries) {
          if (++visited > 2048 || results.length >= 256) break
          if (!entry.isDirectory()) continue
          const full = path.join(dir,entry.name)
          if (path.extname(entry.name).toLowerCase() === '.vst3') {
            if (await fs.realpath(full).catch(() => null) !== full) continue
            const macos = await fs.lstat(path.join(full,'Contents','MacOS')).catch(() => null)
            if (macos?.isDirectory()) results.push({path:full,name:entry.name.slice(0,-5),scope})
          } else if (depth < 2 && !entry.name.startsWith('.')) pending.push([full,depth+1])
        }
      }
    } catch { /* Missing/unreadable default folder; manual file picker stays available. */ }
  }
  return results.sort((a,b) => a.name.localeCompare(b.name) || a.scope.localeCompare(b.scope))
}
module.exports = { discoverVst3 }
