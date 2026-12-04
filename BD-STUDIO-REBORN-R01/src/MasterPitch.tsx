import {RotaryInput} from './RotaryInput'
import type {MasterPitchStatus} from './audio/MasterPitch'
import './master-pitch.css'
export function MasterPitch({value,setValue,status}:{value:number;setValue:(value:number)=>void;status:MasterPitchStatus}){
 const detail=status==='unavailable'?'AudioWorklet unavailable · dry output':status==='loading'?'Preparing pitch':'Pitch only · tempo and project timing unchanged · nonzero adds brief live processing latency'
 return <div className="master-pitch-control">
  <small>PITCH</small>
  <div className="bd-master-rotary master-pitch-rotary">
   <div className="master-dial" aria-hidden="true" style={{transform:`rotate(${value*11.25}deg)`}}/>
   <RotaryInput aria-label="Master pitch" title={detail} aria-valuetext={`${value} semitones`} min={-12} max={12} resetValue={0} value={value} onValue={setValue}/>
  </div>
  <output>{value>0?'+':''}{value} st</output>
  <button type="button" aria-label="Reset Master pitch" title="Reset Master pitch to 0 semitones" onClick={()=>setValue(0)}>0</button>
  {value!==0&&status==='unavailable'&&<small className="master-pitch-alert" role="status">Pitch unavailable</small>}
 </div>
}
