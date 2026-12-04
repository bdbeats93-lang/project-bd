import {useEffect,useState} from 'react'
import type {AudioEngine} from './audio/AudioEngine'
import {Activity} from 'lucide-react'
import './transport-clip-monitor.css'

const db=(n:number)=>n>0?(20*Math.log10(n)).toFixed(1):'−∞'
export function TransportClipMonitor({engine}:{engine:AudioEngine}){
 const [meter,setMeter]=useState(()=>engine.masterClipReading())
 useEffect(()=>{const id=window.setInterval(()=>setMeter(engine.masterClipReading()),65);return()=>window.clearInterval(id)},[engine])
 const ready=meter.state==='ready', unavailable=meter.state==='unavailable'
 const level=ready&&!meter.over&&meter.peak>.001?Math.max(0,Math.min(1,(20*Math.log10(meter.peak)+60)/60)):0
 return <button type="button" className="transport-clip-monitor" aria-label="Master clipping monitor, click to clear peak hold"
  data-over={meter.over} data-state={meter.state}
  title={unavailable?'Sample peak monitor unavailable in this browser':`Final master sample peak: ${db(meter.peak)} dBFS · Hold: ${db(meter.held)} dBFS · Lights at 0 dBFS. Click to reset.`}
  onClick={()=>{engine.clearMasterClipReading();setMeter(engine.masterClipReading())}}>
  <span className="transport-clip-heading"><Activity size={12}/><b>CLIP</b><i aria-hidden="true"/></span>
  <span className="transport-clip-level" aria-hidden="true"><i style={{transform:`scaleX(${meter.over?1:level})`}}/></span>
  <output aria-hidden="true">{unavailable?'N/A':ready?`${db(meter.held)} dBFS`:'— dBFS'}</output>
  <span className="transport-clip-announce" role="status">{meter.over?'Master clipping detected':''}</span>
 </button>
}
