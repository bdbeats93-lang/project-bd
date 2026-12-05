const fs=require('node:fs/promises')
const path=require('node:path')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const run=promisify(execFile)
const FINDER_INFO='0000000000000000040000000000000000000000000000000000000000000000'

function resourceForkForIcon(icon){
 if(!Buffer.isBuffer(icon)||icon.length<8||icon.length>1024*1024||
    icon.toString('ascii',0,4)!=='icns'||icon.readUInt32BE(4)!==icon.length)throw Error('Invalid project icon.')
 const header=Buffer.alloc(16),dataLength=4+icon.length,map=Buffer.alloc(50),dataOffset=256
 header.writeUInt32BE(dataOffset,0)
 header.writeUInt32BE(dataOffset+dataLength,4)
 header.writeUInt32BE(dataLength,8)
 header.writeUInt32BE(map.length,12)
 header.copy(map)
 map.writeUInt16BE(28,24) // resource-type list
 map.writeUInt16BE(50,26) // empty resource-name list
 map.write('icns',30,'ascii') // one type, one resource (counts minus one)
 map.writeUInt16BE(10,36) // reference list, relative to the type list
 map.writeInt16BE(-16455,38) // reserved custom file icon resource ID
 map.writeUInt16BE(0xffff,40) // unnamed resource; data offset is zero
 const size=Buffer.alloc(4)
 size.writeUInt32BE(icon.length,0)
 return Buffer.concat([header,Buffer.alloc(dataOffset-header.length),size,icon,map])
}

let fork
// The caller passes only its own freshly created temp file, never an existing document.
async function stampMacProjectIcon(file){
 if(process.platform!=='darwin')return
 const resourcePath=file+'/..namedfork/rsrc'
 try {
  if(!fork)fork=resourceForkForIcon(await fs.readFile(path.join(__dirname,'inferno-project.icns')))
  await fs.writeFile(resourcePath,fork)
  // kHasCustomIcon in bytes 8–9 of FinderInfo for this new file.
  await run('/usr/bin/xattr',['-wx','com.apple.FinderInfo',FINDER_INFO,file],{timeout:2000})
 } catch {
  // Volumes without macOS metadata must still save a valid, portable project.
 }
}
module.exports={resourceForkForIcon,stampMacProjectIcon}
