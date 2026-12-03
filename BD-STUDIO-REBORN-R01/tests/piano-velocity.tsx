import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import '../src/styles.css'
import {PianoRoll,type Note} from '../src/PianoRoll'

const initial:Note[]=[
 {pitch:78,step:0,length:2,velocity:85},
 {pitch:73,step:0,length:3,velocity:61},
 {pitch:66,step:0,length:4,velocity:55,muted:true},
 {pitch:81,step:4.375,length:3,velocity:71},
 {pitch:76,step:7,length:4,velocity:49},
 {pitch:79,step:11.5,length:6,velocity:90},
 {pitch:73,step:21.125,length:4,velocity:65},
]
function Fixture(){
 const [notes,setNotes]=useState(initial)
 return <main style={{position:'fixed',inset:'14px 22px 18px'}}>
  <PianoRoll steps={32} notes={notes} onChange={setNotes} preview={()=>{}} step={4} channelLabel="TEST KEYS"/>
  <output hidden id="fixture-state">{JSON.stringify(notes)}</output>
 </main>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
