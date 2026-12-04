import {useEffect,useRef,useState,type DragEvent} from 'react'
import {AudioLines} from 'lucide-react'
import {tempoInput,type TempoResult} from './audio/TempoDetect'
import './tempo-drop.css'

type Drop={name:string;load:()=>Promise<AudioBuffer>}
type Status={state:'idle'|'busy'|'missing'|'error'|'too-large'|'result';name?:string;result?:TempoResult}
export function TempoDrop({canDrop,readDrop,onApply,canApply}:{canDrop:(e:DragEvent<HTMLElement>)=>boolean;readDrop:(e:DragEvent<HTMLElement>)=>Drop|undefined;onApply:(bpm:number)=>void;canApply:boolean}){
 const [status,setStatus]=useState<Status>({state:'idle'}),[over,setOver]=useState(false)
 const worker=useRef<Worker|null>(null),version=useRef(0),[choice,setChoice]=useState(0)
 useEffect(()=>()=>{version.current++;worker.current?.terminate()},[])
 const run=async(drop:Drop)=>{
  worker.current?.terminate();worker.current=null
  const ticket=++version.current
  setStatus({state:'busy',name:drop.name});setChoice(0)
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
 const label=status.state==='busy'?'Analyzing…':status.state==='missing'?'No steady beat':status.state==='error'?'Unreadable audio':status.state==='too-large'?'Use a shorter clip':status.result?`${status.result.bpm} BPM`:'Drop for BPM'
 const detail=status.result?(status.result.confidence==='strong'?'Strong pulse':'Tentative'):status.state==='too-large'?'File too large':'Local analysis'
 const alternatives=status.result?.alternatives.length?` · possible half/double: ${status.result.alternatives.join(' / ')} BPM`:''
 return <div className="tempo-drop" data-over={over} aria-label="Detect tempo" title={status.name?`${status.name} · ${detail}${alternatives}`:'Drop a rhythmic audio file or library sample. The project tempo does not change until you apply a result.'}
  onDragOver={e=>{if(canDrop(e)){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';setOver(true)}}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setOver(false)}} onDrop={drop}>
  <AudioLines size={14} aria-hidden="true"/>
  <div className="tempo-drop-text"><b aria-live="polite">{label}</b><small>{detail}{status.result?.alternatives.length?` · alt ${status.result.alternatives.join('/')}`:''}</small></div>
  {status.result&&<div className="tempo-drop-actions">{status.result.alternatives.length>0&&<select aria-label="Choose BPM reading" value={choice||status.result.bpm} onChange={e=>setChoice(+e.target.value)}>{[status.result.bpm,...status.result.alternatives].map(v=><option key={v} value={v}>{v} BPM</option>)}</select>}<button type="button" className="tempo-drop-apply" disabled={!canApply} aria-label={`Apply ${choice||status.result.bpm} BPM to project`} onClick={()=>onApply(choice||status.result!.bpm)}>Apply</button></div>}
 </div>
}
