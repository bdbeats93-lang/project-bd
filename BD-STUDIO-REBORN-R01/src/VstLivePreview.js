// QA transport bridge, using the existing BD Studio AudioContext and Keys insert.
const SIZE=1024, RATE=48000, DURATION=SIZE/RATE
let live=null, failedEngine=null, sequence=0, status='', binding=null, boundId=null
function announce(text) {
  status=text
  const el=document.querySelector('[data-vst-live-status]')
  if (el) el.textContent=text
}
export function savedVstBinding(){return binding}
export function setVstProjectBinding(engine,value){
  stopVstLive(engine)
  boundId=null
  binding=value?.version===1&&typeof value.pluginFile==='string'&&value.pluginFile.length<=180&&
      typeof value.presetName==='string'&&value.presetName.length<=160&&typeof value.presetBase64==='string'&&value.presetBase64.length<=2796204
    ? {version:1,pluginFile:value.pluginFile,presetName:value.presetName,presetBase64:value.presetBase64,...(typeof value.rackChannelId==='string'&&value.rackChannelId.length<=100?{rackChannelId:value.rackChannelId}:{})}:null
  if(binding)announce(binding.pluginFile+' saved · restore in External instruments')
}
export async function collectVstProjectBinding(){
  if(!boundId)return binding||undefined
  if(!window.bdVst?.projectState)return binding||undefined
  const result=await window.bdVst.projectState(boundId)
  if(result?.error)throw Error(result.error)
  binding={...result,...(binding?.rackChannelId?{rackChannelId:binding.rackChannelId}:{})}
  return binding
}
export function forgetVstProjectBinding(engine){setVstProjectBinding(engine,null)}
export function syncVstStatus(element){if(element&&element.textContent!==status)element.textContent=status}
function reset(p){
  p.epoch++;p.nextOutput=0
  for(const node of p.nodes){try{node.stop();node.disconnect()}catch{}}
  p.nodes.clear();p.events=[];p.voices.clear();p.mode=null;p.cursor=null;p.until=0;p.target=null;p.reset=true;p.signalled=false
}
export function stopVstTransport(engine) {
  if(live?.engine!==engine)return
  reset(live)
  announce(live.name+' · ready on '+(live.rackChannelId?'Channel Rack':'BD Keys'))
}
export function stopVstLive(engine) {
  ++sequence
  failedEngine=null
  if(!live)return
  const p=live
  live=null
  reset(p)
  void window.bdVst.stopLive(p.id).catch(()=>{})
  announce('Live VST3 off')
}
export async function beginVstLive(engine, selected, channel) {
  stopVstLive(engine)
  const generation=sequence
  const {ctx,bus}=await engine.openVstLivePort(channel)
  if(!(ctx instanceof AudioContext)||!bus) throw Error('BD Keys Mixer output is not available.')
  const saved=await window.bdVst.projectState(selected.id)
  if(saved?.error)throw Error(saved.error)
  const ack=await window.bdVst.startLive(selected.id)
  if(ack?.error)throw Error(ack.error)
  if(generation!==sequence){void window.bdVst.stopLive(selected.id);return}
  const rackChannelId=channel?.id
  binding={...saved,...(rackChannelId?{rackChannelId}:{})};boundId=selected.id
  live={...selected,rackChannelId,ctx,bus,nodes:new Set(),events:[],voices:new Map(),epoch:0,mode:null,target:null,cursor:null,until:0,running:false,reset:true,signalled:false,engine}
  announce(selected.name+' · ready on '+(rackChannelId?'Channel Rack':'BD Keys'))
}
function enqueue(p,pitch,duration,velocity,time,mode,target=p.bus) {
  if(!Number.isInteger(pitch)||pitch<0||pitch>127||!Number.isFinite(duration)||duration<=0||!Number.isFinite(velocity)||!Number.isFinite(time))return true
  if(mode==='preview'&&p.mode==='transport')return true
  if(p.mode!==mode){reset(p);p.mode=mode}
  p.target=mode==='transport'?p.engine.vstTransportOutput(target):target
  const start=Math.max(Math.round(time*RATE),Math.ceil((p.ctx.currentTime+.006)*RATE),p.cursor??0)
  const end=start+Math.max(1,Math.round(duration*RATE))
  const token=Symbol()
  if(p.events.length>10000){stopVstLive(p.engine);announce('Too many live notes');return true}
  p.events.push({frame:start,on:true,pitch,velocity:Math.min(127,Math.max(1,Math.round(velocity*1.27))),token},{frame:end,on:false,pitch,token})
  p.events.sort((a,b)=>a.frame-b.frame||Number(a.on)-Number(b.on))
  p.until=Math.max(p.until,end+Math.round(.8*RATE))
  if(p.cursor===null){
    p.cursor=Math.max(Math.floor(p.ctx.currentTime*RATE),start-Math.min(240,SIZE-1))
  }
  if(!p.running)void pump(p)
  return true
}
export function auditionVstLive(engine,note) {
  const p=live
  return p?.engine===engine&&!p.rackChannelId?enqueue(p,note,.36,80,p.ctx.currentTime+.04,'preview'):failedEngine===engine&&!binding?.rackChannelId
}
export function scheduleVstLive(engine,note,duration,velocity,when) {
  const p=live
  return engine.isVstTransportScheduling()&&(p?.engine===engine&&!p.rackChannelId?enqueue(p,note,duration,velocity,when,'transport'):failedEngine===engine&&!binding?.rackChannelId)
}
export function scheduleRackVst(engine,channelId,note,duration,velocity,when,target) {
  const p=live
  if(p?.engine!==engine||p.rackChannelId!==channelId)return false
  return enqueue(p,note,duration,velocity,when,engine.isVstTransportScheduling()?'transport':'preview',target)
}
async function pump(p) {
  p.running=true
  try {
    while(live===p&&p.cursor!==null&&p.cursor<p.until) {
      if(p.ctx.state!=='running')throw Error('Audio context paused.')
      if(p.cursor/RATE>p.ctx.currentTime+.048){
        await new Promise(resolve=>setTimeout(resolve,6))
        continue
      }
      const generation=p.epoch, now=p.cursor
      const events=[]
      while(p.events.length&&p.events[0].frame<now+SIZE){
        const e=p.events.shift(),offset=Math.max(0,e.frame-now)
        if(e.on){
          if(p.voices.has(e.pitch))events.push([128,e.pitch,0,offset])
          p.voices.set(e.pitch,e.token)
          events.push([144,e.pitch,e.velocity,offset])
        } else if(p.voices.get(e.pitch)===e.token){
          p.voices.delete(e.pitch)
          events.push([128,e.pitch,0,offset])
        }
      }
      p.cursor+=SIZE
      const resetFlag=p.reset
      p.reset=false
      const r=await window.bdVst.liveBlock(p.id,events,resetFlag)
      if(live!==p)return
      if(p.epoch!==generation)continue
      if(r?.error)throw Error(r.error)
      if(!(r?.audio instanceof Uint8Array)||r.audio.byteLength!==SIZE*8)throw Error('Invalid live audio block.')
      const pcm=new Float32Array(r.audio.slice().buffer)
      if(!pcm.every(Number.isFinite))throw Error('Invalid live audio samples.')
      if(!p.signalled&&pcm.some(v=>Math.abs(v)>1e-5)){
        p.signalled=true
        announce(p.name+' · VST3 live · '+(p.mode==='preview'?'Keys':p.engine.isVstSongMode()?'Song':'Pattern'))
      }
      const buffer=p.ctx.createBuffer(2,SIZE,RATE)
      buffer.copyToChannel(pcm.subarray(0,SIZE),0)
      buffer.copyToChannel(pcm.subarray(SIZE),1)
      const source=p.ctx.createBufferSource()
      source.buffer=buffer
      source.connect(p.target)
      const at=Math.max(now/RATE,p.ctx.currentTime,p.nextOutput??0)
      p.nodes.add(source)
      source.onended=()=>{p.nodes.delete(source);source.disconnect()}
      p.nextOutput=at+DURATION
      source.start(at)
    }
  } catch {
    if(live===p){stopVstLive(p.engine);failedEngine=p.engine;announce('Live VST3 unavailable. Reopen External instruments to restart or disable live VST3.')}
  } finally {
    p.running=false
    if(p.cursor!==null&&p.cursor>=p.until&&p.events.length===0){p.cursor=null;p.nextOutput=0}
  }
}

