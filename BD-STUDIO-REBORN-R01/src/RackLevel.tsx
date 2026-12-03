import {RotaryInput} from './RotaryInput'
import {ctl} from './audio/Automation'
import type {DrumChannel} from './audio/AudioEngine'
import './rack-level.css'

export function RackLevel({channel,onChange}:{channel:DrumChannel;onChange:(patch:Partial<DrumChannel>)=>void}){
 const pan=Number.isFinite(channel.pan)?Math.max(-100,Math.min(100,channel.pan!)):0
 const controls=[
  ['volume',channel.volume,0,100,channel.volume+'%','VOL'],
  ['pan',pan,-100,100,pan===0?'Center':Math.abs(pan)+'% '+(pan<0?'left':'right'),'PAN'],
 ] as const
 return <div className="channel-level bd-rack-level">{controls.map(([key,value,min,max,text,short])=>
  <div className="bd-rack-knob" key={key} data-kind={key}>
   <i className="bd-rack-knob-face" aria-hidden="true" style={{transform:`rotate(${(value-min)/(max-min)*270-135}deg)`}}/>
   <RotaryInput min={min} max={max} value={value}
    aria-label={`${channel.name} ${key==='pan'?'Rack pan':key}`} aria-valuetext={text}
    title={`${channel.name} ${key}: ${text} · Drag to adjust · Right-click to automate`}
    automation={ctl(channel.id,'rack:'+key,`${channel.name} · Rack ${key}`,min,max)}
    onValue={v=>onChange({[key]:v})}/>
   <b aria-hidden="true">{short}</b>
  </div>)}</div>
}
