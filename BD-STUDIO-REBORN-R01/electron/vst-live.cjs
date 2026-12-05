const {spawn}=require('node:child_process')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {vstModuleForHost}=require('./vst-module.cjs')
const MAGIC=Buffer.from('BDVLIVE1')
const BLOCK_BYTES=8192

function validMidi(events) {
  return Array.isArray(events)&&events.length<=512&&events.every(e=>
    Array.isArray(e)&&e.length===4&&[128,144].includes(e[0])&&e.slice(1,3).every(v=>Number.isInteger(v)&&v>=0&&v<=127)&&Number.isInteger(e[3])&&e[3]>=0&&e[3]<1024)
}

async function startNativeLive(session, executable, env, onDiagnostic) {
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'bd-vst-live-'))
  let child
  try {
    const state=path.join(temp,'state.vstpreset')
    if(session.preset) await fs.writeFile(state,session.preset,{flag:'wx',mode:0o600})
    if(session.cancelled)throw Error('Live VST3 cancelled.')
    const plugin=await vstModuleForHost(session.path)
    child=spawn(executable,['-I',path.join(__dirname,'vst-live.py'),plugin,state],{
      env,cwd:temp,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']
    })
    child.stderr.on('data',data=>{if(onDiagnostic)onDiagnostic(data.toString('utf8').slice(0,2000))})
    let closed=false
    let received=Buffer.alloc(0)
    let waiter
    let cleaned=false
    const cleanup=()=>{if(!cleaned){cleaned=true;void fs.rm(temp,{recursive:true,force:true}).catch(()=>{})}}
    const error=()=>new Error('Live VST3 stopped responding.')
    function end(){
      if(closed)return
      closed=true
      if(waiter){const w=waiter;waiter=undefined;clearTimeout(w.timer);w.reject(error())}
      child.stdin.destroy()
      child.kill()
    }
    child.on('error',()=>{end();cleanup()})
    child.on('close',()=>{end();cleanup()})
    child.stdin.on('error',end)
    child.stdout.on('error',end)
    child.stdout.on('data',data=>{
      if(closed)return
      if(!waiter||received.length+data.length>waiter.size){end();return}
      received=Buffer.concat([received,data])
      if(received.length===waiter.size){
        const w=waiter;waiter=undefined
        clearTimeout(w.timer)
        const result=received;received=Buffer.alloc(0);w.resolve(result)
      }
    })
    const response=(size,timeout)=>new Promise((resolve,reject)=>{
      if(closed||waiter){reject(error());return}
      waiter={size,resolve,reject,timer:setTimeout(end,timeout)}
    })
    const ready=await response(MAGIC.length,50000)
    if(!ready.equals(MAGIC)){end();throw Error('Invalid live VST3 worker handshake.')}
    return {
      close:end,
      async process(events,reset){
        if(!validMidi(events)||typeof reset!=='boolean'||closed||waiter)throw Error('Invalid or overlapping MIDI block.')
        const next=response(BLOCK_BYTES,2000)
        child.stdin.write(JSON.stringify([events,reset])+'\n')
        const b=await next
        return new Uint8Array(b.buffer,b.byteOffset,b.byteLength)
      }
    }
  } catch(e) {
    if(child) child.kill()
    await fs.rm(temp,{recursive:true,force:true}).catch(()=>{})
    throw e
  }
}
module.exports={startNativeLive,validMidi}

