import monitorURL from './ClipMonitorProcessor.js?url&no-inline'

export type ClipMonitorReading={peak:number;held:number;over:boolean;state:'idle'|'loading'|'ready'|'unavailable'}
const blank=(state:ClipMonitorReading['state']):ClipMonitorReading=>({state,peak:0,held:0,over:false})

export class MasterClipMonitor {
 private reading=blank('idle')
 private node?:AudioWorkletNode
 private input?:AudioNode
 private muted?:GainNode
 private epoch=0
 private connection=0
 read(){return this.reading}
 reset(){
  this.reading=blank(this.reading.state)
  this.node?.port.postMessage({reset:++this.epoch})
 }
 async connect(ctx:BaseAudioContext,source:AudioNode) {
  const version=++this.connection
  this.reading=blank('loading')
  try {
   if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw Error('Sample monitor unavailable')
   await ctx.audioWorklet.addModule(monitorURL)
   if(this.connection!==version)return
   const cfg:AudioWorkletNodeOptions={numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],
    channelCount:ctx.destination.channelCount,channelCountMode:'explicit',channelInterpretation:'speakers'}
   const node=new AudioWorkletNode(ctx,'bd-master-clip-monitor',cfg)
   const muted=ctx.createGain();muted.gain.value=0
   this.node=node;this.input=source;this.muted=muted
   node.port.onmessage=({data})=>{
    if(this.node!==node||data.epoch!==this.epoch)return
    this.reading={state:'ready',peak:data.peak,held:data.held,over:data.over}
   }
   node.onprocessorerror=()=>{
    if(this.node===node){this.disconnect();this.reading=blank('unavailable')}
   }
   if(this.epoch)node.port.postMessage({reset:this.epoch})
   source.connect(node);node.connect(muted).connect(ctx.destination)
   this.reading=blank('ready')
  }catch{if(this.connection===version){this.disconnect();this.reading=blank('unavailable')}}
 }
 disconnect(){
  this.connection++
  if(this.node){try{this.input?.disconnect(this.node)}catch{/* Attachment not made or context closed. */}
   this.node.disconnect();this.node.port.close()}
  this.muted?.disconnect();this.node=undefined;this.input=undefined;this.muted=undefined
  this.reading=blank('idle')
 }
}
