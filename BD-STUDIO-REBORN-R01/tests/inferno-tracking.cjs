const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {performance}=require('node:perf_hooks')
const source=fs.readFileSync(path.resolve(__dirname,'../src/audio/InfernoProcessor.js'),'utf8')
function processAudio(rate,shape,tune={}){
 let Processor
 const messages=[]
 class WorkletBase{constructor(){this.port={postMessage:message=>messages.push(message)}}}
 vm.runInNewContext(source,{sampleRate:rate,AudioWorkletProcessor:WorkletBase,registerProcessor:(_id,ctor)=>{Processor=ctor}})
 const settings={key:0,scale:'chromatic',notes:4095,amount:100,retune:0,humanize:0,vibrato:0,flex:0,reference:440,fine:0,range:'wide',...tune}
 const p=new Processor({processorOptions:settings}),length=Math.ceil(rate*1.35/128)*128
 const left=new Float32Array(length),right=new Float32Array(length),dryL=new Float32Array(length),dryR=new Float32Array(length)
 const params=Object.fromEntries(Processor.parameterDescriptors.map(({name})=>[name,[settings[name]]]))
 const t0=performance.now()
 let phase=0,rand=50
 for(let i=0;i<length;i++){
  const t=i/rate,[frequency,gain,harmonics,ratio,noise]=shape(t)
  phase+=frequency*2*Math.PI/rate
  let voice=gain*Math.sin(phase)
  for(const [harmonic,amp] of (harmonics??[]))voice+=gain*amp*Math.sin(phase*harmonic)
  rand=(Math.imul(rand,1664525)+1013904223)|0
  dryL[i]=voice+(noise??0)*(rand/2147483648)
  dryR[i]=dryL[i]*(ratio??1)
 }
 for(let at=0;at<length;at+=128)p.process([[dryL.subarray(at,at+128),dryR.subarray(at,at+128)]],[[left.subarray(at,at+128),right.subarray(at,at+128)]],params)
 return {p,messages,left,right,dryL,dryR,timing:performance.now()-t0}
}
function rms(a){return Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length)}
function estimate(a,rate,start,end){
 const indexes=[]
 for(let i=Math.ceil(start*rate);i<Math.floor(end*rate);i++)if(a[i]<0&&a[i+1]>=0)indexes.push(i-a[i]/(a[i+1]-a[i]))
 return rate*(indexes.length-1)/(indexes.at(-1)-indexes[0])
}
const hz=m=>440*2**((m-69)/12)
const near=(measured,target,tol)=>assert.ok(Math.abs(measured-target)<tol,`${measured.toFixed(3)} Hz vs ${target.toFixed(3)}`)
const results=[]
for(const [rate,range,m,sharp,level,stereo] of [[44100,'low',29,.31,.16,1],[48000,'wide',45,-.36,.002,1],[48000,'wide',69,.39,.2,-1],[96000,'high',88,-.39,.16,1],[48000,'high',90,.38,.07,1]]){
 const signal=processAudio(rate,()=>[hz(m+sharp),level,[],stereo],{range})
 const corrected=estimate(signal.left,rate,.45,1.25)
 near(corrected,hz(m),Math.max(.55,hz(m)*.007))
 assert.ok(rms(signal.left.subarray(rate*.4,rate*1.1))>level*.52)
 const last=signal.messages.filter(Boolean).at(-1)
 assert.ok(last&&last.confidence>.88&&Math.abs(last.input-m-sharp)<.18,JSON.stringify({m,sharp,range,last}))
 assert.ok(signal.left.every(Number.isFinite)&&signal.right.every(Number.isFinite))
 if(stereo<0)assert.ok(signal.right.every((x,i)=>Math.abs(x+signal.left[i])<1e-6),'Keep linked stereo polarity')
 results.push(`${rate} ${range} ${hz(m+sharp).toFixed(2)}→${corrected.toFixed(2)} Hz`)
}
const rate=48000, harmonic=processAudio(rate,()=>[96,.028,[[2,6],[3,1.2],[4,.8]]])
const tracked=harmonic.messages.filter(Boolean).slice(-20)
assert.ok(tracked.length>10)
tracked.forEach(m=>near(hz(m.input),96,1.4))
const noisy=processAudio(rate,t=>t<.35?[113,.15]:t<.9?[113,0,[],1,.14]:[219,.08])
const quietMessages=noisy.messages.slice(24,43)
assert.ok(quietMessages.every(p=>p===null),'Noise does not announce a note')
const [start,end]=[.53,.81].map(t=>Math.round(t*rate))
const silence=noisy.left.subarray(start,end)
const dry=noisy.dryL.subarray(start-noisy.p.latency,end-noisy.p.latency)
assert.ok(rms(silence.map((x,i)=>x-dry[i]))<1e-5,'Unvoiced noise follows aligned dry track')
const reentry=noisy.messages.slice(-12).filter(Boolean)
assert.ok(reentry.length>7&&Math.abs(reentry.at(-1).input-57)<.2,'Reacquires a new phrase')
for(const cfg of [{amount:0},{notes:0}]){
 const bypass=processAudio(rate,t=>[t<.4?150:410,.1,[[2,.2]],-1,.04],cfg)
 assert.deepEqual(bypass.left,bypass.dryL)
 assert.deepEqual(bypass.right,bypass.dryR)
}
const tooHigh=processAudio(rate,()=>[2600,.11],{range:'high'})
assert.ok(tooHigh.messages.every(x=>x===null),'Out-of-range high pitch must not track a lower octave')
const silent=processAudio(rate,()=>[120,0])
assert.ok(silent.messages.every(x=>x===null)&&silent.left.every(x=>x===0),'Silence is silent')
console.log(results.join('\n'))
console.log('PASS harmonics without octave jump; stereo; quiet phrase; silence/unvoiced; re-entry; sample-exact bypass')
