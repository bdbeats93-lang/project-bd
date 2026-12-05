// Installs only the private runtime. Does not install plug-ins or change PATH.
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const https = require('node:https')
const { createHash } = require('node:crypto')
const { spawnSync } = require('node:child_process')

const packages = [
  ['python.zip', 'https://www.python.org/ftp/python/3.13.17/python-3.13.17-embed-amd64.zip',
    '9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38'],
  ['numpy.zip', 'https://files.pythonhosted.org/packages/cb/3b/d58c12eafcb298d4e6d0d40216866ab15f59e55d148a5658bb3132311fcf/numpy-2.2.6-cp313-cp313-win_amd64.whl',
    'b0544343a702fa80c95ad5d3d608ea3599dd54d4632df855e4c8d24eb6ecfa1c'],
  ['pedalboard.zip', 'https://files.pythonhosted.org/packages/22/9c/b5b58c6ef9c90f547bec9e228f4ec3fc0440a1eded3f4d091cd08c27895c/pedalboard-0.9.26-cp313-cp313-win_amd64.whl',
    'c77e917715ef4d5babc8452bc6ecc601d1bf113284ef82d0b962f7989b2f0d84']
]
const stamp = 'win-x64-3.13.17-np2.2.6-pb0.9.26'
function managedRoot(env=process.env) {
  return env.LOCALAPPDATA && path.isAbsolute(env.LOCALAPPDATA)
    ? path.join(env.LOCALAPPDATA,'BD STUDIO','VST3 Runtime',stamp)
    : null
}
function download(url, hash) {
  const maxBytes=32*1024*1024
  return new Promise((resolve,reject)=>{
    const req=https.get(url,{signal:AbortSignal.timeout(90_000)},res=>{
      if(res.statusCode!==200){res.resume();reject(Error('Download HTTP '+res.statusCode));return}
      const h=createHash('sha256'), chunks=[]
      let size=0
      res.on('data',chunk=>{
        size+=chunk.length
        if(size>maxBytes){res.destroy(Error('Download exceeds limit'));return}
        h.update(chunk);chunks.push(chunk)
      })
      res.on('error',reject)
      res.on('end',()=>{
        if(h.digest('hex')!==hash){reject(Error('Download checksum mismatch'));return}
        resolve(Buffer.concat(chunks,size))
      })
    })
    req.on('error',reject)
  })
}
function extract(archive,dest) {
  if(!process.env.SystemRoot)throw Error('Windows system directory is unavailable')
  const powershell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const run=spawnSync(powershell,['-NoLogo','-NoProfile','-NonInteractive','-Command',
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory($env:BD_ZIP,$env:BD_DEST)"],
  {env:{...process.env,BD_ZIP:archive,BD_DEST:dest},encoding:'utf8',timeout:120_000,windowsHide:true})
  if(run.status!==0)throw Error('Extraction failed: '+(run.stderr||run.error||'unknown error'))
}
function working(root) {
  const script="import sys, struct, numpy, pedalboard; from importlib.metadata import version; assert sys.version_info[:3] == (3,13,17) and struct.calcsize('P') == 8 and numpy.__version__ == '2.2.6' and version('pedalboard') == '0.9.26'"
  return spawnSync(path.join(root,'python.exe'),['-I','-c',script],{
    cwd:os.tmpdir(),timeout:30000,windowsHide:true,stdio:'ignore'}).status===0
}
async function install() {
  const root=managedRoot()
  if(process.platform!=='win32'||process.arch!=='x64'||!root)throw Error('BD STUDIO requires Windows x64 for this runtime.')
  if(working(root)){console.log('Motor VST3 pronto.');return}
  const parent=path.dirname(root)
  await fs.mkdir(parent,{recursive:true})
  const stage=await fs.mkdtemp(path.join(parent,'.runtime-'))
  try {
    const target=path.join(stage,'runtime')
    await fs.mkdir(target)
    for(const [name,url,hash] of packages){
      console.log('A descarregar e verificar '+name+'...')
      const archive=path.join(stage,name)
      await fs.writeFile(archive,await download(url,hash),{flag:'wx'})
      extract(archive,name==='python.zip'?target:path.join(target,'packages'))
    }
    await fs.writeFile(path.join(target,'python313._pth'),'python313.zip\r\n.\r\npackages\r\n','ascii')
    if(!working(target))throw Error('Python, NumPy ou Pedalboard falharam na verificacao.')
    try { await fs.rename(target,root) }
    catch (err) {
      if(!working(root))throw err
    }
    if(!working(root))throw Error('Nao foi possivel validar o motor instalado.')
    console.log('Motor VST3 pronto. Abre o BD STUDIO e escolhe um plugin instalado.')
  } finally { await fs.rm(stage,{recursive:true,force:true}) }
}
module.exports={managedRoot}
if(require.main===module)install().catch(err=>{console.error(err.message);process.exitCode=1})
