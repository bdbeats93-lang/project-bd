const fs=require('node:fs/promises')
const path=require('node:path')
/** Resolve Windows VST3 bundles to the exact module inside the approved bundle.
 * macOS hosts intentionally receive the bundle itself.
 */
async function vstModuleForHost(approved, platform=process.platform, arch=process.arch) {
 if(platform!=='win32')return approved
 if(!(await fs.stat(approved)).isDirectory())return approved
 const suffix={x64:'x86_64-win',arm64:'arm64-win',ia32:'x86-win'}[arch]
 if(!suffix)throw Error('Unsupported Windows plug-in architecture.')
 const module=path.join(approved,'Contents',suffix,path.basename(approved))
 let located
 try{located=await fs.realpath(module)}catch{return approved}
 const relative=path.relative(approved,located)
 if(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative)||
    path.extname(located).toLowerCase()!=='.vst3'||!(await fs.stat(located)).isFile())
  throw Error('The Windows plug-in module is outside its approved bundle.')
 return located
}
module.exports={vstModuleForHost}
