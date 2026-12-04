import {useEffect,useRef,useState,type DragEvent} from 'react'
import {AudioLines} from 'lucide-react'
import {tempoFromFilename,tempoInput,type TempoResult} from './audio/TempoDetect'
import './tempo-drop.css'

type Drop={name:string;load:()=>Promise<AudioBuffer>}
type Status={state:'idle'|'busy'|'missing'|'error'|'too-large'|'result';name?:string;result?:TempoResult}
export function TempoDrop({canDrop,readDrop,readFile,onApply,canApply}:{canDrop:(e:DragEvent<HTMLElement>)=>boolean;readDrop:(e:DragEvent<HTMLElement>)=>Drop|undefined;readFile:(file:File)=>Drop|undefined;onApply:(bpm:number)=>void;canApply:boolean}){
 const [status,setStatus]=useState<Status>({state:'idle'}),[over,setOver]=useState(false)
 const worker=useRef<Worker|null>(null),version=useRef(0),[choice,setChoice]=useState('')
 const picker=useRef<HTMLInputElement|null>(null)
 useEffect(()=>()=>{version.current++;worker.current?.terminate()},[])
 const run=async(drop:Drop)=>{
  worker.current?.terminate();worker.current=null
  const ticket=++version.current
  setStatus({state:'busy',name:drop.name});setChoice('')
  try{
   const audio=await drop.load()
   if(ticket!==version.current)return
   const prepared=tempoInput(audio)
   const engine=new Worker(new URL('./audio/TempoDetectWorker.ts',import.meta.url),{type:'module'})
   worker.current=engine
   const complete=(result:TempoResult|null,error=false)=>{
    if(ticket!==version.current)return
    engine.terminate();worker.current=null
    setStatus(error?{state:'error',name:drop.name}:result?{state:'result',result,name:drop.name}:{state:'missing',name:drop.name})
   }
   engine.onmessage=(event:MessageEvent<{result?:TempoResult|null;error?:boolean}>)=>complete(event.data.result??null,event.data.error)
   engine.onerror=()=>complete(null,true)
   engine.postMessage(prepared,[prepared.samples.buffer])
  }catch(cause){if(ticket===version.current){worker.current?.terminate();worker.current=null;setStatus({state:cause instanceof Error&&cause.message==='tempo-file-too-large'?'too-large':'error',name:drop.name})}}
 }
 const drop=(e:DragEvent<HTMLElement>)=>{
  setOver(false);if(!canDrop(e))return
  e.preventDefault();e.stopPropagation()
  const item=readDrop(e)
  if(item)void run(item)
 }
 const hint=status.name&&status.state!=='busy'?tempoFromFilename(status.name):undefined
 const label=status.state==='busy'?'Analyzing…':status.state==='missing'?'No steady beat':status.state==='error'?'Unreadable audio':status.state==='too-large'?'Use a shorter clip':status.result?`${status.result.bpm} BPM`:'Drop for BPM'
 const detail=status.result?(status.result.confidence==='strong'?'Strong pulse':'Tentative estimate'):status.state==='too-large'?'File too large':hint?`${hint} in filename only`:'Local analysis'
 const alternatives=status.result?.alternatives.length?` · other candidates: ${status.result.alternatives.join(' / ')} BPM`:''
 const options=[...(status.result?[{value:status.result.bpm,label:`${status.result.bpm} BPM · audio estimate`,id:'measured'},...status.result.alternatives.map(bpm=>({value:bpm,label:`${bpm} BPM · candidate`,id:'candidate-'+bpm}))]:[]),
  ...(hint?[{value:hint,label:`${hint} BPM · filename only`,id:'filename'}]:[])]
 const selected=options.find(option=>option.id===choice)??(status.result?options[0]:undefined)
 return <div className="tempo-drop" data-over={over} aria-label="Detect tempo" title={status.name?`${status.name} · ${detail}${alternatives}${status.result&&hint?` · filename tag: ${hint} BPM`:''}`:'Drop or choose a beat or sample. Nothing is uploaded. The project tempo does not change until you apply a result.'}
  onDragOver={e=>{if(canDrop(e)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';setOver(true)}}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setOver(false)}} onDrop={drop}>
  <AudioLines size={14} aria-hidden="true"/>
  <div className="tempo-drop-text"><button className="tempo-drop-pick" type="button" aria-label="Choose audio for BPM analysis" onClick={()=>picker.current?.click()}><b aria-live="polite">{label}</b></button><small>{detail}</small></div>
  <input ref={picker} type="file" accept="audio/*,.wav,.wave,.mp3,.m4a,.aac,.ogg,.flac,.aif,.aiff,.opus" hidden onChange={e=>{
   const file=e.target.files?.[0];e.target.value=''
   if(file){const item=readFile(file);if(item)void run(item)}
  }}/>
  {options.length>0&&<div className="tempo-drop-actions">{(options.length>1||!status.result)&&<select aria-label="Choose BPM reading" value={selected?.id??''} onChange={e=>setChoice(e.target.value)}>
   {!status.result&&<option value="">Choose…</option>}{options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
  </select>}<button type="button" className="tempo-drop-apply" disabled={!canApply||!selected} aria-label={selected?`Apply ${selected.value} BPM to project`:'Apply BPM to project'} onClick={()=>{if(selected)onApply(selected.value)}}>Apply</button></div>}
 </div>
}
