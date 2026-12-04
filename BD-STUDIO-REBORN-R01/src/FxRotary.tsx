import type {ReactNode} from 'react'
import {RotaryInput,type RotaryProps} from './RotaryInput'
import './fx-rotary.css'

/** One semantic slider, over the existing visual knob; no separate range track. */
export function FxRotary({children,automation,...input}:RotaryProps & {children:ReactNode}){
 return <span className="bd-fx-rotary" title={input.resetValue!==undefined ? (automation?'Drag to turn · Double-click to reset · Right-click to automate':'Drag to turn · Double-click to reset') : automation?'Drag to turn · Shift for fine adjustment · Right-click to automate':'Drag to turn · Shift for fine adjustment'}>
  {children}
  <RotaryInput {...input} automation={automation}/>
 </span>
}
