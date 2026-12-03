import {useEffect,useState} from 'react'
import type {AudioEngine} from './audio/AudioEngine'
export function TransportScope({engine}:{engine:AudioEngine}){
 const [trace,setTrace]=useState<number[]>([])
 useEffect(()=>{const timer=window.setInterval(()=>setTrace(engine.masterWaveform()),55);return()=>window.clearInterval(timer)},[engine])
 return <div className="transport-scope" aria-label="Live master waveform"><svg viewBox="0 0 320 35" preserveAspectRatio="none" aria-hidden="true"><polyline points={trace.length?trace.map((sample,i)=>`${i/(trace.length-1)*320},${17.5-Math.max(-1,Math.min(1,sample))*16}`).join(' '):'0,17.5 320,17.5'}/></svg></div>
}
